import express from 'express';
import http from 'http';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { PLAYER_COLORS } from './constants.js';
import {
  autoActTimeout,
  bankTrade,
  buildCity,
  buildRoad,
  buildSettlement,
  buildShip,
  buildWatchtower,
  buyDevCard,
  cancelTrade,
  createGameState,
  discardCards,
  endTurn,
  getCurrentPlayer,
  kickPlayerForAfk,
  moveRobber,
  pickGoldRoll,
  placeSetupRoad,
  placeSetupSettlement,
  playDevCard,
  proposeTrade,
  respondTrade,
  rollDice,
  sabotageEdge,
  sanitizeStateForPlayer,
} from './gameLogic.js';
import { stepBots } from './bot.js';

const PORT = process.env.PORT || 3001;
const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.json({ ok: true, activeRooms: rooms.size }));

// Serve built React client in production (single-service deploy)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const rooms = new Map();

const EMPTY_ROOM_TTL_MS = 5 * 60 * 1000;     // 5 minutes after all humans disconnect
const STALE_ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity
const TURN_TIMEOUT_MS = 60 * 1000;            // 60 seconds per turn

function destroyRoom(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  if (room.botTimer) clearTimeout(room.botTimer);
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  if (room.turnTimer) clearTimeout(room.turnTimer);
  rooms.delete(roomCode);
}

function touchRoom(room) {
  room.lastActivity = Date.now();
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
}

function scheduleCleanupIfEmpty(room) {
  const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected && !p.kicked);
  if (anyHumanConnected) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    return;
  }
  if (!room.cleanupTimer) {
    room.cleanupTimer = setTimeout(() => {
      destroyRoom(room.code);
    }, EMPTY_ROOM_TTL_MS);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - (room.lastActivity || 0) > STALE_ROOM_TTL_MS) {
      destroyRoom(code);
    }
  }
}, 10 * 60 * 1000).unref();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateRoomCode() : code;
}

function getNextColor(room) {
  const used = new Set(room.players.map((p) => p.color.id));
  return PLAYER_COLORS.find((c) => !used.has(c.id)) || PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];
}

function broadcastRoom(room) {
  if (!room.state) {
    io.to(room.code).emit('room_update', {
      code: room.code,
      hostId: room.hostId,
      mode: room.mode,
      maxPlayers: room.maxPlayers,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        connected: p.connected,
      })),
    });
    return;
  }

  for (const p of room.players) {
    if (!p.isBot && p.socketId) {
      io.to(p.socketId).emit('game_state', {
        ...sanitizeStateForPlayer(room.state, p.id, room.turnDeadline, room.afkCounts),
        hostId: room.hostId,
      });
    }
  }
}

function scheduleTurnTimer(room) {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  room.turnDeadline = null;

  const state = room.state;
  if (!state || state.phase === 'game_over') return;

  // Identify human players who currently need to act
  let waitingHumanIds = [];
  if (state.phase === 'discard') {
    waitingHumanIds = Object.keys(state.pendingDiscards).filter((id) => {
      const p = state.players.find((pl) => pl.id === id);
      return p && !p.isBot && !p.kicked;
    });
  } else if (state.phase === 'gold_pick') {
    waitingHumanIds = Object.keys(state.pendingGoldPicks).filter((id) => {
      const p = state.players.find((pl) => pl.id === id);
      return p && !p.isBot && !p.kicked;
    });
  } else {
    const current = getCurrentPlayer(state);
    if (current && !current.isBot && !current.kicked) {
      waitingHumanIds = [current.id];
    }
  }

  if (waitingHumanIds.length === 0) return;

  room.turnDeadline = Date.now() + TURN_TIMEOUT_MS;
  room.turnTimer = setTimeout(() => {
    room.turnTimer = null;
    room.turnDeadline = null;
    if (!room.state || room.state.phase === 'game_over') return;

    for (const pId of waitingHumanIds) {
      room.afkCounts[pId] = (room.afkCounts[pId] || 0) + 1;
      if (room.afkCounts[pId] >= 3) {
        kickPlayerForAfk(room.state, pId);
        const rp = room.players.find((pl) => pl.id === pId);
        if (rp) {
          rp.kicked = true;
          if (rp.socketId) {
            io.to(rp.socketId).emit('kicked_afk', 'Bạn đã bị kick khỏi phòng do AFK 3 lượt liên tiếp.');
          }
        }
      } else {
        autoActTimeout(room.state, pId);
      }
    }

    scheduleTurnTimer(room);
    broadcastRoom(room);
    scheduleBotStep(room);
  }, TURN_TIMEOUT_MS);
}

function scheduleBotStep(room) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (!room.state || room.state.phase === 'game_over') return;

  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    const acted = stepBots(room.state);
    if (acted) {
      scheduleTurnTimer(room);
      broadcastRoom(room);
      scheduleBotStep(room);
    }
  }, 550);
}

