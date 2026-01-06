import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  orderBy, 
  getDocs,
  setDoc,
  getDoc,
  deleteDoc,
  limit,
  arrayUnion
} from 'firebase/firestore';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile,
  signOut
} from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../firebaseConfig';
import { COLLECTIONS, AI_ASSISTANT_ID, AI_ASSISTANT_NAME } from '../constants';
import { User, Chat, Message, ChatType } from '../types';
import { getGeminiReply } from './geminiService';

// --- Auth & User Management ---

export const registerUser = async (email: string, password: string, displayName: string): Promise<User> => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const firebaseUser = userCredential.user;

  const newUser: User = {
    uid: firebaseUser.uid,
    email: email,
    displayName: displayName,
    photoURL: `https://api.dicebear.com/7.x/initials/svg?seed=${displayName}`,
    about: "Using NexChat",
    isOnline: true,
    lastSeen: Date.now()
  };

  await setDoc(doc(db, COLLECTIONS.USERS, firebaseUser.uid), newUser);
  await updateProfile(firebaseUser, { displayName, photoURL: newUser.photoURL });
  return newUser;
};

export const loginUser = async (email: string, password: string): Promise<User> => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const uid = userCredential.user.uid;
  
  const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, uid));
  if (userDoc.exists()) {
    // Update online status
    await updateDoc(doc(db, COLLECTIONS.USERS, uid), { isOnline: true });
    return userDoc.data() as User;
  }
  
  // Recover user if missing in DB but present in Auth
  const restoredUser: User = {
      uid,
      email,
      displayName: userCredential.user.displayName || 'User',
      photoURL: userCredential.user.photoURL || '',
      about: "Using NexChat",
      isOnline: true
  };
  await setDoc(doc(db, COLLECTIONS.USERS, uid), restoredUser);
  return restoredUser;
};

export const logoutUser = async (userId: string) => {
    try {
        await updateDoc(doc(db, COLLECTIONS.USERS, userId), { isOnline: false, lastSeen: Date.now() });
    } catch (e) {
        // Ignore error if user doc doesn't exist
    }
    await signOut(auth);
};

export const updateUserProfile = async (uid: string, data: Partial<User>) => {
  const userRef = doc(db, COLLECTIONS.USERS, uid);
  await updateDoc(userRef, data);
  if (auth.currentUser && (data.displayName || data.photoURL)) {
      await updateProfile(auth.currentUser, {
          displayName: data.displayName ?? auth.currentUser.displayName,
          photoURL: data.photoURL ?? auth.currentUser.photoURL
      });
  }
};

export const searchUsers = async (searchTerm: string): Promise<User[]> => {
  const usersRef = collection(db, COLLECTIONS.USERS);
  const q = query(usersRef, limit(20)); 
  const snapshot = await getDocs(q);
  
  const lowerTerm = searchTerm.toLowerCase();
  const users: User[] = [];

  snapshot.forEach((doc) => {
    const data = doc.data() as User;
    if (data.uid === AI_ASSISTANT_ID) return;
    if (data.email.toLowerCase().includes(lowerTerm) || data.displayName.toLowerCase().includes(lowerTerm)) {
        users.push(data);
    }
  });
  return users;
};

// --- Chat & Channel Management ---

export const createPrivateChat = async (currentUserId: string, otherUserId: string): Promise<string> => {
  // Check existence
  const chatsRef = collection(db, COLLECTIONS.CHATS);
  const q = query(chatsRef, where('participants', 'array-contains', currentUserId));
  const snapshot = await getDocs(q);
  
  let existingChatId: string | null = null;
  snapshot.forEach(doc => {
    const data = doc.data() as Chat;
    if (data.type === 'private' && data.participants.includes(otherUserId)) {
      existingChatId = doc.id;
    }
  });

  if (existingChatId) return existingChatId;

  const newChatRef = await addDoc(collection(db, COLLECTIONS.CHATS), {
    type: 'private',
    participants: [currentUserId, otherUserId],
    lastMessage: {
        text: 'Chat started',
        timestamp: Date.now(),
        senderId: 'system'
    },
    unreadCount: 0
  });
  return newChatRef.id;
};

export const createChannel = async (ownerId: string, name: string, description: string): Promise<string> => {
  const newChatRef = await addDoc(collection(db, COLLECTIONS.CHATS), {
    type: 'channel',
    participants: [ownerId], // Start with just owner
    ownerId,
    name,
    description,
    photoURL: `https://api.dicebear.com/7.x/initials/svg?seed=${name}`,
    lastMessage: {
        text: 'Channel created',
        timestamp: Date.now(),
        senderId: 'system'
    },
    unreadCount: 0
  });
  return newChatRef.id;
};

export const createGroup = async (ownerId: string, name: string, participantIds: string[]): Promise<string> => {
  const allParticipants = [ownerId, ...participantIds];
  // Remove duplicates just in case
  const uniqueParticipants = [...new Set(allParticipants)];

  const newChatRef = await addDoc(collection(db, COLLECTIONS.CHATS), {
    type: 'group',
    participants: uniqueParticipants,
    ownerId,
    name,
    photoURL: `https://api.dicebear.com/7.x/initials/svg?seed=${name}`,
    lastMessage: {
        text: 'Group created',
        timestamp: Date.now(),
        senderId: 'system'
    },
    unreadCount: 0
  });
  return newChatRef.id;
};

export const addParticipantToChat = async (chatId: string, userId: string) => {
  const chatRef = doc(db, COLLECTIONS.CHATS, chatId);
  await updateDoc(chatRef, {
    participants: arrayUnion(userId)
  });
};

