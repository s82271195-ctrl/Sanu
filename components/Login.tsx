import React, { useState } from 'react';
import { User } from '../types';
import { registerUser, loginUser } from '../services/dataService';
import { Loader2, ArrowRight } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
        let user;
        if (isSignUp) {
            user = await registerUser(email, password, name);
        } else {
            user = await loginUser(email, password);
        }
        onLogin(user);
    } catch (err: any) {
        if (err.code === 'auth/invalid-credential') setError('Invalid email or password.');
        else if (err.code === 'auth/email-already-in-use') setError('Email is already registered.');
        else if (err.code === 'auth/weak-password') setError('Password too weak.');
        else setError(err.message);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5] p-4 font-sans text-gray-800">
      <div className="bg-white w-full max-w-[440px] rounded-[40px] shadow-soft overflow-hidden flex flex-col transform transition-all hover:shadow-majestic duration-500 border border-white/50">
        
        {/* Header Section */}
        <div className="flex flex-col items-center pt-14 pb-8 px-8 bg-gradient-to-b from-white to-gray-50">
            <div className="w-24 h-24 bg-gradient-to-tr from-tg-primary to-tg-primary-dark rounded-[30px] flex items-center justify-center shadow-lg shadow-blue-500/30 mb-6 transform rotate-3 hover:rotate-6 transition-transform duration-500">
                <svg viewBox="0 0 24 24" fill="white" className="w-12 h-12 transform translate-x-[-2px] translate-y-[2px]">
                    <path d="M2.00098 21.0001L10.001 2.0001L22.001 10.0001L2.00098 21.0001ZM10.501 5.5001V12.5001H17.501L10.501 5.5001Z" />
                </svg>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">NexChat</h1>
            <p className="text-gray-500 text-sm mt-3 font-medium bg-gray-100/50 px-4 py-1 rounded-full">Fast. Secure. Professional.</p>
        </div>

        {/* Form Section */}
        <div className="px-10 pb-14 flex-1">
             <div className="flex bg-gray-100 p-1.5 rounded-[20px] mb-8 relative">
                 <button onClick={() => { setIsSignUp(false); setError(''); }} className={`relative z-10 flex-1 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 ${!isSignUp ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Login</button>
                 <button onClick={() => { setIsSignUp(true); setError(''); }} className={`relative z-10 flex-1 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 ${isSignUp ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Sign Up</button>
             </div>

             {error && (
                <div className="mb-6 flex items-center text-red-600 text-sm bg-red-50 p-4 rounded-2xl border border-red-100 animate-in fade-in slide-in-from-top-2">
                    <span className="mr-2 text-lg">⚠️</span> {error}
                </div>
             )}

             <form onSubmit={handleSubmit} className="space-y-5">
                 {isSignUp && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-left-2">
                        <label className="text-xs font-bold text-tg-primary ml-3 uppercase tracking-wider">Full Name</label>
                        <input type="text" required value={name} onChange={e => setName(e.target.value)} className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-5 py-4 outline-none focus:border-tg-primary focus:ring-4 focus:ring-tg-primary/10 transition-all font-medium text-gray-900 placeholder:text-gray-400" placeholder="John Doe" />
                    </div>
                 )}
                 <div className="space-y-2">
                    <label className="text-xs font-bold text-tg-primary ml-3 uppercase tracking-wider">Email Address</label>
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-5 py-4 outline-none focus:border-tg-primary focus:ring-4 focus:ring-tg-primary/10 transition-all font-medium text-gray-900 placeholder:text-gray-400" placeholder="hello@example.com" />
                 </div>
                 <div className="space-y-2">
                    <label className="text-xs font-bold text-tg-primary ml-3 uppercase tracking-wider">Password</label>
                    <input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl px-5 py-4 outline-none focus:border-tg-primary focus:ring-4 focus:ring-tg-primary/10 transition-all font-medium text-gray-900 placeholder:text-gray-400" placeholder="••••••••" />
                 </div>

                 <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-tg-primary to-tg-primary-dark hover:shadow-lg hover:shadow-blue-200 text-white font-bold py-4 rounded-2xl transition-all duration-300 active:scale-[0.98] flex justify-center items-center mt-6 group">
                     {loading ? <Loader2 className="animate-spin" /> : <span className="flex items-center">Start Messaging <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform"/></span>}
                 </button>
             </form>
        </div>
      </div>
      
      <div className="fixed bottom-6 text-xs text-gray-400 font-medium tracking-wide opacity-60">
        &copy; {new Date().getFullYear()} NexChat Secure System
      </div>
    </div>
  );
};

export default Login;