function handleAction(socket, roomCode, playerId, fn) {
  const room = rooms.get(roomCode);
  if (!room || !room.state) return socket.emit('action_error', 'Phòng không tồn tại hoặc chưa bắt đầu.');
  const player = room.players.find((p) => p.id === playerId);
  if (player?.kicked) return socket.emit('action_error', 'Bạn đã bị kick do AFK.');

  touchRoom(room);
  const res = fn(room.state);
  if (res?.error) {
    return socket.emit('action_error', res.error);
  }
  room.afkCounts[playerId] = 0; // Reset AFK streak on manual action
  scheduleTurnTimer(room);
  broadcastRoom(room);
  scheduleBotStep(room);
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ playerName, mode }, cb) => {
    const name = (playerName || 'Người chơi 1').trim().slice(0, 20);
    const roomMode = mode === 'seafarers' ? 'seafarers' : 'standard';
    const maxPlayers = roomMode === 'seafarers' ? 8 : 4;
    const code = generateRoomCode();
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const room = {
      code,
      hostId: playerId,
      mode: roomMode,
      maxPlayers,
      players: [
        {
          id: playerId,
          name,
          color: PLAYER_COLORS[0],
          isBot: false,
          kicked: false,
          socketId: socket.id,
          connected: true,
        },
      ],
      state: null,
      afkCounts: {},
      botTimer: null,
      turnTimer: null,
      turnDeadline: null,
      cleanupTimer: null,
      lastActivity: Date.now(),
    };
    rooms.set(code, room);
    socket.join(code);
    socket.data = { roomCode: code, playerId };
    broadcastRoom(room);
    cb?.({ ok: true, code, playerId });
  });

  socket.on('join_room', ({ code, playerName }, cb) => {
    const roomCode = (code || '').trim().toUpperCase();
    const room = rooms.get(roomCode);
    if (!room) return cb?.({ error: 'Không tìm thấy phòng với mã này.' });
    if (room.state) return cb?.({ error: 'Ván đấu đã bắt đầu.' });
    if (room.players.length >= room.maxPlayers) {
      return cb?.({ error: `Phòng đã đủ ${room.maxPlayers} người chơi.` });
    }

    const name = (playerName || `Người chơi ${room.players.length + 1}`).trim().slice(0, 20);
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    room.players.push({
      id: playerId,
      name,
      color: getNextColor(room),
      isBot: false,
      kicked: false,
      socketId: socket.id,
      connected: true,
    });
    touchRoom(room);
    socket.join(roomCode);
    socket.data = { roomCode, playerId };
    broadcastRoom(room);
    cb?.({ ok: true, code: roomCode, playerId });
  });

  socket.on('rejoin_room', ({ code, playerId }, cb) => {
    const room = rooms.get((code || '').toUpperCase());
    if (!room) return cb?.({ error: 'Phòng không tồn tại.' });
    const player = room.players.find((p) => p.id === playerId && !p.isBot);
    if (!player) return cb?.({ error: 'Không tìm thấy thông tin người chơi.' });
    if (player.kicked) return cb?.({ error: 'Bạn đã bị kick do AFK 3 lượt.' });

    player.socketId = socket.id;
    player.connected = true;
    touchRoom(room);
    socket.join(room.code);
    socket.data = { roomCode: room.code, playerId };
    broadcastRoom(room);
    cb?.({ ok: true, code: room.code, playerId });
  });

  socket.on('set_room_mode', ({ mode }) => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.state || room.hostId !== playerId) return;
    const nextMode = mode === 'seafarers' ? 'seafarers' : 'standard';
    const nextMax = nextMode === 'seafarers' ? 8 : 4;
    if (room.players.length > nextMax) {
      return socket.emit('action_error', `Phòng đang có ${room.players.length} người, hãy xoá bớt trước khi đổi về bàn 4 người.`);
    }
    room.mode = nextMode;
    room.maxPlayers = nextMax;
    broadcastRoom(room);
  });

  socket.on('add_bot', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.state || room.hostId !== playerId || room.players.length >= room.maxPlayers) return;

    const botIndex = room.players.filter((p) => p.isBot).length + 1;
    room.players.push({
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      name: `Bot ${botIndex}`,
      color: getNextColor(room),
      isBot: true,
      kicked: false,
      socketId: null,
      connected: true,
    });
    broadcastRoom(room);
  });

  socket.on('remove_player', ({ targetId }) => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.state || room.hostId !== playerId || targetId === playerId) return;
    room.players = room.players.filter((p) => p.id !== targetId);
    broadcastRoom(room);
  });

  socket.on('start_game', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.state || room.hostId !== playerId) return;
    if (room.players.length < 2) {
      return socket.emit('action_error', 'Cần ít nhất 2 người chơi (hoặc thêm Bot) để bắt đầu.');
    }
    room.afkCounts = {};
    room.state = createGameState(room.players, room.mode);
    scheduleTurnTimer(room);
    broadcastRoom(room);
    scheduleBotStep(room);
  });

  socket.on('restart_game', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.hostId !== playerId) return;
    room.players.forEach((p) => { p.kicked = false; });
    room.afkCounts = {};
    room.state = createGameState(room.players, room.mode);
    scheduleTurnTimer(room);
    broadcastRoom(room);
    scheduleBotStep(room);
  });

  socket.on('return_to_lobby', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room || room.hostId !== playerId) return;
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    room.turnDeadline = null;
    room.state = null;
    room.afkCounts = {};
    room.players.forEach((p) => { p.kicked = false; });
    broadcastRoom(room);
  });

  // Game actions
  socket.on('place_setup_settlement', ({ vertexId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => placeSetupSettlement(s, playerId, vertexId));
  });

  socket.on('place_setup_road', ({ edgeId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => placeSetupRoad(s, playerId, edgeId));
  });

  socket.on('roll_dice', () => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => rollDice(s, playerId));
  });

  socket.on('discard_cards', ({ cards }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => discardCards(s, playerId, cards));
  });

  socket.on('pick_gold_roll', ({ resources }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => pickGoldRoll(s, playerId, resources));
  });

  socket.on('move_robber', ({ hexId, stealFromPlayerId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => moveRobber(s, playerId, hexId, stealFromPlayerId));
  });

  socket.on('build_road', ({ edgeId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buildRoad(s, playerId, edgeId));
  });

  socket.on('build_ship', ({ edgeId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buildShip(s, playerId, edgeId));
  });

  socket.on('build_settlement', ({ vertexId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buildSettlement(s, playerId, vertexId));
  });

  socket.on('build_city', ({ vertexId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buildCity(s, playerId, vertexId));
  });

  socket.on('build_watchtower', ({ vertexId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buildWatchtower(s, playerId, vertexId));
  });

  socket.on('sabotage_edge', ({ edgeId }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => sabotageEdge(s, playerId, edgeId));
  });

  socket.on('buy_dev_card', () => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => buyDevCard(s, playerId));
  });

  socket.on('play_dev_card', ({ cardType, payload }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => playDevCard(s, playerId, cardType, payload));
  });

  socket.on('bank_trade', ({ giveResource, receiveResource }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => bankTrade(s, playerId, giveResource, receiveResource));
  });

  socket.on('propose_trade', ({ offer, request }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => proposeTrade(s, playerId, offer, request));
  });

  socket.on('respond_trade', ({ accept }) => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => respondTrade(s, playerId, accept));
  });

  socket.on('cancel_trade', () => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => cancelTrade(s, playerId));
  });

  socket.on('end_turn', () => {
    const { roomCode, playerId } = socket.data || {};
    handleAction(socket, roomCode, playerId, (s) => endTurn(s, playerId));
  });

  // WebRTC Voice Chat Signaling
  socket.on('voice_join', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return;

    player.voiceJoined = true;
    player.voiceMuted = false;

    const existingPeers = room.players
      .filter((p) => p.id !== playerId && !p.isBot && p.connected && p.voiceJoined)
      .map((p) => ({ playerId: p.id, muted: Boolean(p.voiceMuted) }));

    socket.emit('voice_peers', existingPeers);
    socket.to(roomCode).emit('voice_peer_joined', { playerId, muted: false });
  });

  socket.on('voice_leave', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === playerId);
    if (player) {
      player.voiceJoined = false;
      player.voiceMuted = false;
    }
    socket.to(roomCode).emit('voice_peer_left', { playerId });
  });

  socket.on('voice_mute_state', ({ muted }) => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === playerId);
    if (player) player.voiceMuted = Boolean(muted);
    socket.to(roomCode).emit('voice_peer_mute', { playerId, muted: Boolean(muted) });
  });

  socket.on('voice_signal', ({ toId, signal }) => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room) return;
    const target = room.players.find((p) => p.id === toId && !p.isBot && p.socketId);
    if (target) {
      io.to(target.socketId).emit('voice_signal', { fromId: playerId, signal });
    }
  });

  socket.on('disconnect', () => {
    const { roomCode, playerId } = socket.data || {};
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === playerId);
    if (player) {
      player.connected = false;
      if (player.voiceJoined) {
        player.voiceJoined = false;
        socket.to(roomCode).emit('voice_peer_left', { playerId });
      }
      broadcastRoom(room);
      scheduleCleanupIfEmpty(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Catan Online Server running on http://localhost:${PORT}`);
});
