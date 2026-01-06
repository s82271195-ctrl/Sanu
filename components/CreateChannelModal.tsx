import React, { useState } from 'react';
import { createChannel } from '../services/dataService';
import { X, Megaphone, Loader2 } from 'lucide-react';

interface CreateChannelModalProps {
  ownerId: string;
  onClose: () => void;
  onCreated: () => void;
}

const CreateChannelModal: React.FC<CreateChannelModalProps> = ({ ownerId, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
        await createChannel(ownerId, name, description);
        onCreated();
        onClose();
    } catch (e) {
        alert("Failed to create channel");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-white p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-800">New Channel</h2>
            <button onClick={onClose} className="text-gray-500 hover:bg-gray-100 p-2 rounded-full transition"><X size={20}/></button>
        </div>
        
        <div className="p-6 flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 text-tg-primary">
                <Megaphone size={32} />
            </div>
            <p className="text-sm text-gray-500 mb-6">Channels are a tool for broadcasting your public messages to large audiences.</p>

            <div className="w-full space-y-4 text-left">
                <div>
                    <input 
                        type="text" 
                        placeholder="Channel Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:border-tg-primary focus:ring-1 focus:ring-tg-primary outline-none transition-all"
                    />
                </div>
                <div>
                    <input 
                        type="text" 
                        placeholder="Description (Optional)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:border-tg-primary focus:ring-1 focus:ring-tg-primary outline-none transition-all"
                    />
                </div>
            </div>

            <button 
                onClick={handleCreate}
                disabled={loading || !name}
                className="mt-6 w-full bg-tg-primary disabled:opacity-50 text-white py-3 rounded-xl font-medium hover:bg-tg-primary-dark transition-all flex justify-center items-center"
            >
                {loading ? <Loader2 className="animate-spin" /> : "Create Channel"}
            </button>
        </div>
      </div>
    </div>
  );
};

export default CreateChannelModal;