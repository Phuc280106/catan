import { useCallback, useEffect, useRef, useState } from 'react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useVoiceChat({ socket, roomCode, playerId }) {
  const [micActive, setMicActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [voicePeers, setVoicePeers] = useState({}); // peerId -> { muted }
  const [voiceError, setVoiceError] = useState('');

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> RTCPeerConnection
  const audiosRef = useRef(new Map()); // peerId -> HTMLAudioElement
  const speakerMutedRef = useRef(false);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
    for (const audio of audiosRef.current.values()) {
      audio.muted = speakerMuted;
    }
  }, [speakerMuted]);

  const cleanupPeer = useCallback((peerId) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    const audio = audiosRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audiosRef.current.delete(peerId);
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerId) => {
      if (peersRef.current.has(peerId)) {
        return peersRef.current.get(peerId);
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      peersRef.current.set(peerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('voice_signal', {
            toId: peerId,
            signal: { type: 'ice', candidate: event.candidate },
          });
        }
      };

      pc.ontrack = (event) => {
        let audio = audiosRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.playsInline = true;
          audio.muted = speakerMutedRef.current;
          document.body.appendChild(audio);
          audiosRef.current.set(peerId, audio);
        }
        audio.srcObject = event.streams[0];
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupPeer(peerId);
        }
      };

      return pc;
    },
    [cleanupPeer, socket]
  );

  const initiateCall = useCallback(
    async (peerId) => {
      const pc = createPeerConnection(peerId);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('voice_signal', {
          toId: peerId,
          signal: { type: 'offer', sdp: pc.localDescription },
        });
      } catch {
        // Ignore transient negotiation errors
      }
    },
    [createPeerConnection, socket]
  );

  useEffect(() => {
    if (!roomCode || !playerId) return;

    function onVoicePeers(peers) {
      const map = {};
      for (const p of peers) {
        map[p.playerId] = { muted: p.muted };
        initiateCall(p.playerId);
      }
      setVoicePeers((prev) => ({ ...prev, ...map }));
    }

    function onPeerJoined({ playerId: peerId, muted }) {
      setVoicePeers((prev) => ({ ...prev, [peerId]: { muted } }));
      if (localStreamRef.current) {
        initiateCall(peerId);
      }
    }

    function onPeerLeft({ playerId: peerId }) {
      setVoicePeers((prev) => {
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
      cleanupPeer(peerId);
    }

    function onPeerMute({ playerId: peerId, muted }) {
      setVoicePeers((prev) => ({
        ...prev,
        [peerId]: { muted },
      }));
    }

    async function onVoiceSignal({ fromId, signal }) {
      const pc = createPeerConnection(fromId);
      try {
        if (signal.type === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice_signal', {
            toId: fromId,
            signal: { type: 'answer', sdp: pc.localDescription },
          });
        } else if (signal.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        } else if (signal.type === 'ice' && signal.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      } catch {
        // Ignore stale ICE/SDP errors
      }
    }

    socket.on('voice_peers', onVoicePeers);
    socket.on('voice_peer_joined', onPeerJoined);
    socket.on('voice_peer_left', onPeerLeft);
    socket.on('voice_peer_mute', onPeerMute);
    socket.on('voice_signal', onVoiceSignal);

    return () => {
      socket.off('voice_peers', onVoicePeers);
      socket.off('voice_peer_joined', onPeerJoined);
      socket.off('voice_peer_left', onPeerLeft);
      socket.off('voice_peer_mute', onPeerMute);
      socket.off('voice_signal', onVoiceSignal);
    };
  }, [cleanupPeer, createPeerConnection, initiateCall, playerId, roomCode, socket]);

  const stopVoice = useCallback(() => {
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    for (const peerId of [...peersRef.current.keys()]) {
      cleanupPeer(peerId);
    }
    setMicActive(false);
    setMicMuted(false);
    socket.emit('voice_leave');
  }, [cleanupPeer, socket]);

  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) track.stop();
      }
      for (const peerId of [...peersRef.current.keys()]) {
        cleanupPeer(peerId);
      }
    };
  }, [cleanupPeer]);

  const toggleMic = useCallback(async () => {
    setVoiceError('');
    if (!micActive) {
      if (!navigator.mediaDevices?.getUserMedia) {
        setVoiceError('Trình duyệt không hỗ trợ Micro (cần HTTPS hoặc localhost).');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        localStreamRef.current = stream;
        setMicActive(true);
        setMicMuted(false);

        // Attach tracks to any already-connected peers
        for (const [peerId, pc] of peersRef.current.entries()) {
          for (const track of stream.getTracks()) {
            pc.addTrack(track, stream);
          }
          initiateCall(peerId);
        }

        socket.emit('voice_join');
      } catch {
        setVoiceError('Không thể truy cập Micro. Hãy cấp quyền Micro trong trình duyệt!');
      }
      return;
    }

    const nextMuted = !micMuted;
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
    setMicMuted(nextMuted);
    socket.emit('voice_mute_state', { muted: nextMuted });
  }, [initiateCall, micActive, micMuted, socket]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerMuted((prev) => !prev);
  }, []);

  return {
    micActive,
    micMuted,
    speakerMuted,
    voicePeers,
    voiceError,
    toggleMic,
    toggleSpeaker,
    stopVoice,
  };
}
