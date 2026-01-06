import React, { useEffect, useState, useRef } from 'react';
import { User, Chat } from '../types';
import { subscribeToChats, getUserDetails, createPrivateChat, searchUsers, logoutUser, deleteChat } from '../services/dataService';
import { Menu, Search, PenSquare, Megaphone, Settings, LogOut, Loader2, UserCircle, X, Trash2, CheckCircle2, Users } from 'lucide-react';
import { format } from 'date-fns';
import { AI_ASSISTANT_ID } from '../constants';
import CreateChannelModal from './CreateChannelModal';
import CreateGroupModal from './CreateGroupModal';

interface SidebarProps {
  currentUser: User;
  onSelectChat: (chat: Chat) => void;
  selectedChatId?: string;
  onEditProfile: () => void;
  onLogout?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentUser, onSelectChat, selectedChatId, onEditProfile, onLogout }) => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [showMenu, setShowMenu] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  
  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, chatId: string, chatName: string } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Notification Ref
  const previousChatsRef = useRef<Map<string, number>>(new Map());

  // Request Notification Permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToChats(currentUser.uid, async (chatList) => {
      const enrichedChats = await Promise.all(chatList.map(async (chat) => {
        if (chat.type === 'private') {
            const contactId = chat.participants.find(p => p !== currentUser.uid);
            if (contactId) {
              const contact = await getUserDetails(contactId);
              return {
                ...chat,
                contactName: contact?.displayName || 'Unknown',
                contactPhoto: contact?.photoURL,
                contactId: contactId,
                contactAbout: contact?.about
              };
            }
        } else {
            return {
                ...chat,
                contactName: chat.name,
                contactPhoto: chat.photoURL,
                contactId: chat.id,
                contactAbout: chat.description
            }
        }
        return chat;
      }));

      // Handle Notifications
      enrichedChats.forEach(chat => {
          const lastTime = previousChatsRef.current.get(chat.id);
          const newTime = chat.lastMessage?.timestamp || 0;
          
          if (lastTime && newTime > lastTime) {
              // New message detected
              if (chat.id !== selectedChatId && chat.lastMessage?.senderId !== currentUser.uid) {
                  sendSystemNotification(chat.contactName || 'New Message', chat.lastMessage?.text || 'Sent a photo');
              }
          }
          previousChatsRef.current.set(chat.id, newTime);
      });

      setChats(enrichedChats);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [currentUser.uid, selectedChatId]);

  const sendSystemNotification = (title: string, body: string) => {
      if ('Notification' in window && Notification.permission === 'granted') {
          try {
             new Notification(title, { body, icon: '/vite.svg' }); // Use app icon in real app
          } catch (e) { console.error(e); }
      }
  };

  const handleSearch = async (term: string) => {
    setSearchTerm(term);
    if (term.length > 2) {
      const results = await searchUsers(term);
      setSearchResults(results.filter(u => u.uid !== currentUser.uid));
    } else {
        setSearchResults([]);
    }
  };

  const handleStartPrivateChat = async (targetUserId: string) => {
    try {
        const chatId = await createPrivateChat(currentUser.uid, targetUserId);
        const contact = await getUserDetails(targetUserId);
        const chat: Chat = {
            id: chatId,
            type: 'private',
            participants: [currentUser.uid, targetUserId],
            contactName: contact?.displayName,
            contactPhoto: contact?.photoURL,
            contactId: targetUserId
        };
        onSelectChat(chat);
        setSearchTerm('');
        setSearchResults([]);
    } catch (e) {
        console.error(e);
    }
  };

  const handleLogout = async () => {
      await logoutUser(currentUser.uid);
      if (onLogout) onLogout();
  }

  // --- Long Press / Context Menu Logic ---
  
  const handleContextMenu = (e: React.MouseEvent, chat: Chat) => {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, chatId: chat.id, chatName: chat.contactName || 'Chat' });
  };

  const handleTouchStart = (e: React.TouchEvent, chat: Chat) => {
      const touch = e.touches[0];
      longPressTimerRef.current = setTimeout(() => {
          setContextMenu({ x: touch.clientX, y: touch.clientY, chatId: chat.id, chatName: chat.contactName || 'Chat' });
      }, 600); // 600ms long press
  };

  const handleTouchEnd = () => {
      if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
      }
  };

  const handleDeleteChat = async () => {
      if (contextMenu) {
          await deleteChat(contextMenu.chatId);
          setContextMenu(null);
      }
  }

  return (
    <div className="flex flex-col h-full bg-white relative border-r border-gray-100 z-10" onContextMenu={(e) => e.preventDefault()}>
      
      {/* Search Header */}
      <div className="px-4 py-4 flex items-center gap-3">
        <button 
            onClick={() => setShowMenu(!showMenu)} 
            className="p-3 hover:bg-gray-100 rounded-full text-gray-500 transition-all active:scale-95"
        >
          <Menu size={24} strokeWidth={2.5} />
        </button>
        <div className="flex-1 relative group">
             <input
                type="text"
                placeholder="Search"
                className="w-full bg-[#f0f2f5] text-gray-900 placeholder-gray-500 rounded-full py-3 pl-12 pr-4 outline-none focus:bg-white focus:ring-2 focus:ring-tg-primary/20 focus:shadow-md border border-transparent focus:border-tg-primary/30 transition-all text-[15px]"
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
             />
             <Search size={20} className="absolute left-4 top-3.5 text-gray-400 group-focus-within:text-tg-primary transition-colors" />
             {searchTerm && (
                 <button onClick={() => setSearchTerm('')} className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600 bg-gray-200 rounded-full p-0.5">
                     <X size={14} />
                 </button>
             )}
        </div>
      </div>

      {/* Main Menu Overlay */}
      {showMenu && (
          <>
            <div className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm transition-opacity" onClick={() => setShowMenu(false)}></div>
            <div className="absolute top-16 left-4 w-72 bg-white/95 backdrop-blur-2xl rounded-[32px] shadow-majestic z-30 overflow-hidden border border-white/40 animate-scale-in origin-top-left">
                <div className="p-6 bg-gradient-to-br from-tg-primary to-tg-primary-dark text-white relative">
                    <div className="w-16 h-16 rounded-full bg-white mb-3 p-0.5 shadow-lg">
                        <img src={currentUser.photoURL} alt="" className="w-full h-full rounded-full object-cover"/>
                    </div>
                    <div className="font-bold text-xl leading-tight">{currentUser.displayName}</div>
                    <div className="text-sm opacity-80 font-medium tracking-wide">{currentUser.email}</div>
                </div>
                <div className="py-2">
                    <button onClick={() => { setShowCreateGroup(true); setShowMenu(false); }} className="w-full px-6 py-3.5 hover:bg-gray-50 text-gray-700 text-[15px] font-medium transition-colors flex items-center gap-4 group">
                        <Users size={22} className="text-gray-400 group-hover:text-tg-primary transition-colors"/> New Group
                    </button>
                    <button onClick={() => { setShowCreateChannel(true); setShowMenu(false); }} className="w-full px-6 py-3.5 hover:bg-gray-50 text-gray-700 text-[15px] font-medium transition-colors flex items-center gap-4 group">
                        <Megaphone size={22} className="text-gray-400 group-hover:text-tg-primary transition-colors"/> New Channel
                    </button>
                    <button onClick={() => { onEditProfile(); setShowMenu(false); }} className="w-full px-6 py-3.5 hover:bg-gray-50 text-gray-700 text-[15px] font-medium transition-colors flex items-center gap-4 group">
                        <Settings size={22} className="text-gray-400 group-hover:text-tg-primary transition-colors"/> Settings
                    </button>
                    <div className="h-px bg-gray-100 my-2 mx-6"></div>
                    <button onClick={handleLogout} className="w-full px-6 py-3.5 hover:bg-red-50 text-red-600 text-[15px] font-medium transition-colors flex items-center gap-4">
                        <LogOut size={22} /> Log Out
                    </button>
                </div>
            </div>
          </>
      )}

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pb-4 space-y-1">
        {loading ? (
            <div className="flex justify-center pt-10"><Loader2 className="animate-spin text-tg-primary"/></div>
        ) : searchTerm ? (
            <div>
                 <div className="px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider mt-2">Global Search</div>
                 {searchResults.map(user => (
                     <div key={user.uid} onClick={() => handleStartPrivateChat(user.uid)} className="px-4 py-3 flex items-center gap-4 hover:bg-gray-100 rounded-3xl cursor-pointer transition">
                         <div className="w-12 h-12 rounded-full bg-gray-200 overflow-hidden"><img src={user.photoURL} className="w-full h-full object-cover"/></div>
                         <div><div className="font-semibold text-gray-900">{user.displayName}</div><div className="text-sm text-tg-primary">@{user.email.split('@')[0]}</div></div>
                     </div>
                 ))}
                 {searchResults.length === 0 && <div className="text-center py-8 text-gray-400 text-sm">No users found.</div>}
            </div>
        ) : (
            chats.map(chat => (
                <div 
                    key={chat.id} 
                    onClick={() => onSelectChat(chat)}
                    onContextMenu={(e) => handleContextMenu(e, chat)}
                    onTouchStart={(e) => handleTouchStart(e, chat)}
                    onTouchEnd={handleTouchEnd}
                    onTouchMove={handleTouchEnd}
                    className={`
                        group px-3 py-3 rounded-3xl flex items-center gap-3.5 cursor-pointer transition-all duration-300 select-none
                        ${selectedChatId === chat.id ? 'bg-tg-primary text-white shadow-lg shadow-blue-500/30 transform scale-[1.01]' : 'hover:bg-gray-100 text-gray-900 active:scale-[0.98]'}
                    `}
                >
                    <div className="relative w-[52px] h-[52px] flex-shrink-0">
                        <img src={chat.contactPhoto} className={`w-full h-full rounded-full object-cover bg-gray-200 border-2 ${selectedChatId === chat.id ? 'border-white/20' : 'border-white'}`} alt=""/>
                        {chat.type === 'channel' && <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-1 shadow-sm border border-gray-100"><Megaphone size={10} className="text-tg-primary"/></div>}
                        {chat.type === 'group' && <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-1 shadow-sm border border-gray-100"><Users size={10} className="text-tg-primary"/></div>}
                        {chat.unreadCount ? (
                            <div className="absolute -top-1 -right-1 bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full border-2 border-white shadow-sm">{chat.unreadCount}</div>
                        ) : null}
                    </div>
                    
                    <div className={`flex-1 min-w-0 flex flex-col justify-center h-full`}>
                        <div className="flex justify-between items-baseline mb-0.5">
                            <h3 className={`font-semibold truncate text-[15px] leading-tight tracking-tight`}>{chat.contactName}</h3>
                            {chat.lastMessage && (
                                <span className={`text-[11px] font-medium ${selectedChatId === chat.id ? 'text-blue-100' : 'text-gray-400'}`}>
                                    {format(chat.lastMessage.timestamp, 'HH:mm')}
                                </span>
                            )}
                        </div>
                        <p className={`text-[14px] truncate leading-normal ${selectedChatId === chat.id ? 'text-blue-50' : 'text-gray-500'}`}>
                            {(chat.type === 'channel' || chat.type === 'group') && chat.lastMessage?.senderId === currentUser.uid ? <span className={selectedChatId === chat.id ? 'text-white' : 'text-tg-primary font-medium'}>You: </span> : null}
                            {chat.lastMessage?.text || <span className="italic opacity-60">No messages yet</span>}
                        </p>
                    </div>
                </div>
            ))
        )}
      </div>

      {/* Floating Action Button (New Chat) */}
      <div className="absolute bottom-6 right-6 z-10">
          <button 
             onClick={() => handleStartPrivateChat(AI_ASSISTANT_ID)}
             className="w-14 h-14 bg-gradient-to-tr from-tg-primary to-tg-primary-dark rounded-2xl shadow-lg shadow-blue-500/40 text-white flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 active:shadow-md group"
          >
              <PenSquare size={24} className="group-hover:-translate-y-0.5 transition-transform"/>
          </button>
      </div>
      
      {/* Custom Context Menu */}
      {contextMenu && (
          <>
             <div className="fixed inset-0 z-40" onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }}></div>
             <div 
                className="fixed z-50 w-64 bg-white/90 backdrop-blur-xl rounded-[24px] shadow-majestic border border-white/50 overflow-hidden context-menu-enter"
                style={{ top: Math.min(contextMenu.y, window.innerHeight - 150), left: Math.min(contextMenu.x, window.innerWidth - 224) }}
             >
                 <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                     <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{contextMenu.chatName}</span>
                 </div>
                 <button className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-gray-700 text-[15px] flex items-center gap-3 transition-colors">
                     <CheckCircle2 size={18} className="text-gray-400"/> Mark as Read
                 </button>
                 <button onClick={handleDeleteChat} className="w-full text-left px-5 py-3.5 hover:bg-red-50 text-red-600 text-[15px] flex items-center gap-3 transition-colors font-medium">
                     <Trash2 size={18} /> Delete Chat
                 </button>
             </div>
          </>
      )}

      {showCreateChannel && <CreateChannelModal ownerId={currentUser.uid} onClose={() => setShowCreateChannel(false)} onCreated={() => setShowCreateChannel(false)} />}
      {showCreateGroup && <CreateGroupModal ownerId={currentUser.uid} onClose={() => setShowCreateGroup(false)} onCreated={() => setShowCreateGroup(false)} />}
    </div>
  );
};

export default Sidebar;