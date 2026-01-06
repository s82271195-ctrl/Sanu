import React, { useEffect, useState, useRef } from 'react';
import { 
  Phone, Video, MoreVertical, Send, Paperclip, Smile, ArrowLeft, 
  Image as ImageIcon, FileText, Camera, Mic, X, Check, CheckCheck,
  Trash2, UserPlus, Users, Download, File
} from 'lucide-react';
import { User, Chat, Message } from '../types';
import { subscribeToMessages, sendMessage, deleteChat, uploadFile } from '../services/dataService';
import { format } from 'date-fns';
import { AI_ASSISTANT_ID } from '../constants';
import AddMemberModal from './AddMemberModal';

interface ChatWindowProps {
  chat: Chat;
  currentUser: User;
  onBack: () => void;
  onStartCall: (type: 'audio' | 'video') => void;
  onDeleteChat: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ chat, currentUser, onBack, onStartCall, onDeleteChat }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  
  // Inputs
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isChannel = chat.type === 'channel';
  const isGroup = chat.type === 'group';
  const canPost = !isChannel || chat.ownerId === currentUser.uid;
  const isAdmin = chat.ownerId === currentUser.uid;

  // Predefined emoji list for the custom picker
  const commonEmojis = ['😊', '😂', '❤️', '👍', '🔥', '🎉', '😢', '😍', '🤔', '👋', '🙏', '👀', '✨', '🤣', '💩', '😎', '🙌', '💀', '😭', '🤯', '😡', '✅', '🚀', '💯'];

  useEffect(() => {
    const unsubscribe = subscribeToMessages(chat.id, (msgs) => {
      setMessages(msgs);
    });
    return () => unsubscribe();
  }, [chat.id]);

  useEffect(() => {
    // Scroll to bottom on new message
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !canPost) return;

    const text = newMessage;
    setNewMessage(''); 
    setShowEmojiPicker(false);
    
    const recipientId = (isChannel || isGroup) ? undefined : chat.participants.find(p => p !== currentUser.uid);
    await sendMessage(chat.id, text, currentUser.uid, recipientId);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleAddEmoji = (emoji: string) => {
    setNewMessage(prev => prev + emoji);
  };

  const handleAttachClick = (type: string) => {
      setShowAttachMenu(false);
      if (type === 'photo') {
          imageInputRef.current?.click();
      } else if (type === 'file') {
          fileInputRef.current?.click();
      } else {
          imageInputRef.current?.click();
      }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'file') => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsUploading(true);
      try {
          const { url, name, size } = await uploadFile(file, type === 'image' ? 'chat_images' : 'chat_files');
          const recipientId = (isChannel || isGroup) ? undefined : chat.participants.find(p => p !== currentUser.uid);
          await sendMessage(chat.id, url, currentUser.uid, recipientId, type, { name, size });
      } catch (error) {
          console.error("Upload failed", error);
          alert("Failed to send file.");
      } finally {
          setIsUploading(false);
          // Reset input
          if (e.target) e.target.value = '';
      }
  }

  return (
    <div className="flex flex-col h-full w-full relative bg-[#0e1621]"> 
      {/* Hidden Inputs */}
      <input 
        type="file" 
        ref={imageInputRef} 
        onChange={(e) => handleFileChange(e, 'image')} 
        accept="image/*" 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={(e) => handleFileChange(e, 'file')} 
        className="hidden" 
      />

      {/* --- Header (Glassmorphism) --- */}
      <div className="absolute top-0 left-0 right-0 z-20 h-[72px] glass-panel flex items-center justify-between px-4 shadow-sm transition-all">
        <div className="flex items-center cursor-pointer hover:opacity-80 transition-opacity" onClick={onBack}>
          <button className="mr-3 md:hidden text-gray-600 hover:bg-black/5 p-2 rounded-full transition-colors">
            <ArrowLeft size={24} />
          </button>
          
          <div className="w-11 h-11 rounded-full overflow-hidden mr-3.5 border-2 border-white/50 shadow-sm relative">
             <img src={chat.contactPhoto} alt="Avatar" className="w-full h-full object-cover" />
             {/* Online Status Indicator */}
             {!isChannel && !isGroup && chat.contactId !== AI_ASSISTANT_ID && (
                 <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white"></div>
             )}
          </div>
          
          <div className="flex flex-col justify-center">
            <span className="font-bold text-gray-900 leading-tight text-[17px]">
              {chat.contactName}
            </span>
            <span className="text-[13px] text-tg-primary font-medium opacity-90">
              {isChannel 
                  ? `${chat.participants.length} subscribers` 
                  : isGroup 
                      ? `${chat.participants.length} members` 
                      : (chat.contactId === AI_ASSISTANT_ID ? 'AI Bot' : 'Online')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-gray-500">
            {/* Call Buttons for 1-on-1 */}
            {!isChannel && !isGroup && chat.contactId !== AI_ASSISTANT_ID && (
                <div className="flex items-center gap-1">
                    <button onClick={() => onStartCall('video')} className="w-11 h-11 flex items-center justify-center hover:bg-black/5 rounded-full transition text-gray-600 active:scale-95"><Video size={24} strokeWidth={2} /></button>
                    <button onClick={() => onStartCall('audio')} className="w-11 h-11 flex items-center justify-center hover:bg-black/5 rounded-full transition text-gray-600 active:scale-95"><Phone size={24} strokeWidth={2} /></button>
                </div>
            )}
            
            {/* Add Member Button for Groups (Admin only) */}
            {isGroup && isAdmin && (
                <button onClick={() => setShowAddMember(true)} className="w-11 h-11 flex items-center justify-center hover:bg-black/5 rounded-full transition text-gray-600 active:scale-95" title="Add Member">
                    <UserPlus size={24} strokeWidth={2} />
                </button>
            )}

            <div className="relative">
                <button onClick={() => setShowMenu(!showMenu)} className="w-11 h-11 flex items-center justify-center hover:bg-black/5 rounded-full transition text-gray-600 active:scale-95"><MoreVertical size={24} /></button>
                
                {showMenu && (
                    <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)}></div>
                    <div className="absolute right-0 top-14 bg-white/95 backdrop-blur-2xl shadow-majestic rounded-[24px] py-2 w-52 border border-white/40 animate-scale-in z-50 origin-top-right overflow-hidden">
                        {!isChannel && !isGroup && (
                            <button className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-[15px] text-gray-700 flex items-center gap-3 transition-colors">
                                <Video size={18}/> Video Call
                            </button>
                        )}
                        <button className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-[15px] text-gray-700 flex items-center gap-3 transition-colors">
                             <Mic size={18}/> Mute Notifications
                        </button>
                        <div className="h-px bg-gray-100 my-1 mx-4"></div>
                        <button onClick={() => { if(confirm("Clear history?")) setMessages([]) }} className="w-full text-left px-5 py-3.5 hover:bg-gray-100 text-[15px] text-gray-700 flex items-center gap-3 transition-colors">
                             <X size={18}/> Clear History
                        </button>
                        <button onClick={onDeleteChat} className="w-full text-left px-5 py-3.5 hover:bg-red-50 text-red-600 text-[15px] flex items-center gap-3 transition-colors font-medium">
                            <Trash2 size={18}/> Delete Chat
                        </button>
                    </div>
                    </>
                )}
            </div>
        </div>
      </div>

      {/* --- Messages Area --- */}
      <div 
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto w-full relative pt-[80px]" // pt for header
        onClick={() => { setShowAttachMenu(false); setShowEmojiPicker(false); }}
      >
        {/* Fixed Background Image */}
        <div className="fixed inset-0 chat-bg-pattern z-0 opacity-[0.9]"></div> 
        {/* Overlay to dim background slightly for readability */}
        <div className="fixed inset-0 bg-white/30 z-0 pointer-events-none mix-blend-overlay"></div>

        <div className="relative z-10 px-4 pb-4 flex flex-col gap-1 min-h-full justify-end">
            {messages.map((msg, index) => {
                const isMe = msg.senderId === currentUser.uid;
                const prevMsg = messages[index - 1];
                const nextMsg = messages[index + 1];
                
                // Logic for grouping messages visually
                const isFirstInSequence = !prevMsg || prevMsg.senderId !== msg.senderId;
                const isLastInSequence = !nextMsg || nextMsg.senderId !== msg.senderId;
                
                return (
                    <div key={msg.id} className={`flex w-full ${isMe ? 'justify-end' : 'justify-start'} ${isFirstInSequence ? 'mt-3' : ''} group message-pop-in`}>
                        <div className={`
                            max-w-[85%] md:max-w-[65%] shadow-msg relative
                            ${msg.type === 'image' ? 'p-1' : 'px-4 py-2.5'}
                            ${isMe 
                                ? 'bg-tg-message-out rounded-l-[26px]' 
                                : 'bg-white rounded-r-[26px]'}
                            ${isMe && isFirstInSequence ? 'rounded-tr-[26px]' : isMe ? 'rounded-tr-lg' : ''}
                            ${isMe && isLastInSequence ? 'rounded-br-[26px]' : isMe ? 'rounded-br-lg' : ''}
                            ${!isMe && isFirstInSequence ? 'rounded-tl-[26px]' : !isMe ? 'rounded-tl-lg' : ''}
                            ${!isMe && isLastInSequence ? 'rounded-bl-[26px]' : !isMe ? 'rounded-bl-lg' : ''}
                            transition-all duration-300 min-w-[60px] border border-black/5
                        `}>
                             {/* Sender Name in Groups/Channels */}
                            {(isChannel || isGroup) && !isMe && isFirstInSequence && (
                                <div className={`text-[13px] font-bold text-tg-primary mb-0.5 leading-none hover:underline cursor-pointer ${msg.type === 'image' ? 'mx-2 mt-1' : ''}`}>
                                    {msg.senderName || 'Unknown'}
                                </div>
                            )}

                            {/* --- MESSAGE CONTENT SWITCHER --- */}

                            {/* 1. IMAGE */}
                            {msg.type === 'image' && (
                                <div className="rounded-[22px] overflow-hidden">
                                    <img 
                                        src={msg.text} 
                                        alt="Photo" 
                                        className="max-h-[400px] w-auto object-cover min-w-[200px]" 
                                        loading="lazy"
                                        onLoad={scrollToBottom} 
                                    />
                                    <div className="absolute bottom-2 right-2 px-2.5 py-1 bg-black/40 rounded-full backdrop-blur-md flex items-center gap-[4px]">
                                        <span className="text-[11px] font-medium text-white">
                                            {format(msg.timestamp, 'HH:mm')}
                                        </span>
                                        {isMe && <span className="text-white"><CheckCheck size={14} strokeWidth={2.5} /></span>}
                                    </div>
                                </div>
                            )}

                            {/* 2. FILE */}
                            {msg.type === 'file' && (
                                <div className="flex items-center gap-3 pr-2">
                                    <div className="bg-tg-primary/10 p-3 rounded-full text-tg-primary">
                                        <File size={26} />
                                    </div>
                                    <div className="flex-1 min-w-0 mr-4">
                                        <a href={msg.text} target="_blank" rel="noreferrer" className="text-[15px] font-semibold text-tg-primary hover:underline truncate block">
                                            {msg.fileName || 'Document'}
                                        </a>
                                        <div className="text-[12px] text-gray-500">{msg.fileSize || 'Unknown size'}</div>
                                    </div>
                                    <a href={msg.text} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-tg-primary transition-colors p-2 hover:bg-gray-100 rounded-full">
                                        <Download size={22} />
                                    </a>
                                </div>
                            )}

                            {/* 3. TEXT */}
                            {msg.type === 'text' && (
                                <p className="text-[#000000] break-words whitespace-pre-wrap break-all -tracking-[0.01em] text-[15px] leading-relaxed">{msg.text}</p>
                            )}
                            
                            {/* Metadata & Status (Text/File only) */}
                            {msg.type !== 'image' && (
                                <div className={`float-right ml-3 mt-2 flex items-center gap-[3px] select-none h-4`}>
                                    <span className={`text-[11px] font-medium ${isMe ? 'text-[#53bdeb]' : 'text-[#aeb5bc]'}`}>
                                        {format(msg.timestamp, 'HH:mm')}
                                    </span>
                                    {isMe && (
                                        <span className="text-[#53bdeb]">
                                            <CheckCheck size={14} strokeWidth={2.5} />
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
            <div ref={messagesEndRef} className="h-4"/>
        </div>
      </div>

      {/* --- Input Area --- */}
      {canPost ? (
          <div className="z-20 bg-white/80 backdrop-blur-xl px-4 py-3 flex items-end gap-3 border-t border-white/50 shadow-lg">
            
            {/* Attachment Menu Popup */}
            {showAttachMenu && (
                <>
                <div className="fixed inset-0 z-30" onClick={() => setShowAttachMenu(false)}></div>
                <div className="absolute bottom-[80px] left-5 bg-white/90 backdrop-blur-2xl rounded-[32px] p-3 shadow-majestic border border-white/40 grid grid-cols-3 gap-3 w-80 animate-slide-up z-40">
                    <button onClick={() => handleAttachClick('photo')} className="flex flex-col items-center justify-center p-4 hover:bg-white rounded-2xl transition gap-2 group shadow-sm hover:shadow-md">
                        <div className="w-14 h-14 bg-gradient-to-br from-blue-100 to-blue-200 text-blue-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform"><ImageIcon size={26}/></div>
                        <span className="text-xs font-bold text-gray-600">Gallery</span>
                    </button>
                    <button onClick={() => handleAttachClick('file')} className="flex flex-col items-center justify-center p-4 hover:bg-white rounded-2xl transition gap-2 group shadow-sm hover:shadow-md">
                        <div className="w-14 h-14 bg-gradient-to-br from-purple-100 to-purple-200 text-purple-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform"><FileText size={26}/></div>
                        <span className="text-xs font-bold text-gray-600">File</span>
                    </button>
                    <button onClick={() => handleAttachClick('camera')} className="flex flex-col items-center justify-center p-4 hover:bg-white rounded-2xl transition gap-2 group shadow-sm hover:shadow-md">
                        <div className="w-14 h-14 bg-gradient-to-br from-red-100 to-red-200 text-red-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform"><Camera size={26}/></div>
                        <span className="text-xs font-bold text-gray-600">Camera</span>
                    </button>
                </div>
                </>
            )}

            {/* Emoji Picker Popup */}
            {showEmojiPicker && (
                <>
                <div className="fixed inset-0 z-30" onClick={() => setShowEmojiPicker(false)}></div>
                <div className="absolute bottom-[80px] left-2 right-2 md:left-auto md:w-80 h-72 bg-white/90 backdrop-blur-2xl rounded-[32px] shadow-majestic border border-white/40 flex flex-col z-40 animate-slide-up overflow-hidden">
                    <div className="p-3 bg-gray-50/50 border-b border-gray-100 text-xs font-bold text-gray-400 uppercase tracking-wide text-center">
                        Quick Reactions
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 emoji-grid content-start">
                        {commonEmojis.map(emoji => (
                            <button 
                                key={emoji} 
                                onClick={() => handleAddEmoji(emoji)}
                                className="text-3xl w-full h-12 hover:bg-white rounded-2xl transition-transform hover:scale-125 active:scale-95 flex items-center justify-center hover:shadow-sm"
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                </div>
                </>
            )}

            <button 
                onClick={() => setShowAttachMenu(!showAttachMenu)} 
                className={`p-3 rounded-full transition-colors ${showAttachMenu ? 'text-tg-primary bg-blue-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
            >
                <Paperclip size={26} className="transform -rotate-45" />
            </button>
            
            <div className="flex-1 bg-gray-100/80 hover:bg-white focus-within:bg-white rounded-[26px] flex items-center min-h-[50px] px-2 transition-all duration-300 focus-within:ring-2 focus-within:ring-tg-primary/30 border border-transparent focus-within:border-tg-primary/20 shadow-inner">
              <input
                type="text"
                className="flex-1 bg-transparent outline-none text-gray-900 placeholder-gray-500 py-3 px-4 text-[16px]"
                placeholder={isUploading ? "Uploading..." : "Message"}
                value={newMessage}
                disabled={isUploading}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
              />
              <button 
                onClick={() => setShowEmojiPicker(!showEmojiPicker)} 
                className={`p-2 mr-1 rounded-full transition-colors ${showEmojiPicker ? 'text-yellow-500 bg-yellow-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
              >
                  <Smile size={26} />
              </button>
            </div>
            
            <button 
                onClick={() => handleSend()} 
                disabled={isUploading}
                className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all duration-300 shadow-lg shadow-blue-500/20 ${newMessage.trim() 
                    ? 'bg-tg-primary text-white hover:bg-tg-primary-dark hover:scale-105 active:scale-95' 
                    : 'bg-tg-primary text-white hover:bg-tg-primary-dark hover:scale-105 active:scale-95'
                } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {newMessage.trim() 
                  ? <Send size={22} className="ml-0.5" /> 
                  : <Mic size={24} />
              } 
            </button>
          </div>
      ) : (
          <div className="bg-white/95 backdrop-blur z-20 p-5 text-center text-gray-500 text-sm font-bold border-t border-gray-100 uppercase tracking-widest">
              Broadcast Channel
          </div>
      )}

      {showAddMember && (
          <AddMemberModal 
              chatId={chat.id} 
              existingParticipants={chat.participants}
              onClose={() => setShowAddMember(false)} 
          />
      )}
    </div>
  );
};

export default ChatWindow;