import React, { useEffect, useState, useRef } from 'react';
import { Mic, MicOff, PhoneOff, Video as VideoIcon, VideoOff, Phone, User as UserIcon } from 'lucide-react';
import { CallState, User } from '../types';
import { DEFAULT_AVATAR } from '../constants';
import { 
    createCallDoc, 
    updateCallStatus, 
    addIceCandidate, 
    subscribeToCall, 
    subscribeToCandidates,
    saveOffer,
    saveAnswer 
} from '../services/dataService';

interface CallInterfaceProps {
  currentUser: User;
  callState: CallState;
  incomingCallId: string | null;
  onEndCall: () => void;
}

// Public STUN servers
const servers = {
  iceServers: [
    {
      urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'],
    },
  ],
  iceCandidatePoolSize: 10,
};

const CallInterface: React.FC<CallInterfaceProps> = ({ currentUser, callState, incomingCallId, onEndCall }) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(callState.type === 'audio');
  const [status, setStatus] = useState(callState.isIncoming ? 'Incoming Call...' : 'Calling...');
  const [callId, setCallId] = useState<string | null>(incomingCallId);
  const [isAnswered, setIsAnswered] = useState(!callState.isIncoming);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const candidateQueue = useRef<RTCIceCandidate[]>([]);
  const unsubscribeCallRef = useRef<(() => void) | undefined>(undefined);
  const unsubscribeCandidatesRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const startCall = async () => {
      try {
        // 1. Get Local Stream
        const stream = await navigator.mediaDevices.getUserMedia({
            video: callState.type === 'video' ? { facingMode: 'user' } : false,
            audio: true
        });
        localStream.current = stream;
        
        // Push local stream to video element
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            localVideoRef.current.muted = true; // Avoid feedback
        }

        // 2. Create Peer Connection
        const pc = new RTCPeerConnection(servers);
        peerConnection.current = pc;

        // Add local tracks to PC
        stream.getTracks().forEach(track => {
            pc.addTrack(track, stream);
        });

        // Pull remote tracks to video element
        pc.ontrack = (event) => {
            if (remoteVideoRef.current) {
                const remoteStream = new MediaStream();
                event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
                remoteVideoRef.current.srcObject = remoteStream;
            }
        };

        // Handle ICE Candidates
        // Queue candidates until remote description is set
        const handleRemoteCandidate = (c: any) => {
            const candidate = new RTCIceCandidate(c);
            if (pc.remoteDescription) {
                pc.addIceCandidate(candidate).catch(e => console.error("Error adding candidate", e));
            } else {
                candidateQueue.current.push(candidate);
            }
        };

        // Determine Role
        if (!callState.isIncoming) {
            // --- CALLER LOGIC ---
            setStatus('Calling...');
            const id = await createCallDoc(currentUser, callState.remoteUserId!, callState.type);
            setCallId(id);

            // Create Offer
            const offerDescription = await pc.createOffer();
            await pc.setLocalDescription(offerDescription);

            const offer = {
                sdp: offerDescription.sdp,
                type: offerDescription.type,
            };
            await saveOffer(id, offer);

            // Listen for Answer
            const unsubCall = subscribeToCall(id, (data) => {
                if (!pc.currentRemoteDescription && data?.answer) {
                    const answerDescription = new RTCSessionDescription(data.answer);
                    pc.setRemoteDescription(answerDescription);
                    setStatus('Connected');
                    // Flush Queue
                    candidateQueue.current.forEach(c => pc.addIceCandidate(c).catch(console.error));
                    candidateQueue.current = [];
                }
                if (data?.status === 'ended' || data?.status === 'denied') {
                    setStatus('Call Ended');
                    setTimeout(cleanup, 1000);
                }
            });
            unsubscribeCallRef.current = unsubCall;

            // Listen for Remote Candidates (Callee candidates)
            const unsubCand = subscribeToCandidates(id, 'callee', (candidates) => {
                candidates.forEach(handleRemoteCandidate);
            });
            unsubscribeCandidatesRef.current = unsubCand;

            // Push Local Candidates (Caller candidates)
            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    addIceCandidate(id, event.candidate, 'caller');
                }
            };

        } else {
            // --- CALLEE PREVIEW (Wait for answer) ---
             if (incomingCallId) {
                const unsubCall = subscribeToCall(incomingCallId, (data) => {
                     if (data?.status === 'ended') {
                         setStatus('Missed Call');
                         setTimeout(cleanup, 1000);
                     }
                 });
                 unsubscribeCallRef.current = unsubCall;
             }
        }

      } catch (err) {
          console.error("Error accessing media devices", err);
          setStatus('Error accessing camera/mic');
      }
    };

    startCall();

    return () => {
        cleanup();
    };
  }, []); // Run once on mount

  const handleAnswer = async () => {
      if (!callId || !peerConnection.current) return;
      setIsAnswered(true);
      setStatus('Connecting...');
      
      const pc = peerConnection.current;

      const handleRemoteCandidate = (c: any) => {
            const candidate = new RTCIceCandidate(c);
            if (pc.remoteDescription) {
                pc.addIceCandidate(candidate).catch(e => console.error(e));
            } else {
                candidateQueue.current.push(candidate);
            }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
            addIceCandidate(callId, event.candidate, 'callee');
        }
      };

      const unsubCall = subscribeToCall(callId, async (data) => {
           if (data?.offer && !pc.currentRemoteDescription) {
               const offerDescription = new RTCSessionDescription(data.offer);
               await pc.setRemoteDescription(offerDescription);

               const answerDescription = await pc.createAnswer();
               await pc.setLocalDescription(answerDescription);

               const answer = {
                   type: answerDescription.type,
                   sdp: answerDescription.sdp,
               };
               await saveAnswer(callId, answer);
               await updateCallStatus(callId, 'answered');
               setStatus('Connected');
               
               candidateQueue.current.forEach(c => pc.addIceCandidate(c).catch(console.error));
               candidateQueue.current = [];
           }
           if (data?.status === 'ended') {
               setStatus('Call Ended');
               setTimeout(cleanup, 1000);
           }
      });
      if (unsubscribeCallRef.current) unsubscribeCallRef.current();
      unsubscribeCallRef.current = unsubCall;

      const unsubCand = subscribeToCandidates(callId, 'caller', (candidates) => {
        candidates.forEach(handleRemoteCandidate);
      });
      unsubscribeCandidatesRef.current = unsubCand;
  };

  const cleanup = () => {
      if (localStream.current) {
          localStream.current.getTracks().forEach(track => track.stop());
      }
      if (peerConnection.current) {
          peerConnection.current.close();
      }
      if (unsubscribeCallRef.current) unsubscribeCallRef.current();
      if (unsubscribeCandidatesRef.current) unsubscribeCandidatesRef.current();
      
      onEndCall();
  };

  const handleEndCall = async () => {
      setStatus('Ending...');
      if (callId) {
          await updateCallStatus(callId, isAnswered ? 'ended' : 'denied'); 
      }
      cleanup();
  };

  const toggleMute = () => {
      if (localStream.current) {
          localStream.current.getAudioTracks().forEach(track => track.enabled = !track.enabled);
          setIsMuted(!localStream.current.getAudioTracks()[0].enabled);
      }
  };

  const toggleVideo = () => {
    if (localStream.current) {
        localStream.current.getVideoTracks().forEach(track => track.enabled = !track.enabled);
        setIsVideoOff(!localStream.current.getVideoTracks()[0].enabled);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0f0f11] flex flex-col items-center justify-center overflow-hidden animate-fade-in">
      
      {/* Remote Video (Full Screen) */}
      <div className="absolute inset-0 z-0">
          <video 
            ref={remoteVideoRef} 
            autoPlay 
            playsInline 
            className={`w-full h-full object-cover transition-opacity duration-700 ${status === 'Connected' ? 'opacity-100' : 'opacity-0'}`}
          />
          
          {/* Avatar / Placeholder Layer */}
          <div className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#1c1c1e] to-[#0f0f11] z-[-1] ${status === 'Connected' ? 'hidden' : 'flex'}`}>
             <div className="w-40 h-40 rounded-[40px] overflow-hidden border-4 border-white/5 shadow-2xl mb-8 relative animate-pulse">
                 <img src={DEFAULT_AVATAR} className="w-full h-full object-cover opacity-60" alt="User"/>
                 <div className="absolute inset-0 flex items-center justify-center">
                    <UserIcon size={64} className="text-white opacity-80" />
                 </div>
             </div>
             <h2 className="text-4xl font-bold text-white tracking-tight mb-3 text-center px-4">{callState.remoteUserName}</h2>
             <p className={`text-white/60 font-medium text-lg ${status.includes('Calling') ? 'animate-pulse' : ''}`}>{status}</p>
          </div>
      </div>

      {/* Local Video (Floating) - Super Round */}
      <div className={`
          absolute top-8 right-8 w-36 h-56 md:w-48 md:h-72 bg-black/40 backdrop-blur-xl rounded-[32px] border border-white/10 overflow-hidden shadow-2xl transition-all duration-500 z-10
          ${(isVideoOff || callState.type === 'audio') ? 'opacity-0 pointer-events-none scale-90 translate-y-10' : 'opacity-100 scale-100 translate-y-0'}
      `}>
          <video 
            ref={localVideoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover transform scale-x-[-1]" 
          />
      </div>

      {/* Controls Container - Floating Glass Bar */}
      <div className="absolute bottom-12 left-0 right-0 z-20 px-6">
        
        {(!isAnswered && callState.isIncoming) ? (
             /* Incoming Call Controls */
             <div className="flex justify-center gap-12 items-center">
                 <button onClick={handleEndCall} className="flex flex-col items-center gap-3 group">
                     <div className="w-20 h-20 rounded-full bg-red-500/90 hover:bg-red-500 flex items-center justify-center shadow-majestic group-hover:scale-110 transition-all duration-300 backdrop-blur-md">
                         <PhoneOff size={32} fill="white" className="text-white"/>
                     </div>
                     <span className="text-white/80 text-sm font-bold tracking-wide">Decline</span>
                 </button>
                 
                 <div className="flex flex-col items-center gap-3 group">
                    <button onClick={handleAnswer} className="w-20 h-20 rounded-full bg-green-500/90 hover:bg-green-500 flex items-center justify-center shadow-majestic group-hover:scale-110 transition-all duration-300 backdrop-blur-md animate-bounce-slow">
                         <Phone size={32} fill="white" className="text-white"/>
                    </button>
                    <span className="text-white/80 text-sm font-bold tracking-wide">Accept</span>
                 </div>
             </div>
        ) : (
             /* Active Call Controls */
             <div className="flex justify-center items-center gap-6 bg-black/40 backdrop-blur-2xl px-8 py-5 rounded-[40px] max-w-fit mx-auto border border-white/10 shadow-majestic">
                
                {/* Toggle Video */}
                {callState.type === 'video' && (
                    <button 
                    onClick={toggleVideo}
                    className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${isVideoOff ? 'bg-white text-black hover:bg-gray-200' : 'bg-white/10 text-white hover:bg-white/20'}`}
                    >
                    {isVideoOff ? <VideoOff size={24} /> : <VideoIcon size={24} />}
                    </button>
                )}

                {/* Toggle Mute */}
                <button 
                  onClick={toggleMute}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${isMuted ? 'bg-white text-black hover:bg-gray-200' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
                </button>

                {/* End Call */}
                <button 
                  onClick={handleEndCall}
                  className="w-16 h-16 rounded-[24px] bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 ml-2"
                >
                  <PhoneOff size={28} fill="white" className="text-white" />
                </button>
             </div>
        )}
      </div>
    </div>
  );
};

export default CallInterface;