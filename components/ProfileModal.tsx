import React, { useState, useRef } from 'react';
import { User } from '../types';
import { updateUserProfile, uploadFile } from '../services/dataService';
import { X, Camera, Save, Loader2 } from 'lucide-react';

interface ProfileModalProps {
  user: User;
  onClose: () => void;
  onUpdate: (updatedUser: User) => void;
}

const ProfileModal: React.FC<ProfileModalProps> = ({ user, onClose, onUpdate }) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [about, setAbout] = useState(user.about || '');
  const [photoURL, setPhotoURL] = useState(user.photoURL || '');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    setLoading(true);
    try {
        const updates = { displayName, about, photoURL };
        await updateUserProfile(user.uid, updates);
        onUpdate({ ...user, ...updates });
        onClose();
    } catch (e) {
        alert("Failed to update profile");
    } finally {
        setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setUploading(true);
      try {
          // Upload to 'profile_photos' folder
          const { url } = await uploadFile(file, 'profile_photos');
          setPhotoURL(url);
      } catch (error) {
          console.error("Profile photo upload failed", error);
          alert("Failed to upload photo");
      } finally {
          setUploading(false);
          // Reset input value to allow selecting same file again if needed
          if (e.target) e.target.value = '';
      }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-[32px] shadow-majestic overflow-hidden transform transition-all scale-100 border border-white/20">
        <div className="bg-gradient-to-r from-tg-primary to-tg-primary-dark p-5 flex justify-between items-center text-white">
            <h2 className="text-xl font-bold tracking-tight">Edit Profile</h2>
            <button onClick={onClose} className="hover:bg-white/20 p-2 rounded-full transition-colors active:scale-90"><X size={24}/></button>
        </div>
        
        <div className="p-8 flex flex-col items-center">
            <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="image/*" 
                className="hidden" 
            />

            <div 
                className="relative mb-8 group cursor-pointer" 
                onClick={() => !uploading && fileInputRef.current?.click()}
                title="Change Profile Photo"
            >
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-xl relative bg-gray-100 group-hover:scale-105 transition-transform duration-300">
                    <img 
                        src={photoURL} 
                        className={`w-full h-full object-cover transition-opacity ${uploading ? 'opacity-50' : ''}`} 
                        alt="Profile" 
                    />
                    {uploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <Loader2 className="animate-spin text-white" size={32} />
                        </div>
                    )}
                </div>
                {!uploading && (
                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <Camera className="text-white drop-shadow-md" size={32} />
                    </div>
                )}
            </div>

            <div className="w-full space-y-6">
                <div className="group">
                    <label className="text-xs font-bold text-tg-primary uppercase tracking-widest ml-1 mb-1 block">Display Name</label>
                    <input 
                        type="text" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-tg-primary focus:ring-4 focus:ring-tg-primary/10 transition-all font-medium text-gray-900"
                    />
                </div>
                
                <div className="group">
                    <label className="text-xs font-bold text-tg-primary uppercase tracking-widest ml-1 mb-1 block">Bio</label>
                    <textarea 
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-tg-primary focus:ring-4 focus:ring-tg-primary/10 transition-all font-medium text-gray-900 resize-none"
                        rows={3}
                    />
                </div>
            </div>

            <button 
                onClick={handleSave}
                disabled={loading || uploading}
                className="mt-10 w-full bg-tg-primary disabled:opacity-70 text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-500/30 hover:bg-tg-primary-dark transition-all flex justify-center items-center gap-2 active:scale-95 group"
            >
                {loading ? <Loader2 className="animate-spin" /> : <><Save size={20} className="group-hover:scale-110 transition-transform"/> Save Changes</>}
            </button>
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;