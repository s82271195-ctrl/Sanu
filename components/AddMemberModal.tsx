import React, { useState } from 'react';
import { searchUsers, addParticipantToChat } from '../services/dataService';
import { X, UserPlus, Loader2 } from 'lucide-react';
import { User } from '../types';

interface AddMemberModalProps {
  chatId: string;
  existingParticipants: string[];
  onClose: () => void;
}

const AddMemberModal: React.FC<AddMemberModalProps> = ({ chatId, existingParticipants, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (term: string) => {
    setSearchTerm(term);
    if (term.length > 2) {
      const results = await searchUsers(term);
      // Filter out users already in the chat
      setSearchResults(results.filter(u => !existingParticipants.includes(u.uid)));
    } else {
      setSearchResults([]);
    }
  };

  const handleAddUser = async (user: User) => {
    if (confirm(`Add ${user.displayName} to this group?`)) {
        setLoading(true);
        try {
            await addParticipantToChat(chatId, user.uid);
            onClose();
        } catch (e) {
            alert("Failed to add member");
        } finally {
            setLoading(false);
        }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-white p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-800">Add Member</h2>
            <button onClick={onClose} className="text-gray-500 hover:bg-gray-100 p-2 rounded-full transition"><X size={20}/></button>
        </div>
        
        <div className="p-4 flex-1 min-h-[300px]">
            <input 
                type="text" 
                placeholder="Search people to add..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-tg-primary outline-none mb-4"
                autoFocus
            />

            {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="animate-spin text-tg-primary"/></div>
            ) : (
                <div className="space-y-1">
                    {searchResults.map(user => (
                         <div key={user.uid} onClick={() => handleAddUser(user)} className="p-3 flex items-center gap-3 hover:bg-gray-50 rounded-lg cursor-pointer transition border border-transparent hover:border-gray-100">
                             <img src={user.photoURL} className="w-10 h-10 rounded-full bg-gray-200 object-cover"/>
                             <div className="flex-1">
                                 <div className="font-semibold text-sm text-gray-900">{user.displayName}</div>
                                 <div className="text-xs text-gray-500">@{user.email.split('@')[0]}</div>
                             </div>
                             <div className="bg-gray-100 p-2 rounded-full text-tg-primary">
                                 <UserPlus size={16} />
                             </div>
                         </div>
                    ))}
                    {searchTerm && searchResults.length === 0 && <div className="text-center text-gray-400 text-sm py-8">No new users found</div>}
                    {!searchTerm && <div className="text-center text-gray-400 text-sm py-8">Type to search users</div>}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default AddMemberModal;