import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import CallInterface from './components/CallInterface';
import ProfileModal from './components/ProfileModal';
import { User, Chat, CallState } from './types';
import { auth } from './firebaseConfig';
import { getUserDetails, listenForIncomingCalls } from './services/dataService';
import { Loader2 } from 'lucide-react';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [callState, setCallState] = useState<CallState | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [callId, setCallId] = useState<string | null>(null);

  // Persistence Logic
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userProfile = await getUserDetails(firebaseUser.uid);
          if (userProfile) {
            setUser(userProfile);
          } else {
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || 'User',
              photoURL: firebaseUser.photoURL || '',
              about: 'Using NexChat',
              isOnline: true
            });
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
        }
      } else {
        setUser(null);
        setSelectedChat(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listen for incoming calls
  useEffect(() => {
      if (!user) return;
      const unsubscribe = listenForIncomingCalls(user.uid, (calls) => {
          if (calls.length > 0 && !callState) {
              const incoming = calls[0];
              setCallId(incoming.id);
              setCallState({
                  isActive: true,
                  isIncoming: true,
                  remoteUserId: incoming.callerId,
                  remoteUserName: incoming.callerName || 'Unknown',
                  type: incoming.type
              });
          }
      });
      return () => unsubscribe();
  }, [user, callState]);

  const handleStartCall = (type: 'audio' | 'video') => {
    if (!selectedChat) return;
    setCallState({
      isActive: true,
      isIncoming: false,
      remoteUserId: selectedChat.contactId,
      remoteUserName: selectedChat.contactName,
      type
    });
  };

  const handleLogout = () => {
      setUser(null);
      setSelectedChat(null);
  }

  // Loading Splash Screen
  if (authLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-white">
         <div className="w-16 h-16 bg-tg-primary rounded-full flex items-center justify-center shadow-xl animate-bounce">
            <svg viewBox="0 0 24 24" fill="white" className="w-8 h-8">
                <path d="M2.00098 21.0001L10.001 2.0001L22.001 10.0001L2.00098 21.0001ZM10.501 5.5001V12.5001H17.501L10.501 5.5001Z" />
            </svg>
         </div>
         <Loader2 className="mt-8 animate-spin text-tg-primary" size={32} />
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <div className="h-screen w-full flex overflow-hidden bg-gray-50 font-sans text-gray-900">
      <div className={`
        ${selectedChat ? 'hidden md:flex' : 'flex'} 
        w-full md:w-[380px] lg:w-[420px] flex-col h-full z-0 border-r border-gray-200 bg-white shadow-[1px_0_5px_rgba(0,0,0,0.05)]
      `}>
        <Sidebar 
          currentUser={user} 
          onSelectChat={setSelectedChat} 
          selectedChatId={selectedChat?.id}
          onEditProfile={() => setShowProfileModal(true)}
          onLogout={handleLogout}
        />
      </div>

      <div className={`${!selectedChat ? 'hidden md:flex' : 'flex'} flex-1 h-full relative`}>
        {selectedChat ? (
          <ChatWindow 
            chat={selectedChat} 
            currentUser={user} 
            onBack={() => setSelectedChat(null)}
            onStartCall={handleStartCall}
            onDeleteChat={() => setSelectedChat(null)}
          />
        ) : (
          <div className="hidden md:flex flex-col items-center justify-center h-full w-full bg-[#f4f4f5] text-gray-500 select-none">
            <div className="bg-white p-6 rounded-3xl shadow-sm mb-4">
               <span className="text-5xl">👋</span>
            </div>
            <h1 className="text-2xl font-semibold text-gray-800 tracking-tight">NexChat</h1>
            <p className="text-sm text-gray-400 mt-2 bg-gray-200/50 px-4 py-1.5 rounded-full font-medium">Select a chat to start messaging</p>
          </div>
        )}
      </div>

      {callState && (
          <CallInterface 
            currentUser={user}
            callState={callState} 
            incomingCallId={callId}
            onEndCall={() => { setCallState(null); setCallId(null); }} 
          />
      )}
      
      {showProfileModal && (
          <ProfileModal 
            user={user} 
            onClose={() => setShowProfileModal(false)} 
            onUpdate={(updated) => setUser(updated)}
          />
      )}
    </div>
  );
}

export default App;