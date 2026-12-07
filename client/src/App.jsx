import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import HexBoard from './components/HexBoard.jsx';
import DiceOverlay from './components/DiceOverlay.jsx';
import {
  DevCardResourceModal,
  DiscardModal,
  GameOverModal,
  GoldPickModal,
  RobberStealModal,
  RulesModal,
  TradeModal,
} from './components/Modals.jsx';
import { BUILD_COSTS, DEV_CARD_META, RESOURCE_META, RESOURCES } from './constants.js';
import { sound } from './utils/sound.js';
import { useVoiceChat } from './hooks/useVoiceChat.js';

const socket = io({ autoConnect: true });

function canAfford(resources, cost) {
  if (!resources) return false;
  return Object.entries(cost).every(([r, amt]) => (resources[r] || 0) >= amt);
}

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [playerName, setPlayerName] = useState(() => sessionStorage.getItem('catan_name') || '');
  const [roomMode, setRoomMode] = useState('standard'); // 'standard' | 'seafarers'
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [playerId, setPlayerId] = useState(() => sessionStorage.getItem('catan_playerId') || null);
  const [roomCode, setRoomCode] = useState(() => sessionStorage.getItem('catan_roomCode') || null);
  const [errorMsg, setErrorMsg] = useState('');

  const [buildMode, setBuildMode] = useState(null); // null | 'road' | 'ship' | 'settlement' | 'city'
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [logTab, setLogTab] = useState('public'); // 'public' | 'private'
  const [showDevDrawer, setShowDevDrawer] = useState(false);
  const [devModalMode, setDevModalMode] = useState(null); // null | 'yearOfPlenty' | 'monopoly'
  const [robberHexChoice, setRobberHexChoice] = useState(null); // { hexId, targets }
  const [muted, setMuted] = useState(sound.muted);
  const [showPopups, setShowPopups] = useState(() => localStorage.getItem('catan_popups') !== 'false');
  const [resourceToast, setResourceToast] = useState(null); // { id, gains: [{ r, amount }] }
  const [stealToast, setStealToast] = useState(null); // { id, role: 'thief' | 'victim', otherName, resource }
  const [diceRollAnim, setDiceRollAnim] = useState(null); // { id, d1, d2, rollerName }

  const prevStateRef = useRef(null);
  const toastTimerRef = useRef(null);
  const stealTimerRef = useRef(null);
  const diceTimerRef = useRef(null);
  const playerIdRef = useRef(playerId);
  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  const showPopupsRef = useRef(showPopups);
  useEffect(() => {
    showPopupsRef.current = showPopups;
  }, [showPopups]);

  const {
    micActive,
    micMuted,
    speakerMuted,
    voicePeers,
    voiceError,
    toggleMic,
    toggleSpeaker,
    stopVoice,
  } = useVoiceChat({ socket, roomCode, playerId });

  useEffect(() => {
    if (voiceError) {
      setErrorMsg(voiceError);
      const t = setTimeout(() => setErrorMsg(''), 4000);
      return () => clearTimeout(t);
    }
  }, [voiceError]);

  useEffect(() => {
    function onConnect() {
      setConnected(true);
      const savedCode = sessionStorage.getItem('catan_roomCode');
      const savedId = sessionStorage.getItem('catan_playerId');
      if (savedCode && savedId) {
        socket.emit('rejoin_room', { code: savedCode, playerId: savedId }, (res) => {
          if (res?.error) {
            sessionStorage.removeItem('catan_roomCode');
            sessionStorage.removeItem('catan_playerId');
            setRoomCode(null);
            setPlayerId(null);
          }
        });
      }
    }

    function onDisconnect() {
      setConnected(false);
    }

    function onRoomUpdate(data) {
      setRoom(data);
      setGameState(null);
    }

    function onGameState(state) {
      const prev = prevStateRef.current;
      const myId = playerIdRef.current;

      if (prev && myId) {
        // 0. Check steal event for thief or victim
        const steal = state.lastStealEvent;
        const isNewSteal = Boolean(steal && steal.id !== prev.lastStealEvent?.id);
        let handledAsSteal = false;

        if (isNewSteal && steal.resource && (steal.thiefId === myId || steal.victimId === myId)) {
          const role = steal.thiefId === myId ? 'thief' : 'victim';
          if (role === 'thief') handledAsSteal = true;
          if (showPopupsRef.current) {
            setStealToast({
              id: steal.id,
              role,
              otherName: role === 'thief' ? steal.victimName : steal.thiefName,
              resource: steal.resource,
            });
            if (stealTimerRef.current) clearTimeout(stealTimerRef.current);
            stealTimerRef.current = setTimeout(() => setStealToast(null), 2800);
          }
          sound.playRobber();
        }

        // 1. Check resource gains for this player
        const prevMe = prev.players?.find((p) => p.id === myId);
        const currMe = state.players?.find((p) => p.id === myId);
        let gainedAny = false;

        if (!handledAsSteal && prevMe?.resources && currMe?.resources) {
          const gains = [];
          for (const r of RESOURCES) {
            const diff = (currMe.resources[r] || 0) - (prevMe.resources[r] || 0);
            if (diff > 0) gains.push({ r, amount: diff });
          }
          if (gains.length > 0) {
            gainedAny = true;
            if (showPopupsRef.current) {
              setResourceToast({ id: Date.now(), gains });
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
              toastTimerRef.current = setTimeout(() => setResourceToast(null), 2400);
            }
          }
        }

        // 2. Play contextual sound effects
        const diceChanged =
          state.dice &&
          (!prev.dice || prev.dice[0] !== state.dice[0] || prev.dice[1] !== state.dice[1]);
        const builtSomething =
          Object.keys(state.edgeOwners).length > Object.keys(prev.edgeOwners).length ||
          Object.keys(state.vertexOwners).length > Object.keys(prev.vertexOwners).length ||
          state.players.some((p, i) => p.citiesBuilt > (prev.players[i]?.citiesBuilt || 0));
        const robberMoved = state.board.robberHexId !== prev.board.robberHexId;
        const devBoughtOrPlayed =
          state.devDeckCount < prev.devDeckCount ||
          (state.playedDevCardThisTurn && !prev.playedDevCardThisTurn);
        const becameMyTurn =
          state.currentPlayerId === myId &&
          (prev.currentPlayerId !== myId || prev.turnNumber !== state.turnNumber);

        if (state.phase === 'game_over' && prev.phase !== 'game_over') {
          sound.playVictory();
        } else if (diceChanged) {
          sound.playDiceRoll();
          if (showPopupsRef.current) {
            const roller = state.players.find((p) => p.id === state.currentPlayerId);
            setDiceRollAnim({
              id: Date.now(),
              d1: state.dice[0],
              d2: state.dice[1],
              rollerName: roller?.name || 'Người chơi',
            });
            if (diceTimerRef.current) clearTimeout(diceTimerRef.current);
            diceTimerRef.current = setTimeout(() => setDiceRollAnim(null), 1350);
          }
          if (gainedAny) setTimeout(() => sound.playGainResource(), 340);
        } else if (gainedAny) {
          sound.playGainResource();
        } else if (robberMoved || (state.phase === 'robber' && prev.phase !== 'robber')) {
          sound.playRobber();
        } else if (builtSomething) {
          sound.playBuild();
        } else if (devBoughtOrPlayed) {
          sound.playDevCard();
        } else if (state.activeTrade && !prev.activeTrade) {
          sound.playTrade();
        } else if (becameMyTurn) {
          sound.playTurnStart();
        }
      }

      prevStateRef.current = state;
      setGameState(state);
      setBuildMode(null);
    }

    function onActionError(msg) {
      sound.playError();
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(''), 3500);
    }

    function onKickedAfk(msg) {
      sound.playError();
      alert(msg || 'Bạn đã bị kick do AFK 3 lượt liên tiếp.');
      sessionStorage.removeItem('catan_roomCode');
      sessionStorage.removeItem('catan_playerId');
      window.location.reload();
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_update', onRoomUpdate);
    socket.on('game_state', onGameState);
    socket.on('action_error', onActionError);
    socket.on('kicked_afk', onKickedAfk);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room_update', onRoomUpdate);
      socket.off('game_state', onGameState);
      socket.off('action_error', onActionError);
      socket.off('kicked_afk', onKickedAfk);
    };
  }, []);

  useEffect(() => {
    const deadline = gameState?.turnDeadline;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [gameState?.turnDeadline]);

  function saveSession(code, id, name) {
    sessionStorage.setItem('catan_roomCode', code);
    sessionStorage.setItem('catan_playerId', id);
    if (name) sessionStorage.setItem('catan_name', name);
    setRoomCode(code);
    setPlayerId(id);
  }

  function handleCreateRoom(e) {
    e.preventDefault();
    const name = playerName.trim() || 'Chủ phòng';
    socket.emit('create_room', { playerName: name, mode: roomMode }, (res) => {
      if (res?.error) return setErrorMsg(res.error);
      saveSession(res.code, res.playerId, name);
    });
  }

  function handleJoinRoom(e) {
    e.preventDefault();
    const name = playerName.trim() || 'Người chơi';
    socket.emit('join_room', { code: joinCode.trim(), playerName: name }, (res) => {
      if (res?.error) return setErrorMsg(res.error);
      saveSession(res.code, res.playerId, name);
    });
  }

  function handleToggleMute() {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) sound.playClick();
  }

  function handleTogglePopups() {
    sound.playClick();
    const next = !showPopups;
    setShowPopups(next);
    localStorage.setItem('catan_popups', String(next));
    if (!next) {
      setDiceRollAnim(null);
      setResourceToast(null);
      setStealToast(null);
    }
  }

  function handleLeaveRoom() {
    sessionStorage.removeItem('catan_roomCode');
    sessionStorage.removeItem('catan_playerId');
    setRoom(null);
    setGameState(null);
    setRoomCode(null);
    setPlayerId(null);
    window.location.reload();
  }

  // Lobby / Home screen
  if (!gameState) {
    return (
      <div className="lobby-shell">
        <header className="brand-header">
          <div className="brand-logo">🏝️ CATAN ONLINE</div>
          <div className="top-right">
            <button className="btn-hud" onClick={() => setShowRulesModal(true)}>
              📖 Luật chơi
            </button>
            <span className={`conn-pill ${connected ? 'online' : 'offline'}`}>
              {connected ? '● Đã kết nối' : '○ Đang kết nối...'}
            </span>
          </div>
        </header>

        {showRulesModal && <RulesModal mode={room?.mode || roomMode} onClose={() => setShowRulesModal(false)} />}

        {errorMsg && <div className="toast-error">{errorMsg}</div>}

        {!room ? (
          <div className="home-card">
            <h1>Khai Hoang Đảo Catan</h1>
            <p className="subtitle">Chơi Online cùng bạn bè qua mã phòng hoặc đấu với Bot AI thông minh.</p>

            <div className="input-group">
              <label>Tên của bạn</label>
              <input
                type="text"
                placeholder="Nhập tên hiển thị..."
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={20}
              />
            </div>

            <div className="input-group">
              <label>Chế độ bàn chơi</label>
              <div className="mode-selector">
                <button
                  type="button"
                  className={`mode-btn ${roomMode === 'standard' ? 'active' : ''}`}
                  onClick={() => setRoomMode('standard')}
                >
                  <strong>🏝️ Bàn Chuẩn (2–4 người)</strong>
                  <small>19 ô • 10 ĐCT • Giữ tối đa 7 lá</small>
                </button>
                <button
                  type="button"
                  className={`mode-btn ${roomMode === 'seafarers' ? 'active' : ''}`}
                  onClick={() => setRoomMode('seafarers')}
                >
                  <strong>🌊 Biển Khơi (5–8 người)</strong>
                  <small>37 ô • Đảo Vàng • Thuyền • 12 ĐCT</small>
                </button>
              </div>
            </div>

            <div className="home-actions">
              <button className="btn-primary" onClick={handleCreateRoom}>
                + Tạo phòng mới
              </button>

              <div className="divider"><span>HOẶC</span></div>

              <form onSubmit={handleJoinRoom} className="join-form">
                <input
                  type="text"
                  placeholder="Nhập mã phòng (VD: AB12C)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={5}
                />
                <button type="submit" className="btn-secondary">Vào phòng</button>
              </form>
            </div>
          </div>
        ) : (
          <div className="home-card">
            <div className="room-code-banner">
              <div>
                <span className="label-small">MÃ PHÒNG CỦA BẠN</span>
                <div className="code-big">{room.code}</div>
              </div>
              <button
                className="btn-secondary"
                onClick={() => navigator.clipboard?.writeText(room.code)}
              >
                📋 Copy mã
              </button>
            </div>

            {room.hostId === playerId && (
              <div className="mode-selector compact" style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  className={`mode-btn ${room.mode === 'standard' ? 'active' : ''}`}
                  onClick={() => socket.emit('set_room_mode', { mode: 'standard' })}
                >
                  🏝️ Chuẩn (tối đa 4)
                </button>
                <button
                  type="button"
                  className={`mode-btn ${room.mode === 'seafarers' ? 'active' : ''}`}
                  onClick={() => socket.emit('set_room_mode', { mode: 'seafarers' })}
                >
                  🌊 Biển Khơi (tối đa 8)
                </button>
              </div>
            )}

            <h3>Người chơi trong phòng ({room.players.length}/{room.maxPlayers || 4})</h3>
            <div className="lobby-players">
              {room.players.map((p) => {
                const isSelf = p.id === playerId;
                const inVoice = isSelf ? micActive : Boolean(voicePeers[p.id]);
                const isPeerMuted = isSelf ? micMuted : voicePeers[p.id]?.muted;
                return (
                  <div key={p.id} className="lobby-player-row">
                    <div className="player-ident">
                      <span className="dot" style={{ background: p.color.hex }} />
                      <strong>{p.name}</strong>
                      {p.id === room.hostId && <span className="badge host">Chủ phòng</span>}
                      {p.isBot && <span className="badge bot">AI Bot</span>}
                      {inVoice && (
                        <span className={`voice-badge ${isPeerMuted ? 'muted' : 'live'}`}>
                          {isPeerMuted ? '🔇' : '🎙️'}
                        </span>
                      )}
                    </div>
                    {room.hostId === playerId && p.id !== playerId && (
                      <button
                        className="btn-ghost small"
                        onClick={() => socket.emit('remove_player', { targetId: p.id })}
                      >
                        Xoá
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="voice-bar-lobby">
              <button
                className={`btn-hud ${micActive && !micMuted ? 'voice-on' : micActive ? 'voice-muted' : ''}`}
                onClick={toggleMic}
              >
                {!micActive ? '🎙️ Bật Micro' : micMuted ? '🔇 Mic đang tắt' : '🎙️ Mic đang bật'}
              </button>
              <button
                className={`btn-hud ${!speakerMuted ? 'voice-on' : 'voice-muted'}`}
                onClick={toggleSpeaker}
              >
                {speakerMuted ? '🔇 Loa đang tắt' : '🔊 Loa đang bật'}
              </button>
            </div>

            <div className="lobby-footer">
              {room.hostId === playerId ? (
                <>
                  {room.players.length < (room.maxPlayers || 4) && (
                    <button className="btn-secondary" onClick={() => socket.emit('add_bot')}>
                      🤖 + Thêm Bot AI
                    </button>
                  )}
                  <button
                    className="btn-primary"
                    disabled={room.players.length < 2}
                    onClick={() => socket.emit('start_game')}
                  >
                    🚀 Bắt đầu ván đấu
                  </button>
                </>
              ) : (
                <p className="hint">Đang chờ chủ phòng bắt đầu ván đấu...</p>
              )}
              <button className="btn-ghost" onClick={handleLeaveRoom}>Rời phòng</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Game Screen
  const myPlayer = gameState.players.find((p) => p.id === playerId);
  const currentPlayer = gameState.players.find((p) => p.id === gameState.currentPlayerId);
  const isMyTurn = gameState.currentPlayerId === playerId;
  const isHost = (gameState.hostId || room?.hostId) === playerId;
  const myDiscardNeeded = gameState.pendingDiscards?.[playerId] || 0;
  const myGoldPickNeeded = gameState.pendingGoldPicks?.[playerId] || 0;

  function getPhaseMessage() {
    if (gameState.phase === 'game_over') return '🏆 Trận đấu đã kết thúc!';
    if (gameState.phase === 'discard') {
      return myDiscardNeeded > 0
        ? `⚠️ Bạn phải bỏ ${myDiscardNeeded} lá bài vì ra số 7!`
        : '⏳ Đang chờ người chơi khác bỏ bài...';
    }
    if (gameState.phase === 'gold_pick') {
      return myGoldPickNeeded > 0
        ? `🪙 Mỏ Vàng trúng số! Hãy chọn ${myGoldPickNeeded} tài nguyên tuỳ thích.`
        : '⏳ Đang chờ người chơi trên Đảo Vàng chọn tài nguyên...';
    }
    const name = isMyTurn ? 'Bạn' : currentPlayer?.name;
    switch (gameState.phase) {
      case 'setup_settlement':
        return isMyTurn ? '🏠 Lượt của bạn: Chọn 1 giao điểm sáng trên bản đồ để đặt Nhà khởi đầu.' : `⏳ ${name} đang đặt Nhà khởi đầu...`;
      case 'setup_road':
        return isMyTurn ? '🛣️ Lượt của bạn: Chọn 1 cạnh nối với nhà vừa đặt để xây Đường.' : `⏳ ${name} đang đặt Đường khởi đầu...`;
      case 'roll':
        return isMyTurn ? '🎲 Lượt của bạn: Hãy tung xúc xắc!' : `⏳ Đang chờ ${name} tung xúc xắc...`;
      case 'robber':
        return isMyTurn
          ? gameState.mode === 'seafarers'
            ? '🥷 Chọn ô đất (dời Tên Cướp) hoặc ô biển (dời Tàu Cướp Biển)!'
            : '🥷 Chọn 1 ô đất mới trên bản đồ để di chuyển Tên Cướp!'
          : `⏳ ${name} đang di chuyển Tên Cướp...`;
      case 'road_building':
        return isMyTurn ? `🛣️ Thẻ Mở Đường: Chọn vị trí xây ${gameState.freeRoadsRemaining} con đường miễn phí.` : `⏳ ${name} đang xây đường miễn phí...`;
      case 'action':
        if (buildMode === 'road') return '🛣️ Chọn cạnh vàng trên bản đồ để xây Đường (hoặc bấm lại nút để huỷ).';
        if (buildMode === 'ship') return '⛵ Chọn cạnh xanh trên bản đồ để đóng Thuyền ra khơi.';
        if (buildMode === 'settlement') return '🏠 Chọn giao điểm vàng trên bản đồ để xây Nhà.';
        if (buildMode === 'city') return '🏰 Chọn Nhà của bạn có viền vàng để nâng cấp Thành phố.';
        if (buildMode === 'watchtower') return '🗼 Chọn giao điểm tím nối với đường/thuyền của bạn để dựng Tháp Canh.';
        if (buildMode === 'sabotage') return '💣 Chọn Đường/Thuyền đầu mút viền đỏ của đối thủ để phá huỷ.';
        return isMyTurn ? '⚡ Lượt của bạn: Xây dựng, Giao dịch, Dùng thẻ hoặc Kết thúc lượt.' : `⏳ ${name} đang hành động...`;
      default:
        return '';
    }
  }

  function handleSelectRobberHex(hexId) {
    const hex = gameState.board.hexes.find((h) => h.id === hexId);
    if (!hex) return;
    const targetsSet = new Set();
    if (hex.terrain === 'sea') {
      for (const eId of hex.edges) {
        const owner = gameState.edgeOwners[eId];
        if (owner && owner.type === 'ship' && owner.playerId !== playerId) {
          const p = gameState.players.find((pl) => pl.id === owner.playerId);
          if (p && !p.kicked && p.resourceCount > 0) targetsSet.add(p.id);
        }
      }
    } else {
      for (const vId of hex.vertices) {
        const owner = gameState.vertexOwners[vId];
        if (owner && owner.playerId !== playerId) {
          const p = gameState.players.find((pl) => pl.id === owner.playerId);
          if (p && !p.kicked && p.resourceCount > 0) targetsSet.add(p.id);
        }
      }
    }
    const targets = [...targetsSet];
    if (targets.length === 0) {
      socket.emit('move_robber', { hexId, stealFromPlayerId: null });
    } else {
      setRobberHexChoice({ hexId, targets });
    }
  }

  const activeTrade = gameState.activeTrade;
  const tradeProposer = activeTrade ? gameState.players.find((p) => p.id === activeTrade.fromId) : null;
  const canRespondTrade =
    activeTrade &&
    activeTrade.fromId !== playerId &&
    !activeTrade.declinedBy.includes(playerId);
  const canAffordTrade =
    canRespondTrade &&
    RESOURCES.every((r) => (myPlayer?.resources?.[r] || 0) >= (activeTrade.request[r] || 0));

  const activeDevCardsCount = myPlayer?.devCards?.filter((c) => !c.used || c.type === 'vp').length || 0;

  return (
    <div className="tabletop-shell">
      {errorMsg && <div className="toast-error">{errorMsg}</div>}

      {/* Compact Top HUD */}
      <header className="hud-top">
        <div className="hud-top-row">
          <div className="top-left">
            <span className="brand-mini">🏝️ CATAN</span>
            <span className="room-pill">Phòng: <strong>{roomCode}</strong></span>
            <span className="turn-pill">Lượt #{gameState.turnNumber}</span>
            {secondsLeft !== null && (
              <span className={`timer-pill ${secondsLeft <= 15 ? 'urgent' : ''}`} title="Thời gian còn lại của lượt">
                ⏱️ {secondsLeft}s
              </span>
            )}
          </div>

          <div className="top-right">
            {gameState.dice && (
              <div className="dice-box" title="Kết quả xúc xắc">
                <span className="die">{gameState.dice[0]}</span>
                <span className="die">{gameState.dice[1]}</span>
                <span className="dice-sum">= {gameState.dice[0] + gameState.dice[1]}</span>
              </div>
            )}

            <button
              className={`btn-hud ${showDevDrawer ? 'active' : ''}`}
              onClick={() => {
                sound.playClick();
                setShowDevDrawer(!showDevDrawer);
                setShowLogDrawer(false);
              }}
              title="Thẻ Phát Triển của bạn"
            >
              📜 Thẻ PT ({activeDevCardsCount})
            </button>

            <button
              className={`btn-hud ${showLogDrawer ? 'active' : ''}`}
              onClick={() => {
                sound.playClick();
                setShowLogDrawer(!showLogDrawer);
                setShowDevDrawer(false);
              }}
              title="Nhật ký ván đấu"
            >
              💬 Nhật ký
            </button>

            <button
              className="btn-hud"
              onClick={() => {
                sound.playClick();
                setShowRulesModal(true);
              }}
              title="Xem luật chơi"
            >
              📖 Luật
            </button>

            <button
              className={`btn-hud ${micActive && !micMuted ? 'voice-on' : micActive ? 'voice-muted' : ''}`}
              onClick={toggleMic}
              title={!micActive ? 'Bật Micro nói chuyện' : micMuted ? 'Bật lại Micro' : 'Tắt Micro'}
            >
              {!micActive ? '🎙️ Mic' : micMuted ? '🎙️ Tắt' : '🎙️ Bật'}
            </button>

            <button
              className={`btn-hud ${!speakerMuted ? 'voice-on' : 'voice-muted'}`}
              onClick={toggleSpeaker}
              title={speakerMuted ? 'Bật Loa nghe mọi người' : 'Tắt Loa'}
            >
              {speakerMuted ? '🔇 Loa' : '🔊 Loa'}
            </button>

            <button className="btn-hud" onClick={handleToggleMute} title={muted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}>
              {muted ? '🔕' : '🎵'}
            </button>

            <button
              className={`btn-hud ${showPopups ? 'active' : ''}`}
              onClick={handleTogglePopups}
              title={showPopups ? 'Đang bật thông báo nổi (Bấm để tắt)' : 'Đang tắt thông báo nổi (Bấm để bật)'}
            >
              {showPopups ? '✨ Popup' : '🚫 Popup'}
            </button>

            <button className="btn-hud danger" onClick={() => { stopVoice(); handleLeaveRoom(); }} title="Thoát phòng">
              Thoát
            </button>
          </div>
        </div>

        {/* Phase Instruction Pill */}
        <div className={`phase-pill ${isMyTurn ? 'my-turn' : ''}`}>
          {getPhaseMessage()}
        </div>
      </header>

      {/* Dice Roll Animation Overlay */}
      <DiceOverlay diceRoll={diceRollAnim} />

      {/* Steal Event Notification (Thief & Victim) */}
      {stealToast && (
        <div key={stealToast.id} className={`steal-toast ${stealToast.role}`}>
          <div className="steal-toast-title">
            {stealToast.role === 'thief'
              ? `🥷 Bạn đã cướp được từ ${stealToast.otherName}!`
              : `🏴‍☠️ Bạn đã bị ${stealToast.otherName} cướp mất!`}
          </div>
          <div className="steal-toast-item">
            <span className="resource-gain-pill" style={{ borderColor: RESOURCE_META[stealToast.resource].color }}>
              <strong>{stealToast.role === 'thief' ? '+1' : '-1'}</strong>{' '}
              {RESOURCE_META[stealToast.resource].emoji} {RESOURCE_META[stealToast.resource].label}
            </span>
          </div>
        </div>
      )}

      {/* Resource Gain Floating Notification */}
      {resourceToast && (
        <div key={resourceToast.id} className="resource-gain-toast">
          <div className="resource-gain-title">✨ Bạn vừa nhận được tài nguyên!</div>
          <div className="resource-gain-items">
            {resourceToast.gains.map(({ r, amount }) => (
              <span key={r} className="resource-gain-pill" style={{ borderColor: RESOURCE_META[r].color }}>
                <strong>+{amount}</strong> {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Incoming Trade Banner */}
      {activeTrade && (
        <div className="trade-banner">
          <div className="trade-banner-info">
            <span>🤝 <strong>{tradeProposer?.name}</strong> muốn đổi:</span>
            <span className="trade-pill">
              Đưa: {RESOURCES.filter((r) => activeTrade.offer[r] > 0).map((r) => `${activeTrade.offer[r]}${RESOURCE_META[r].emoji}`).join(' ')}
            </span>
            <span>➔</span>
            <span className="trade-pill">
              Nhận: {RESOURCES.filter((r) => activeTrade.request[r] > 0).map((r) => `${activeTrade.request[r]}${RESOURCE_META[r].emoji}`).join(' ')}
            </span>
          </div>
          <div className="trade-banner-actions">
            {activeTrade.fromId === playerId ? (
              <button className="btn-ghost small" onClick={() => socket.emit('cancel_trade')}>Huỷ đề xuất</button>
            ) : canRespondTrade ? (
              <>
                <button
                  className="btn-primary small"
                  disabled={!canAffordTrade}
                  onClick={() => socket.emit('respond_trade', { accept: true })}
                >
                  Chấp nhận
                </button>
                <button
                  className="btn-ghost small"
                  onClick={() => socket.emit('respond_trade', { accept: false })}
                >
                  Từ chối
                </button>
              </>
            ) : (
              <span className="hint">Bạn đã từ chối</span>
            )}
          </div>
        </div>
      )}

      {/* Main Stage: Left Players Rail + Centered Board */}
      <main className="tabletop-stage">
        <aside className="players-rail">
          {gameState.players.map((p) => {
            const isTurn = p.id === gameState.currentPlayerId;
            const isSelf = p.id === playerId;
            const inVoice = isSelf ? micActive : Boolean(voicePeers[p.id]);
            const isPeerMuted = isSelf ? micMuted : voicePeers[p.id]?.muted;
            return (
              <div key={p.id} className={`player-pill-card ${isTurn ? 'active-turn' : ''} ${p.kicked ? 'kicked' : ''}`}>
                <div className="player-pill-head">
                  <span className="dot" style={{ background: p.color.hex }} />
                  <strong className="player-pill-name">{p.name}{isSelf ? ' (Bạn)' : ''}</strong>
                  {p.isBot && <span className="badge bot">Bot</span>}
                  {p.kicked && <span className="badge afk">AFK</span>}
                  {inVoice && (
                    <span className={`voice-badge ${isPeerMuted ? 'muted' : 'live'}`} title={isPeerMuted ? 'Mic tắt' : 'Đang bật mic'}>
                      {isPeerMuted ? '🔇' : '🎙️'}
                    </span>
                  )}
                  <span className="vp-badge">
                    {isSelf && p.totalVP !== p.publicVP ? `${p.publicVP}(+${p.totalVP - p.publicVP})` : p.publicVP}/{gameState.winVP || 10}⭐
                  </span>
                </div>
                <div className="player-pill-stats">
                  <span title="Bài tài nguyên">🃏{p.resourceCount}</span>
                  <span title="Thẻ phát triển">📜{p.devCardCount}</span>
                  <span title="Đường/Hải trình dài nhất">🛣️{p.longestRoadLength}</span>
                  <span title="Hiệp sĩ đã dùng">⚔️{p.knightsPlayed}</span>
                  {p.goldBonusVP > 0 && <span className="award-badge" title="Đảo Vàng (+1 ĐCT)">🪙Vàng</span>}
                  {gameState.longestRoadOwnerId === p.id && <span className="award-badge">🏆Đường</span>}
                  {gameState.largestArmyOwnerId === p.id && <span className="award-badge">🛡️Quân</span>}
                </div>
              </div>
            );
          })}
        </aside>

        <div className="board-stage-center">
          <HexBoard
            state={gameState}
            playerId={playerId}
            buildMode={buildMode}
            onPlaceSetupSettlement={(vertexId) => socket.emit('place_setup_settlement', { vertexId })}
            onPlaceSetupRoad={(edgeId) => socket.emit('place_setup_road', { edgeId })}
            onBuildRoad={(edgeId) => socket.emit('build_road', { edgeId })}
            onBuildShip={(edgeId) => socket.emit('build_ship', { edgeId })}
            onBuildSettlement={(vertexId) => socket.emit('build_settlement', { vertexId })}
            onBuildCity={(vertexId) => socket.emit('build_city', { vertexId })}
            onBuildWatchtower={(vertexId) => socket.emit('build_watchtower', { vertexId })}
            onSabotageEdge={(edgeId) => socket.emit('sabotage_edge', { edgeId })}
            onSelectRobberHex={handleSelectRobberHex}
          />
        </div>
      </main>

      {/* Bottom Tabletop Dock (Thumb-friendly for Mobile & Desktop) */}
      {myPlayer && (
        <footer className="bottom-dock">
          {/* Hand of 5 Resource Cards */}
          <div className="dock-hand">
            {RESOURCES.map((r) => (
              <div key={r} className="dock-res-card" style={{ borderTopColor: RESOURCE_META[r].color }}>
                <span className="dock-res-emoji">{RESOURCE_META[r].emoji}</span>
                <span className="dock-res-count">{myPlayer.resources?.[r] ?? 0}</span>
                <span className="dock-res-name">{RESOURCE_META[r].label}</span>
              </div>
            ))}
          </div>

          {/* Action & Turn Buttons */}
          <div className="dock-actions">
            <button
              className={`dock-btn ${buildMode === 'road' ? 'selected' : ''}`}
              disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.road) || gameState.validPlacements.road.length === 0}
              onClick={() => {
                sound.playClick();
                setBuildMode(buildMode === 'road' ? null : 'road');
              }}
              title="Xây Đường: 1 Gỗ + 1 Gạch"
            >
              <span className="dock-btn-icon">🛣️</span>
              <span className="dock-btn-label">Đường</span>
              <small>🌲🧱</small>
            </button>

            {gameState.mode === 'seafarers' && (
              <button
                className={`dock-btn ${buildMode === 'ship' ? 'selected' : ''}`}
                disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.ship) || (gameState.validPlacements.ship?.length || 0) === 0}
                onClick={() => {
                  sound.playClick();
                  setBuildMode(buildMode === 'ship' ? null : 'ship');
                }}
                title="Đóng Thuyền (cần Nhà sát biển): 1 Gỗ + 1 Cừu"
              >
                <span className="dock-btn-icon">⛵</span>
                <span className="dock-btn-label">Thuyền</span>
                <small>🌲🐑</small>
              </button>
            )}

            <button
              className={`dock-btn ${buildMode === 'settlement' ? 'selected' : ''}`}
              disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.settlement) || gameState.validPlacements.settlement.length === 0}
              onClick={() => {
                sound.playClick();
                setBuildMode(buildMode === 'settlement' ? null : 'settlement');
              }}
              title="Xây Nhà: 1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa"
            >
              <span className="dock-btn-icon">🏠</span>
              <span className="dock-btn-label">Nhà</span>
              <small>🌲🧱🐑🌾</small>
            </button>

            <button
              className={`dock-btn ${buildMode === 'city' ? 'selected' : ''}`}
              disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.city) || gameState.validPlacements.city.length === 0}
              onClick={() => {
                sound.playClick();
                setBuildMode(buildMode === 'city' ? null : 'city');
              }}
              title="Nâng Thành phố: 2 Lúa + 3 Đá"
            >
              <span className="dock-btn-icon">🏰</span>
              <span className="dock-btn-label">Thành phố</span>
              <small>🌾2 ⛰️3</small>
            </button>

            {gameState.mode === 'seafarers' && (
              <>
                <button
                  className={`dock-btn ${buildMode === 'watchtower' ? 'selected' : ''}`}
                  disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.watchtower) || (gameState.validPlacements.watchtower?.length || 0) === 0}
                  onClick={() => {
                    sound.playClick();
                    setBuildMode(buildMode === 'watchtower' ? null : 'watchtower');
                  }}
                  title="Tháp Canh (cắt đường & giảm sản lượng Thành phố đối thủ cạnh bên): 2 Đá + 1 Gỗ"
                >
                  <span className="dock-btn-icon">🗼</span>
                  <span className="dock-btn-label">Tháp Canh</span>
                  <small>⛰️2 🌲1</small>
                </button>

                <button
                  className={`dock-btn ${buildMode === 'sabotage' ? 'selected' : ''}`}
                  disabled={!isMyTurn || gameState.phase !== 'action' || !canAfford(myPlayer.resources, BUILD_COSTS.sabotage) || (gameState.validPlacements.sabotage?.length || 0) === 0}
                  onClick={() => {
                    sound.playClick();
                    setBuildMode(buildMode === 'sabotage' ? null : 'sabotage');
                  }}
                  title="Phá Đường / Đốt Thuyền đầu mút của đối thủ: 2 Đá + 1 Gạch"
                >
                  <span className="dock-btn-icon">💣</span>
                  <span className="dock-btn-label">Phá Đường</span>
                  <small>⛰️2 🧱1</small>
                </button>
              </>
            )}

            <button
              className="dock-btn"
              disabled={!isMyTurn || gameState.phase !== 'action' || gameState.devDeckCount === 0 || !canAfford(myPlayer.resources, BUILD_COSTS.devCard)}
              onClick={() => socket.emit('buy_dev_card')}
              title="Mua Thẻ Phát Triển: 1 Cừu + 1 Lúa + 1 Đá"
            >
              <span className="dock-btn-icon">🃏</span>
              <span className="dock-btn-label">Mua Thẻ ({gameState.devDeckCount})</span>
              <small>🐑🌾⛰️</small>
            </button>

            <button
              className="dock-btn trade"
              disabled={!isMyTurn || gameState.phase !== 'action'}
              onClick={() => {
                sound.playClick();
                setShowTradeModal(true);
              }}
            >
              <span className="dock-btn-icon">🤝</span>
              <span className="dock-btn-label">Giao dịch</span>
              <small>4:1 / Bàn</small>
            </button>

            {isMyTurn && gameState.phase === 'roll' && (
              <button className="dock-btn primary-turn" onClick={() => socket.emit('roll_dice')}>
                <span className="dock-btn-icon">🎲</span>
                <span className="dock-btn-label">Tung Xúc Xắc</span>
              </button>
            )}

            {isMyTurn && gameState.phase === 'action' && (
              <button className="dock-btn end-turn" onClick={() => socket.emit('end_turn')}>
                <span className="dock-btn-icon">⏭️</span>
                <span className="dock-btn-label">Hết Lượt</span>
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Drawer: Development Cards */}
      {showDevDrawer && myPlayer && (
        <div className="drawer-backdrop" onClick={() => setShowDevDrawer(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📜 Thẻ Phát Triển của bạn</h3>
              <button className="btn-ghost" onClick={() => setShowDevDrawer(false)}>✕</button>
            </div>
            {myPlayer.devCards?.length > 0 ? (
              <div className="dev-list">
                {myPlayer.devCards.map((card, i) => {
                  const meta = DEV_CARD_META[card.type];
                  const canPlay =
                    isMyTurn &&
                    (gameState.phase === 'action' || gameState.phase === 'roll') &&
                    !gameState.playedDevCardThisTurn &&
                    !card.used &&
                    card.type !== 'vp' &&
                    card.boughtTurn < gameState.turnNumber;

                  return (
                    <div key={i} className={`dev-card-row ${card.used && card.type !== 'vp' ? 'used' : ''}`}>
                      <div>
                        <strong>{meta.emoji} {meta.label}</strong>
                        <p>{meta.desc}</p>
                      </div>
                      {card.type !== 'vp' && !card.used && (
                        <button
                          className="btn-secondary small"
                          disabled={!canPlay}
                          onClick={() => {
                            setShowDevDrawer(false);
                            if (card.type === 'yearOfPlenty' || card.type === 'monopoly') {
                              setDevModalMode(card.type);
                            } else {
                              socket.emit('play_dev_card', { cardType: card.type });
                            }
                          }}
                        >
                          Dùng
                        </button>
                      )}
                      {card.type === 'vp' && <span className="badge host">+1 ĐCT</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="hint center">Bạn chưa có Thẻ Phát Triển nào. Dùng nút 🃏 Mua Thẻ ở thanh dưới để mua!</p>
            )}
          </div>
        </div>
      )}

      {/* Drawer: Game Log (Public & Private Tabs) */}
      {showLogDrawer && (
        <div className="drawer-backdrop" onClick={() => setShowLogDrawer(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>💬 Nhật ký ván đấu</h3>
              <button className="btn-ghost" onClick={() => setShowLogDrawer(false)}>✕</button>
            </div>
            <div className="tabs" style={{ marginBottom: 10 }}>
              <button
                className={logTab === 'public' ? 'active' : ''}
                onClick={() => setLogTab('public')}
              >
                🌍 Chung ({gameState.logs?.length || 0})
              </button>
              <button
                className={logTab === 'private' ? 'active' : ''}
                onClick={() => setLogTab('private')}
              >
                👤 Cá nhân ({gameState.privateLogs?.length || 0})
              </button>
            </div>
            <div className="log-list drawer-log-list">
              {(logTab === 'public' ? gameState.logs : gameState.privateLogs || []).length === 0 ? (
                <p className="hint center">Chưa có ghi chép nào.</p>
              ) : (
                (logTab === 'public' ? gameState.logs : gameState.privateLogs || []).map((log) => (
                  <div key={log.id} className={`log-item ${log.type}`}>
                    <span className="log-time">[{log.time}]</span> {log.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {myDiscardNeeded > 0 && gameState.phase === 'discard' && (
        <DiscardModal
          needed={myDiscardNeeded}
          myResources={myPlayer.resources}
          onSubmit={(cards) => socket.emit('discard_cards', { cards })}
        />
      )}

      {myGoldPickNeeded > 0 && gameState.phase === 'gold_pick' && (
        <GoldPickModal
          count={myGoldPickNeeded}
          title="🪙 Mỏ Vàng Trúng Số!"
          subtitle={`Bạn được chọn ${myGoldPickNeeded} tài nguyên tuỳ thích từ Mỏ Vàng:`}
          onSubmit={(resources) => socket.emit('pick_gold_roll', { resources })}
        />
      )}

      {robberHexChoice && (
        <RobberStealModal
          targets={robberHexChoice.targets}
          players={gameState.players}
          onSelect={(targetId) => {
            socket.emit('move_robber', { hexId: robberHexChoice.hexId, stealFromPlayerId: targetId });
            setRobberHexChoice(null);
          }}
          onCancel={() => setRobberHexChoice(null)}
        />
      )}

      {devModalMode && (
        <DevCardResourceModal
          mode={devModalMode}
          onConfirm={(payload) => {
            socket.emit('play_dev_card', { cardType: devModalMode, payload });
            setDevModalMode(null);
          }}
          onCancel={() => setDevModalMode(null)}
        />
      )}

      {showTradeModal && myPlayer && (
        <TradeModal
          myPlayer={myPlayer}
          onBankTrade={(giveResource, receiveResource) => socket.emit('bank_trade', { giveResource, receiveResource })}
          onProposeTrade={(offer, request) => socket.emit('propose_trade', { offer, request })}
          onClose={() => setShowTradeModal(false)}
        />
      )}

      {showRulesModal && <RulesModal mode={gameState.mode || 'standard'} onClose={() => setShowRulesModal(false)} />}

      {gameState.phase === 'game_over' && (
        <GameOverModal
          state={gameState}
          isHost={isHost}
          onRestart={() => socket.emit('restart_game')}
          onReturnLobby={() => socket.emit('return_to_lobby')}
          onLeave={() => {
            stopVoice();
            handleLeaveRoom();
          }}
        />
      )}
    </div>
  );
}
