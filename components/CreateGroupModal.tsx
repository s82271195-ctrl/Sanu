import React, { useState } from 'react';
import { createGroup, searchUsers } from '../services/dataService';
import { X, Users, Loader2, Check } from 'lucide-react';
import { User } from '../types';

interface CreateGroupModalProps {
  ownerId: string;
  onClose: () => void;
  onCreated: () => void;
}

const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ ownerId, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (term: string) => {
    setSearchTerm(term);
    if (term.length > 2) {
      const results = await searchUsers(term);
      // Filter out self and already selected users
      setSearchResults(results.filter(u => u.uid !== ownerId && !selectedUsers.find(sel => sel.uid === u.uid)));
    } else {
      setSearchResults([]);
    }
  };

  const toggleUser = (user: User) => {
      if (selectedUsers.find(u => u.uid === user.uid)) {
          setSelectedUsers(prev => prev.filter(u => u.uid !== user.uid));
      } else {
          setSelectedUsers(prev => [...prev, user]);
          setSearchTerm('');
          setSearchResults([]);
      }
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
        await createGroup(ownerId, name, selectedUsers.map(u => u.uid));
        onCreated();
        onClose();
    } catch (e) {
        alert("Failed to create group");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-white p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-800">New Group</h2>
            <button onClick={onClose} className="text-gray-500 hover:bg-gray-100 p-2 rounded-full transition"><X size={20}/></button>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto">
            <div className="flex flex-col items-center text-center mb-6">
                <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 text-tg-primary border border-blue-100">
                    <Users size={32} />
                </div>
                
                <input 
                    type="text" 
                    placeholder="Group Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-tg-primary focus:ring-1 focus:ring-tg-primary outline-none transition-all text-center font-medium"
                />
            </div>

            <div className="space-y-4">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide px-1">Add Members</h3>
                
                <input 
                    type="text" 
                    placeholder="Search people..."
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-gray-50 border border-gray-200 focus:border-tg-primary outline-none text-sm"
                />

                {/* Selected Chips */}
                {selectedUsers.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {selectedUsers.map(u => (
                            <div key={u.uid} className="bg-blue-50 text-tg-primary px-3 py-1 rounded-full text-sm font-medium flex items-center gap-1 border border-blue-100">
                                <span>{u.displayName}</span>
                                <button onClick={() => toggleUser(u)} className="hover:bg-blue-200 rounded-full p-0.5"><X size={12}/></button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Search Results */}
                <div className="space-y-1">
                    {searchResults.map(user => (
                         <div key={user.uid} onClick={() => toggleUser(user)} className="p-2 flex items-center gap-3 hover:bg-gray-50 rounded-lg cursor-pointer transition">
                             <img src={user.photoURL} className="w-10 h-10 rounded-full bg-gray-200 object-cover"/>
                             <div className="flex-1">
                                 <div className="font-semibold text-sm text-gray-900">{user.displayName}</div>
                                 <div className="text-xs text-gray-500">@{user.email.split('@')[0]}</div>
                             </div>
                         </div>
                    ))}
                    {searchTerm && searchResults.length === 0 && <div className="text-center text-gray-400 text-sm py-4">No users found</div>}
                </div>
            </div>
        </div>

        <div className="p-4 border-t border-gray-100">
            <button 
                onClick={handleCreate}
                disabled={loading || !name}
                className="w-full bg-tg-primary disabled:opacity-50 text-white py-3 rounded-xl font-medium hover:bg-tg-primary-dark transition-all flex justify-center items-center shadow-lg shadow-blue-200"
            >
                {loading ? <Loader2 className="animate-spin" /> : "Create Group"}
            </button>
        </div>
      </div>
    </div>
  );
};

export default CreateGroupModal;