export const deleteChat = async (chatId: string) => {
    await deleteDoc(doc(db, COLLECTIONS.CHATS, chatId));
    // In a real app, delete subcollection messages too (needs cloud function or batch delete)
};

export const subscribeToChats = (userId: string, callback: (chats: Chat[]) => void) => {
  const q = query(
    collection(db, COLLECTIONS.CHATS), 
    where('participants', 'array-contains', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const chats = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Chat));
    // Sort by timestamp desc
    chats.sort((a, b) => (b.lastMessage?.timestamp || 0) - (a.lastMessage?.timestamp || 0));
    callback(chats);
  });
};

export const getUserDetails = async (userId: string): Promise<User | null> => {
    if (userId === AI_ASSISTANT_ID) {
        return {
            uid: AI_ASSISTANT_ID,
            displayName: AI_ASSISTANT_NAME,
            email: 'gemini@ai.google',
            photoURL: 'https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg',
            about: "I'm here to help!",
            isOnline: true
        };
    }
    const snap = await getDoc(doc(db, COLLECTIONS.USERS, userId));
    return snap.exists() ? snap.data() as User : null;
};

// --- Messaging & Storage ---

export const uploadFile = async (file: File, folder: string = 'chat_media'): Promise<{url: string, name: string, size: number}> => {
  const storageRef = ref(storage, `${folder}/${Date.now()}_${file.name}`);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadURL = await getDownloadURL(snapshot.ref);
  return {
      url: downloadURL,
      name: file.name,
      size: file.size
  };
};

export const subscribeToMessages = (chatId: string, callback: (messages: Message[]) => void) => {
  const q = query(
    collection(db, COLLECTIONS.CHATS, chatId, COLLECTIONS.MESSAGES),
    orderBy('timestamp', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Message));
    callback(messages);
  });
};

export const sendMessage = async (
    chatId: string, 
    text: string, 
    senderId: string, 
    recipientId?: string, 
    type: 'text' | 'image' | 'file' = 'text',
    fileData?: { name: string, size: number }
) => {
  const chatRef = doc(db, COLLECTIONS.CHATS, chatId);
  const messagesRef = collection(chatRef, COLLECTIONS.MESSAGES);
  const timestamp = Date.now();
  
  // Construct message data first to avoid undefined values
  const messageData: any = {
    text,
    senderId,
    timestamp,
    type,
    status: 'sent',
    ...(fileData ? { fileName: fileData.name, fileSize: formatBytes(fileData.size) } : {})
  };

  // Get sender details for channel/group messages (if no recipientId)
  if (!recipientId) { 
      const u = await getUserDetails(senderId);
      if (u?.displayName) {
          messageData.senderName = u.displayName;
      }
  }

  await addDoc(messagesRef, messageData);

  let previewText = text;
  if (type === 'image') previewText = '📷 Photo';
  if (type === 'file') previewText = '📎 File';

  await updateDoc(chatRef, {
    lastMessage: { 
        text: previewText, 
        timestamp, 
        senderId 
    }
  });

  // AI Response Logic
  if (recipientId === AI_ASSISTANT_ID && type === 'text') {
    setTimeout(async () => {
        const reply = await getGeminiReply(text);
        const aiTimestamp = Date.now();
        await addDoc(messagesRef, {
            text: reply,
            senderId: AI_ASSISTANT_ID,
            timestamp: aiTimestamp,
            type: 'text',
            status: 'sent'
        });
        await updateDoc(chatRef, {
            lastMessage: { text: reply, timestamp: aiTimestamp, senderId: AI_ASSISTANT_ID }
        });
    }, 800);
  }
};

function formatBytes(bytes: number, decimals = 1) {
    if (!+bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

// --- WebRTC Signaling ---

export const createCallDoc = async (caller: User, receiverId: string, type: 'audio' | 'video') => {
    const callDoc = doc(collection(db, 'calls'));
    await setDoc(callDoc, {
        callerId: caller.uid,
        callerName: caller.displayName,
        callerPhoto: caller.photoURL,
        receiverId,
        type,
        status: 'offering', // initial state
        timestamp: Date.now()
    });
    return callDoc.id;
};

export const listenForIncomingCalls = (userId: string, callback: (calls: any[]) => void) => {
    const q = query(
        collection(db, 'calls'),
        where('receiverId', '==', userId),
        where('status', '==', 'offering')
    );
    return onSnapshot(q, (snapshot) => {
        const calls = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(calls);
    });
};

export const updateCallStatus = async (callId: string, status: 'answered' | 'ended' | 'denied') => {
    await updateDoc(doc(db, 'calls', callId), { status });
};

export const addIceCandidate = async (callId: string, candidate: any, role: 'caller' | 'callee') => {
    const candidatesCol = collection(db, 'calls', callId, role === 'caller' ? 'callerCandidates' : 'calleeCandidates');
    await addDoc(candidatesCol, candidate.toJSON());
};

export const subscribeToCall = (callId: string, callback: (data: any) => void) => {
    return onSnapshot(doc(db, 'calls', callId), (snap) => {
        if(snap.exists()) callback(snap.data());
    });
};

export const subscribeToCandidates = (callId: string, role: 'caller' | 'callee', callback: (candidates: any[]) => void) => {
    const candidatesCol = collection(db, 'calls', callId, role === 'caller' ? 'callerCandidates' : 'calleeCandidates');
    return onSnapshot(candidatesCol, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
                callback([change.doc.data()]);
            }
        });
    });
};

export const saveOffer = async (callId: string, offer: any) => {
    await updateDoc(doc(db, 'calls', callId), { offer });
};

export const saveAnswer = async (callId: string, answer: any) => {
    await updateDoc(doc(db, 'calls', callId), { answer });
};