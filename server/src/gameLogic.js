import { generateBoard, shuffle } from './board.js';
import {
  BUILD_COSTS,
  DEV_CARD_POOL,
  DEV_CARD_POOL_EXPANDED,
  RESOURCES,
} from './constants.js';

function emptyResources() {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

function totalCards(res) {
  return RESOURCES.reduce((sum, r) => sum + (res[r] || 0), 0);
}

function hasResources(player, cost) {
  return Object.entries(cost).every(([r, amt]) => (player.resources[r] || 0) >= amt);
}

function spendResources(player, cost) {
  for (const [r, amt] of Object.entries(cost)) {
    player.resources[r] -= amt;
  }
}

const RES_VN = {
  wood: 'Gỗ 🌲',
  brick: 'Gạch 🧱',
  sheep: 'Cừu 🐑',
  wheat: 'Lúa 🌾',
  ore: 'Đá ⛰️',
};

const DEV_VN = {
  knight: 'Hiệp Sĩ ⚔️',
  vp: 'Điểm Chiến Thắng 🏆',
  roadBuilding: 'Mở Đường 🛣️',
  yearOfPlenty: 'Mùa Bội Thu 🌾',
  monopoly: 'Độc Quyền 💰',
};

function formatResCounts(counts) {
  return Object.entries(counts)
    .filter(([, amt]) => amt > 0)
    .map(([r, amt]) => `+${amt} ${RES_VN[r] || r}`)
    .join(', ');
}

function addLog(state, text, type = 'info') {
  state.logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    type,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  });
  if (state.logs.length > 70) state.logs.length = 70;
}

function addPrivateLog(state, playerId, text, type = 'info') {
  if (!state.privateLogs) state.privateLogs = {};
  if (!state.privateLogs[playerId]) state.privateLogs[playerId] = [];
  state.privateLogs[playerId].unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    type,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  });
  if (state.privateLogs[playerId].length > 60) state.privateLogs[playerId].length = 60;
}

function getHexById(state, hexId) {
  return state.board.hexes.find((h) => h.id === hexId);
}

function isGoldVertex(state, vId) {
  const v = state.board.vertices[vId];
  return Boolean(v && v.adjHexes.some((hId) => getHexById(state, hId)?.terrain === 'gold'));
}

function isSeaVertex(state, vId) {
  const v = state.board.vertices[vId];
  return Boolean(v && v.adjHexes.some((hId) => getHexById(state, hId)?.terrain === 'sea'));
}

function hasLandHexAtVertex(state, vId) {
  const v = state.board.vertices[vId];
  return Boolean(v && v.adjHexes.some((hId) => getHexById(state, hId)?.terrain !== 'sea'));
}

function isLandEdge(state, edgeId) {
  const edge = state.board.edges[edgeId];
  return Boolean(edge && edge.adjHexes.some((hId) => getHexById(state, hId)?.terrain !== 'sea'));
}

function isSeaOrCoastalEdge(state, edgeId) {
  const edge = state.board.edges[edgeId];
  return Boolean(edge && edge.adjHexes.some((hId) => getHexById(state, hId)?.terrain === 'sea'));
}

function isBlockedByPirate(state, edgeId) {
  if (!state.board.pirateHexId) return false;
  const edge = state.board.edges[edgeId];
  return Boolean(edge && edge.adjHexes.includes(state.board.pirateHexId));
}

export function hasCoastalSettlement(state, playerId) {
  return Object.entries(state.vertexOwners).some(
    ([vId, owner]) => owner.playerId === playerId && isSeaVertex(state, vId)
  );
}

export function hasGoldSettlement(state, playerId) {
  return Object.entries(state.vertexOwners).some(
    ([vId, owner]) => owner.playerId === playerId && isGoldVertex(state, vId)
  );
}

export function createGameState(roomPlayers, mode = 'standard') {
  const isSeafarers = mode === 'seafarers';
  const board = generateBoard(mode);
  const players = roomPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isBot: Boolean(p.isBot),
    kicked: false,
    resources: emptyResources(),
    devCards: [],
    knightsPlayed: 0,
    vpCards: 0,
    goldBonusVP: 0,
    roadsBuilt: 0,
    shipsBuilt: 0,
    settlementsBuilt: 0,
    citiesBuilt: 0,
    watchtowersBuilt: 0,
    longestRoadLength: 0,
  }));

  const setupOrder = [
    ...players.map((_, i) => i),
    ...players.map((_, i) => players.length - 1 - i),
  ];

  return {
    mode,
    winVP: isSeafarers ? 12 : 10,
    discardLimit: isSeafarers ? 10 : 7,
    board,
    players,
    vertexOwners: {}, // vertexId -> { playerId, type: 'settlement' | 'city' }
    edgeOwners: {},   // edgeId -> { playerId, type: 'road' | 'ship' }
    devDeck: shuffle(isSeafarers ? DEV_CARD_POOL_EXPANDED : DEV_CARD_POOL),
    phase: 'setup_settlement', // setup_settlement | setup_road | roll | discard | gold_pick | robber | action | road_building | game_over
    setupOrder,
    setupStep: 0,
    lastSetupVertexId: null,
    currentPlayerIndex: setupOrder[0],
    turnNumber: 1,
    dice: null,
    playedDevCardThisTurn: false,
    freeRoadsRemaining: 0,
    pendingDiscards: {},
    pendingGoldPicks: {},
    robberReason: null,
    activeTrade: null,
    longestRoadOwnerId: null,
    longestRoadLength: 4,
    largestArmyOwnerId: null,
    largestArmyCount: 2,
    winnerId: null,
    lastStealEvent: null,
    privateLogs: Object.fromEntries(players.map((p) => [p.id, []])),
    logs: [
      {
        id: 'init',
        text: isSeafarers
          ? 'Ván đấu Catan Biển Khơi (5–8 người, mục tiêu 12 ĐCT) đã bắt đầu! Đặt nhà khởi đầu (không đặt lên Đảo Vàng).'
          : 'Ván đấu Catan đã bắt đầu! Giai đoạn đặt nhà khởi đầu (2 lượt).',
        type: 'system',
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      },
    ],
  };
}

export function getCurrentPlayer(state) {
  return state.players[state.currentPlayerIndex];
}

export function getPlayerById(state, playerId) {
  return state.players.find((p) => p.id === playerId);
}

export function getValidSetupSettlementVertices(state) {
  return Object.keys(state.board.vertices).filter((vId) => {
    if (state.vertexOwners[vId]) return false;
    if (!hasLandHexAtVertex(state, vId)) return false;
    if (state.mode === 'seafarers' && isGoldVertex(state, vId)) return false;
    const v = state.board.vertices[vId];
    return v.adjVertices.every((adjId) => !state.vertexOwners[adjId]);
  });
}

export function getValidSetupRoadEdges(state, vertexId) {
  const v = state.board.vertices[vertexId];
  if (!v) return [];
  return v.adjEdges.filter((eId) => !state.edgeOwners[eId] && isLandEdge(state, eId));
}

export function getValidRoadEdges(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked || player.roadsBuilt >= 15) return [];

  return Object.keys(state.board.edges).filter((eId) => {
    if (state.edgeOwners[eId]) return false;
    if (!isLandEdge(state, eId)) return false;
    const edge = state.board.edges[eId];
    return edge.vertices.some((vId) => {
      const owner = state.vertexOwners[vId];
      if (owner && owner.playerId === playerId) return true;
      if (owner && owner.playerId !== playerId) return false;
      const v = state.board.vertices[vId];
      return v.adjEdges.some(
        (adjE) => state.edgeOwners[adjE]?.playerId === playerId && state.edgeOwners[adjE]?.type !== 'ship'
      );
    });
  });
}

export function getValidShipEdges(state, playerId) {
  if (state.mode !== 'seafarers') return [];
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked || player.shipsBuilt >= 15) return [];
  if (!hasCoastalSettlement(state, playerId)) return [];

  return Object.keys(state.board.edges).filter((eId) => {
    if (state.edgeOwners[eId]) return false;
    if (!isSeaOrCoastalEdge(state, eId)) return false;
    if (isBlockedByPirate(state, eId)) return false;
    const edge = state.board.edges[eId];
    return edge.vertices.some((vId) => {
      const owner = state.vertexOwners[vId];
      if (owner && owner.playerId === playerId) return true;
      if (owner && owner.playerId !== playerId) return false;
      const v = state.board.vertices[vId];
      return v.adjEdges.some(
        (adjE) => state.edgeOwners[adjE]?.playerId === playerId && state.edgeOwners[adjE]?.type === 'ship'
      );
    });
  });
}

export function getValidSettlementVertices(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked || player.settlementsBuilt >= 5) return [];
  const alreadyHasGold = hasGoldSettlement(state, playerId);

  return Object.keys(state.board.vertices).filter((vId) => {
    if (state.vertexOwners[vId]) return false;
    if (!hasLandHexAtVertex(state, vId)) return false;
    if (state.mode === 'seafarers' && isGoldVertex(state, vId) && alreadyHasGold) return false;
    const v = state.board.vertices[vId];
    if (v.adjVertices.some((adjId) => state.vertexOwners[adjId])) return false;
    // Must connect to player's own road or ship
    return v.adjEdges.some((eId) => state.edgeOwners[eId]?.playerId === playerId);
  });
}

export function getValidCityVertices(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked || player.citiesBuilt >= 4) return [];
  return Object.keys(state.vertexOwners).filter(
    (vId) => state.vertexOwners[vId].playerId === playerId && state.vertexOwners[vId].type === 'settlement'
  );
}

export function getValidWatchtowerVertices(state, playerId) {
  if (state.mode !== 'seafarers') return [];
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked || (player.watchtowersBuilt || 0) >= 3) return [];

  return Object.keys(state.board.vertices).filter((vId) => {
    if (state.vertexOwners[vId]) return false;
    if (!hasLandHexAtVertex(state, vId)) return false;
    const v = state.board.vertices[vId];
    return v.adjEdges.some((eId) => state.edgeOwners[eId]?.playerId === playerId);
  });
}

export function getValidSabotageEdges(state, playerId) {
  if (state.mode !== 'seafarers') return [];
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked) return [];

  return Object.keys(state.edgeOwners).filter((eId) => {
    const owner = state.edgeOwners[eId];
    if (!owner || owner.playerId === playerId) return false;
    const targetId = owner.playerId;
    const edge = state.board.edges[eId];

    // Must NOT be directly anchored to target's Settlement or City
    const touchesTargetBase = edge.vertices.some((vId) => {
      const vo = state.vertexOwners[vId];
      return vo && vo.playerId === targetId && (vo.type === 'settlement' || vo.type === 'city');
    });
    if (touchesTargetBase) return false;

    // At least one endpoint must be a loose tip (no vertexOwner and no other edge of targetId)
    return edge.vertices.some((vId) => {
      if (state.vertexOwners[vId]) return false;
      const v = state.board.vertices[vId];
      return !v.adjEdges.some((adjE) => adjE !== eId && state.edgeOwners[adjE]?.playerId === targetId);
    });
  });
}

export function getPlayerHarbors(state, playerId) {
  const harbors = new Set();
  for (const [vId, owner] of Object.entries(state.vertexOwners)) {
    const v = state.board.vertices[vId];
    if (owner.playerId === playerId && v.harbor) {
      // Pirate Ship blocks harbors attached to its sea hex
      if (state.board.pirateHexId && v.harborSeaHexId === state.board.pirateHexId) {
        continue;
      }
      harbors.add(v.harbor);
    }
  }
  return harbors;
}

export function getBankTradeRate(state, playerId, resource) {
  const harbors = getPlayerHarbors(state, playerId);
  if (harbors.has(resource)) return 2;
  if (harbors.has('3:1')) return 3;
  return 4;
}

export function computeLongestRoad(state, playerId) {
  const playerEdges = Object.keys(state.edgeOwners).filter(
    (eId) => state.edgeOwners[eId].playerId === playerId
  );
  if (playerEdges.length === 0) return 0;

  let maxLen = 0;

  function dfs(currentVertexId, visitedEdges) {
    let best = visitedEdges.size;
    const owner = state.vertexOwners[currentVertexId];
    if (owner && owner.playerId !== playerId) {
      return best;
    }

    const v = state.board.vertices[currentVertexId];
    for (const eId of v.adjEdges) {
      if (visitedEdges.has(eId)) continue;
      if (state.edgeOwners[eId]?.playerId !== playerId) continue;

      const edge = state.board.edges[eId];
      const nextVertexId = edge.vertices[0] === currentVertexId ? edge.vertices[1] : edge.vertices[0];
      visitedEdges.add(eId);
      const len = dfs(nextVertexId, visitedEdges);
      if (len > best) best = len;
      visitedEdges.delete(eId);
    }
    return best;
  }

  for (const startEdgeId of playerEdges) {
    const edge = state.board.edges[startEdgeId];
    const visited = new Set([startEdgeId]);
    const lenA = dfs(edge.vertices[0], visited);
    const lenB = dfs(edge.vertices[1], visited);
    maxLen = Math.max(maxLen, lenA, lenB);
  }

  return maxLen;
}

export function getPlayerPublicVP(state, player) {
  let vp = player.settlementsBuilt * 1 + player.citiesBuilt * 2 + (player.goldBonusVP || 0);
  if (state.longestRoadOwnerId === player.id) vp += 2;
  if (state.largestArmyOwnerId === player.id) vp += 2;
  return vp;
}

export function getPlayerTotalVP(state, player) {
  return getPlayerPublicVP(state, player) + player.vpCards;
}

function updateAwardsAndCheckWin(state) {
  for (const p of state.players) {
    p.longestRoadLength = p.kicked ? 0 : computeLongestRoad(state, p.id);
  }

  let bestRoadLen = 4;
  let bestRoadPlayerId = null;

  if (state.longestRoadOwnerId) {
    const holder = getPlayerById(state, state.longestRoadOwnerId);
    if (holder && !holder.kicked && holder.longestRoadLength >= 5) {
      bestRoadLen = holder.longestRoadLength;
      bestRoadPlayerId = holder.id;
    }
  }

  for (const p of state.players) {
    if (!p.kicked && p.longestRoadLength >= 5 && p.longestRoadLength > bestRoadLen) {
      bestRoadLen = p.longestRoadLength;
      bestRoadPlayerId = p.id;
    }
  }

  if (bestRoadPlayerId !== state.longestRoadOwnerId) {
    state.longestRoadOwnerId = bestRoadPlayerId;
    state.longestRoadLength = bestRoadLen;
    if (bestRoadPlayerId) {
      const winner = getPlayerById(state, bestRoadPlayerId);
      addLog(state, `${winner.name} giành danh hiệu Con Đường Dài Nhất (${bestRoadLen} đoạn, +2 ĐCT)!`, 'award');
    }
  }

  // Largest army
  let bestArmyCount = 2;
  let bestArmyPlayerId = null;
  if (state.largestArmyOwnerId) {
    const holder = getPlayerById(state, state.largestArmyOwnerId);
    if (holder && !holder.kicked && holder.knightsPlayed >= 3) {
      bestArmyCount = holder.knightsPlayed;
      bestArmyPlayerId = holder.id;
    }
  }
  for (const p of state.players) {
    if (!p.kicked && p.knightsPlayed >= 3 && p.knightsPlayed > bestArmyCount) {
      bestArmyCount = p.knightsPlayed;
      bestArmyPlayerId = p.id;
    }
  }
  if (bestArmyPlayerId !== state.largestArmyOwnerId) {
    state.largestArmyOwnerId = bestArmyPlayerId;
    state.largestArmyCount = bestArmyCount;
    if (bestArmyPlayerId) {
      const winner = getPlayerById(state, bestArmyPlayerId);
      addLog(state, `${winner.name} giành danh hiệu Đội Quân Lớn Nhất (${bestArmyCount} Hiệp sĩ, +2 ĐCT)!`, 'award');
    }
  }

  const current = getCurrentPlayer(state);
  if (current && !current.kicked && getPlayerTotalVP(state, current) >= state.winVP) {
    state.phase = 'game_over';
    state.winnerId = current.id;
    addLog(state, `🏆 ${current.name} đã đạt ${getPlayerTotalVP(state, current)} điểm chiến thắng và CHIẾN THẮNG!`, 'win');
  }
}

function advanceTurnToNextActive(state) {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (state.currentPlayerIndex + offset) % n;
    if (!state.players[idx].kicked) {
      state.currentPlayerIndex = idx;
      return;
    }
  }
}

function advanceSetupStep(state) {
  state.setupStep += 1;
  while (
    state.setupStep < state.setupOrder.length &&
    state.players[state.setupOrder[state.setupStep]]?.kicked
  ) {
    state.setupStep += 1;
  }

  if (state.setupStep >= state.setupOrder.length) {
    const firstActive = state.players.findIndex((p) => !p.kicked);
    state.currentPlayerIndex = firstActive === -1 ? 0 : firstActive;
    state.phase = 'roll';
    addLog(state, `Hoàn tất khởi đầu! Lượt của ${getCurrentPlayer(state).name} — hãy tung xúc xắc.`, 'system');
  } else {
    state.currentPlayerIndex = state.setupOrder[state.setupStep];
    state.phase = 'setup_settlement';
  }
}

export function placeSetupSettlement(state, playerId, vertexId) {
  if (state.phase !== 'setup_settlement') return { error: 'Không phải lúc đặt nhà khởi đầu.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  const valid = getValidSetupSettlementVertices(state);
  if (!valid.includes(vertexId)) return { error: 'Vị trí đặt nhà không hợp lệ (hoặc thuộc Đảo Vàng).' };

  state.vertexOwners[vertexId] = { playerId, type: 'settlement' };
  current.settlementsBuilt += 1;
  state.lastSetupVertexId = vertexId;

  const isSecondRound = state.setupStep >= state.players.length;
  if (isSecondRound) {
    const v = state.board.vertices[vertexId];
    const gained = {};
    for (const hId of v.adjHexes) {
      const hex = getHexById(state, hId);
      if (hex && hex.resource) {
        current.resources[hex.resource] += 1;
        gained[hex.resource] = (gained[hex.resource] || 0) + 1;
      }
    }
    const gainedStr = formatResCounts(gained);
    addLog(state, `${current.name} đặt nhà thứ 2 và nhận tài nguyên khởi đầu.`, 'build');
    if (gainedStr) {
      addPrivateLog(state, playerId, `🏠 Đặt nhà thứ 2: nhận ${gainedStr}.`, 'resource');
    }
  } else {
    addLog(state, `${current.name} đặt nhà khởi đầu thứ 1.`, 'build');
    addPrivateLog(state, playerId, `🏠 Bạn đặt nhà khởi đầu thứ 1.`, 'build');
  }

  state.phase = 'setup_road';
  return { ok: true };
}

export function placeSetupRoad(state, playerId, edgeId) {
  if (state.phase !== 'setup_road') return { error: 'Không phải lúc đặt đường khởi đầu.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  const valid = getValidSetupRoadEdges(state, state.lastSetupVertexId);
  if (!valid.includes(edgeId)) return { error: 'Đường phải nối với nhà vừa đặt.' };

  state.edgeOwners[edgeId] = { playerId, type: 'road' };
  current.roadsBuilt += 1;
  addLog(state, `${current.name} đặt đường khởi đầu.`, 'build');

  advanceSetupStep(state);
  return { ok: true };
}

export function rollDice(state, playerId) {
  if (state.phase !== 'roll') return { error: 'Không phải lúc tung xúc xắc.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  state.dice = [d1, d2];

  addLog(state, `🎲 ${current.name} tung được ${d1} + ${d2} = ${sum}.`, 'dice');

  if (sum === 7) {
    const pending = {};
    for (const p of state.players) {
      if (p.kicked) continue;
      const count = totalCards(p.resources);
      if (count > state.discardLimit) {
        pending[p.id] = Math.floor(count / 2);
      }
    }
    state.pendingDiscards = pending;
    state.robberReason = 'seven';
    if (Object.keys(pending).length > 0) {
      state.phase = 'discard';
      addLog(state, `Ra số 7! Người chơi có trên ${state.discardLimit} lá bài phải bỏ một nửa.`, 'robber');
    } else {
      state.phase = 'robber';
      addLog(
        state,
        state.mode === 'seafarers'
          ? `Ra số 7! ${current.name} hãy di chuyển Tên Cướp hoặc Tàu Cướp Biển.`
          : `Ra số 7! ${current.name} hãy di chuyển Tên Cướp.`,
        'robber'
      );
    }
    return { ok: true };
  }

  const matchingHexes = state.board.hexes.filter(
    (h) => h.number === sum && h.id !== state.board.robberHexId && h.id !== state.board.pirateHexId
  );

  const gainsByPlayer = {};
  const gainsMapByPlayer = {};
  const goldPicks = {};

  for (const hex of matchingHexes) {
    const isReducedByWatchtower = (vId, ownerId) => {
      const v = state.board.vertices[vId];
      return v.adjVertices.some(
        (adjId) => state.vertexOwners[adjId]?.type === 'watchtower' && state.vertexOwners[adjId]?.playerId !== ownerId
      );
    };

    if (hex.terrain === 'gold') {
      for (const vId of hex.vertices) {
        const owner = state.vertexOwners[vId];
        if (!owner || owner.type === 'watchtower') continue;
        let amount = owner.type === 'city' ? 2 : 1;
        if (owner.type === 'city' && isReducedByWatchtower(vId, owner.playerId)) amount = 1;
        goldPicks[owner.playerId] = (goldPicks[owner.playerId] || 0) + amount;
      }
      continue;
    }

    if (!hex.resource) continue;
    for (const vId of hex.vertices) {
      const owner = state.vertexOwners[vId];
      if (!owner || owner.type === 'watchtower') continue;
      let amount = owner.type === 'city' ? 2 : 1;
      if (owner.type === 'city' && isReducedByWatchtower(vId, owner.playerId)) amount = 1;
      const p = getPlayerById(state, owner.playerId);
      if (p && !p.kicked) {
        p.resources[hex.resource] += amount;
        gainsByPlayer[p.id] = gainsByPlayer[p.id] || [];
        gainsByPlayer[p.id].push(`${amount} ${RES_VN[hex.resource] || hex.resource}`);
        gainsMapByPlayer[p.id] = gainsMapByPlayer[p.id] || {};
        gainsMapByPlayer[p.id][hex.resource] = (gainsMapByPlayer[p.id][hex.resource] || 0) + amount;
      }
    }
  }

  for (const [pId, counts] of Object.entries(gainsMapByPlayer)) {
    const msg = formatResCounts(counts);
    if (msg) {
      addPrivateLog(state, pId, `🎲 Xúc xắc ra ${sum}: bạn nhận ${msg}.`, 'resource');
    }
  }

  const summary = Object.entries(gainsByPlayer)
    .map(([pId, list]) => `${getPlayerById(state, pId).name} (+${list.join(', ')})`)
    .join('; ');
  if (summary) {
    addLog(state, `Thu hoạch: ${summary}.`, 'resource');
  } else if (Object.keys(goldPicks).length === 0) {
    addLog(state, `Không có ai nhận tài nguyên ở lượt tung này.`, 'resource');
  }

  if (Object.keys(goldPicks).length > 0) {
    state.pendingGoldPicks = goldPicks;
    state.phase = 'gold_pick';
    addLog(state, `🪙 Mỏ Vàng trúng số! Người chơi có nhà trên Đảo Vàng hãy chọn tài nguyên.`, 'resource');
  } else {
    state.phase = 'action';
  }
  return { ok: true };
}

export function pickGoldRoll(state, playerId, chosenResources) {
  if (state.phase !== 'gold_pick') return { error: 'Không phải lúc chọn tài nguyên Mỏ Vàng.' };
  const needed = state.pendingGoldPicks[playerId];
  if (!needed) return { error: 'Bạn không có lượt chọn Mỏ Vàng.' };
  if (!Array.isArray(chosenResources) || chosenResources.length !== needed) {
    return { error: `Hãy chọn đúng ${needed} tài nguyên.` };
  }
  for (const r of chosenResources) {
    if (!RESOURCES.includes(r)) return { error: 'Tài nguyên không hợp lệ.' };
  }

  const player = getPlayerById(state, playerId);
  const counts = {};
  for (const r of chosenResources) {
    player.resources[r] += 1;
    counts[r] = (counts[r] || 0) + 1;
  }
  delete state.pendingGoldPicks[playerId];
  const chosenStr = formatResCounts(counts);
  addLog(state, `🪙 ${player.name} nhận tài nguyên từ Mỏ Vàng.`, 'resource');
  addPrivateLog(state, playerId, `🪙 Mỏ Vàng trúng số: bạn nhận ${chosenStr}.`, 'resource');

  if (Object.keys(state.pendingGoldPicks).length === 0) {
    state.phase = 'action';
  }
  return { ok: true };
}

export function discardCards(state, playerId, cards) {
  if (state.phase !== 'discard') return { error: 'Không phải lúc bỏ bài.' };
  const needed = state.pendingDiscards[playerId];
  if (!needed) return { error: 'Bạn không cần bỏ bài.' };

  const player = getPlayerById(state, playerId);
  let totalGiven = 0;
  for (const r of RESOURCES) {
    const amt = Math.max(0, Math.floor(cards[r] || 0));
    if (amt > player.resources[r]) return { error: 'Không đủ tài nguyên để bỏ.' };
    totalGiven += amt;
  }
  if (totalGiven !== needed) return { error: `Bạn phải bỏ đúng ${needed} lá bài.` };

  for (const r of RESOURCES) {
    player.resources[r] -= Math.max(0, Math.floor(cards[r] || 0));
  }
  delete state.pendingDiscards[playerId];
  addLog(state, `${player.name} đã bỏ ${needed} lá bài.`, 'robber');
  addPrivateLog(state, playerId, `🗑️ Bạn đã bỏ ${needed} lá bài vì ra số 7.`, 'robber');

  if (Object.keys(state.pendingDiscards).length === 0) {
    state.phase = 'robber';
    addLog(state, `${getCurrentPlayer(state).name} hãy di chuyển Tên Cướp.`, 'robber');
  }
  return { ok: true };
}

export function getRobberTargets(state, hexId, moverId) {
  const hex = getHexById(state, hexId);
  if (!hex) return [];
  const targetIds = new Set();

  if (hex.terrain === 'sea') {
    for (const eId of hex.edges) {
      const owner = state.edgeOwners[eId];
      if (owner && owner.type === 'ship' && owner.playerId !== moverId) {
        const p = getPlayerById(state, owner.playerId);
        if (p && !p.kicked && totalCards(p.resources) > 0) targetIds.add(p.id);
      }
    }
    return [...targetIds];
  }

  for (const vId of hex.vertices) {
    const owner = state.vertexOwners[vId];
    if (owner && owner.playerId !== moverId) {
      const p = getPlayerById(state, owner.playerId);
      if (p && !p.kicked && totalCards(p.resources) > 0) targetIds.add(p.id);
    }
  }
  return [...targetIds];
}

export function moveRobber(state, playerId, hexId, stealFromPlayerId = null) {
  if (state.phase !== 'robber') return { error: 'Không phải lúc di chuyển Tên Cướp / Tàu Cướp Biển.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  const hex = getHexById(state, hexId);
  if (!hex) return { error: 'Ô không tồn tại.' };

  const isSea = hex.terrain === 'sea';
  if (isSea && state.mode !== 'seafarers') return { error: 'Ô không hợp lệ.' };
  if (!isSea && hexId === state.board.robberHexId) return { error: 'Phải đặt Tên Cướp sang ô khác.' };
  if (isSea && hexId === state.board.pirateHexId) return { error: 'Phải đặt Tàu Cướp Biển sang ô biển khác.' };

  if (isSea) {
    state.board.pirateHexId = hexId;
  } else {
    state.board.robberHexId = hexId;
  }

  const targets = getRobberTargets(state, hexId, playerId);
  const label = isSea ? 'Tàu Cướp Biển ⛵' : 'Tên Cướp 🏴‍☠️';

  if (targets.length > 0) {
    const chosenId = targets.includes(stealFromPlayerId) ? stealFromPlayerId : targets[0];
    const victim = getPlayerById(state, chosenId);
    const pool = [];
    for (const r of RESOURCES) {
      for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
    }
    if (pool.length > 0) {
      const stolen = pool[Math.floor(Math.random() * pool.length)];
      victim.resources[stolen] -= 1;
      current.resources[stolen] += 1;
      state.lastStealEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        thiefId: current.id,
        thiefName: current.name,
        victimId: victim.id,
        victimName: victim.name,
        resource: stolen,
      };
      addLog(state, `${label} ${current.name} chặn ô và cướp 1 lá từ ${victim.name}.`, 'robber');
      addPrivateLog(state, current.id, `🥷 Bạn cướp được 1 ${RES_VN[stolen] || stolen} từ ${victim.name}.`, 'resource');
      addPrivateLog(state, victim.id, `🏴‍☠️ Bạn bị ${current.name} cướp mất 1 ${RES_VN[stolen] || stolen}!`, 'robber');
    }
  } else {
    addLog(state, `${label} ${current.name} di chuyển ${isSea ? 'Tàu Cướp Biển' : 'Tên Cướp'}.`, 'robber');
  }

  state.robberReason = null;
  state.phase = 'action';
  return { ok: true };
}

export function buildRoad(state, playerId, edgeId) {
  const isFree = state.phase === 'road_building' && state.freeRoadsRemaining > 0;
  if (state.phase !== 'action' && !isFree) return { error: 'Chưa thể xây đường lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!isFree && !hasResources(current, BUILD_COSTS.road)) return { error: 'Không đủ Gỗ + Gạch.' };

  const valid = getValidRoadEdges(state, playerId);
  if (!valid.includes(edgeId)) return { error: 'Vị trí xây đường không hợp lệ.' };

  if (!isFree) spendResources(current, BUILD_COSTS.road);
  state.edgeOwners[edgeId] = { playerId, type: 'road' };
  current.roadsBuilt += 1;
  addLog(state, `🛣️ ${current.name} xây 1 con đường.`, 'build');
  addPrivateLog(state, playerId, `🛣️ Bạn đã xây 1 con đường.`, 'build');

  if (isFree) {
    state.freeRoadsRemaining -= 1;
    if (state.freeRoadsRemaining <= 0 || getValidRoadEdges(state, playerId).length === 0) {
      state.freeRoadsRemaining = 0;
      state.phase = 'action';
    }
  }

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function buildShip(state, playerId, edgeId) {
  if (state.mode !== 'seafarers') return { error: 'Chỉ dùng trong chế độ Biển Khơi (5-8 người).' };
  if (state.phase !== 'action') return { error: 'Chưa thể đóng thuyền lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!hasCoastalSettlement(state, playerId)) return { error: 'Cần có ít nhất 1 Nhà sát biển mới được đóng Thuyền.' };
  if (!hasResources(current, BUILD_COSTS.ship)) return { error: 'Không đủ 1 Gỗ + 1 Cừu.' };

  const valid = getValidShipEdges(state, playerId);
  if (!valid.includes(edgeId)) return { error: 'Vị trí đặt thuyền không hợp lệ (hoặc đang bị Tàu Cướp Biển chặn).' };

  spendResources(current, BUILD_COSTS.ship);
  state.edgeOwners[edgeId] = { playerId, type: 'ship' };
  current.shipsBuilt += 1;
  addLog(state, `⛵ ${current.name} đóng 1 chiếc Thuyền ra khơi.`, 'build');
  addPrivateLog(state, playerId, `⛵ Bạn đã đóng 1 chiếc Thuyền.`, 'build');

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function buildSettlement(state, playerId, vertexId) {
  if (state.phase !== 'action') return { error: 'Chưa thể xây nhà lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!hasResources(current, BUILD_COSTS.settlement)) return { error: 'Không đủ tài nguyên xây Nhà.' };

  const valid = getValidSettlementVertices(state, playerId);
  if (!valid.includes(vertexId)) return { error: 'Vị trí xây nhà không hợp lệ.' };

  spendResources(current, BUILD_COSTS.settlement);
  state.vertexOwners[vertexId] = { playerId, type: 'settlement' };
  current.settlementsBuilt += 1;

  if (state.mode === 'seafarers' && isGoldVertex(state, vertexId) && current.goldBonusVP === 0) {
    current.goldBonusVP = 1;
    addLog(state, `🪙 ${current.name} đặt chân lên Đảo Vàng (+1 ĐCT thưởng)!`, 'award');
    addPrivateLog(state, playerId, `🪙 Bạn đặt chân lên Đảo Vàng (+1 ĐCT thưởng)!`, 'award');
  } else {
    addLog(state, `🏠 ${current.name} xây 1 Nhà mới!`, 'build');
    addPrivateLog(state, playerId, `🏠 Bạn đã xây 1 Nhà mới.`, 'build');
  }

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function buildCity(state, playerId, vertexId) {
  if (state.phase !== 'action') return { error: 'Chưa thể nâng cấp Thành phố lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!hasResources(current, BUILD_COSTS.city)) return { error: 'Không đủ 2 Lúa + 3 Đá.' };

  const valid = getValidCityVertices(state, playerId);
  if (!valid.includes(vertexId)) return { error: 'Chỉ có thể nâng cấp từ Nhà của bạn.' };

  spendResources(current, BUILD_COSTS.city);
  state.vertexOwners[vertexId].type = 'city';
  current.settlementsBuilt -= 1;
  current.citiesBuilt += 1;
  addLog(state, `🏰 ${current.name} nâng cấp lên Thành phố!`, 'build');
  addPrivateLog(state, playerId, `🏰 Bạn nâng cấp 1 Thành phố.`, 'build');

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function buildWatchtower(state, playerId, vertexId) {
  if (state.mode !== 'seafarers') return { error: 'Chỉ dùng trong chế độ Biển Khơi (5-8 người).' };
  if (state.phase !== 'action') return { error: 'Chưa thể xây Tháp Canh lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!hasResources(current, BUILD_COSTS.watchtower)) return { error: 'Không đủ 2 Đá + 1 Gỗ.' };

  const valid = getValidWatchtowerVertices(state, playerId);
  if (!valid.includes(vertexId)) return { error: 'Vị trí đặt Tháp Canh không hợp lệ.' };

  spendResources(current, BUILD_COSTS.watchtower);
  state.vertexOwners[vertexId] = { playerId, type: 'watchtower' };
  current.watchtowersBuilt = (current.watchtowersBuilt || 0) + 1;
  addLog(state, `🗼 ${current.name} dựng 1 Tháp Canh để chặn đường và giảm sản lượng Thành phố liền kề!`, 'build');
  addPrivateLog(state, playerId, `🗼 Bạn dựng 1 Tháp Canh (tốn 2 Đá + 1 Gỗ).`, 'build');

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function sabotageEdge(state, playerId, edgeId) {
  if (state.mode !== 'seafarers') return { error: 'Chỉ dùng trong chế độ Biển Khơi (5-8 người).' };
  if (state.phase !== 'action') return { error: 'Chưa thể phá đường/thuyền lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!hasResources(current, BUILD_COSTS.sabotage)) return { error: 'Không đủ 2 Đá + 1 Gạch.' };

  const valid = getValidSabotageEdges(state, playerId);
  if (!valid.includes(edgeId)) return { error: 'Chỉ phá được Đường/Thuyền ở đầu mút của đối thủ (không nối trực tiếp vào Nhà/Thành phố).' };

  const owner = state.edgeOwners[edgeId];
  const target = getPlayerById(state, owner.playerId);
  const wasShip = owner.type === 'ship';

  spendResources(current, BUILD_COSTS.sabotage);
  delete state.edgeOwners[edgeId];
  if (target) {
    if (wasShip) target.shipsBuilt = Math.max(0, (target.shipsBuilt || 0) - 1);
    else target.roadsBuilt = Math.max(0, (target.roadsBuilt || 0) - 1);
  }

  addLog(
    state,
    `💣 ${current.name} đã ${wasShip ? 'đốt 1 Thuyền' : 'phá 1 Đường'} ở đầu mút của ${target?.name || 'đối thủ'}!`,
    'robber'
  );
  addPrivateLog(
    state,
    playerId,
    `💣 Bạn đã ${wasShip ? 'đốt 1 Thuyền' : 'phá 1 Đường'} của ${target?.name || 'đối thủ'} (tốn 2 Đá + 1 Gạch).`,
    'build'
  );
  if (target) {
    addPrivateLog(
      state,
      target.id,
      `💥 ${wasShip ? 'Thuyền' : 'Đường'} của bạn vừa bị ${current.name} phá huỷ!`,
      'robber'
    );
  }

  updateAwardsAndCheckWin(state);
  return { ok: true };
}

export function buyDevCard(state, playerId) {
  if (state.phase !== 'action') return { error: 'Chưa thể mua thẻ phát triển lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (state.devDeck.length === 0) return { error: 'Bộ thẻ phát triển đã hết.' };
  if (!hasResources(current, BUILD_COSTS.devCard)) return { error: 'Không đủ 1 Cừu + 1 Lúa + 1 Đá.' };

  spendResources(current, BUILD_COSTS.devCard);
  const type = state.devDeck.pop();
  if (type === 'vp') {
    current.vpCards += 1;
    current.devCards.push({ type, boughtTurn: state.turnNumber, used: true });
    addLog(state, `🃏 ${current.name} mua 1 Thẻ Phát Triển.`, 'dev');
    addPrivateLog(state, playerId, `🃏 Bạn mua được thẻ: ${DEV_VN[type] || type}.`, 'dev');
    updateAwardsAndCheckWin(state);
  } else {
    current.devCards.push({ type, boughtTurn: state.turnNumber, used: false });
    addLog(state, `🃏 ${current.name} mua 1 Thẻ Phát Triển.`, 'dev');
    addPrivateLog(state, playerId, `🃏 Bạn mua được thẻ: ${DEV_VN[type] || type}.`, 'dev');
  }
  return { ok: true, cardType: type };
}

export function playDevCard(state, playerId, cardType, payload = {}) {
  if (state.phase !== 'action' && state.phase !== 'roll') {
    return { error: 'Không thể dùng thẻ ở giai đoạn này.' };
  }
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (state.playedDevCardThisTurn) return { error: 'Mỗi lượt chỉ được dùng 1 thẻ phát triển.' };

  const cardIdx = current.devCards.findIndex(
    (c) => c.type === cardType && !c.used && c.boughtTurn < state.turnNumber
  );
  if (cardIdx === -1) return { error: 'Bạn không có thẻ khả dụng (thẻ mới mua phải chờ lượt sau).' };

  current.devCards[cardIdx].used = true;
  state.playedDevCardThisTurn = true;

  if (cardType === 'knight') {
    current.knightsPlayed += 1;
    state.robberReason = 'knight';
    state.phase = 'robber';
    addLog(state, `⚔️ ${current.name} dùng thẻ Hiệp Sĩ! Hãy di chuyển Tên Cướp.`, 'dev');
    updateAwardsAndCheckWin(state);
    return { ok: true };
  }

  if (cardType === 'roadBuilding') {
    if (getValidRoadEdges(state, playerId).length === 0) {
      addLog(state, `🛣️ ${current.name} dùng thẻ Mở Đường nhưng không còn chỗ xây.`, 'dev');
      return { ok: true };
    }
    state.freeRoadsRemaining = Math.min(2, 15 - current.roadsBuilt);
    if (state.freeRoadsRemaining > 0) {
      state.phase = 'road_building';
    }
    addLog(state, `🛣️ ${current.name} dùng thẻ Mở Đường (xây 2 đường miễn phí).`, 'dev');
    return { ok: true };
  }

  if (cardType === 'yearOfPlenty') {
    const { r1, r2 } = payload;
    if (!RESOURCES.includes(r1) || !RESOURCES.includes(r2)) {
      current.devCards[cardIdx].used = false;
      state.playedDevCardThisTurn = false;
      return { error: 'Chọn 2 tài nguyên hợp lệ.' };
    }
    current.resources[r1] += 1;
    current.resources[r2] += 1;
    addLog(state, `🌾 ${current.name} dùng thẻ Mùa Bội Thu, nhận 2 tài nguyên.`, 'dev');
    addPrivateLog(state, playerId, `🌾 Mùa Bội Thu: bạn nhận +1 ${RES_VN[r1] || r1}, +1 ${RES_VN[r2] || r2}.`, 'resource');
    return { ok: true };
  }

  if (cardType === 'monopoly') {
    const { resource } = payload;
    if (!RESOURCES.includes(resource)) {
      current.devCards[cardIdx].used = false;
      state.playedDevCardThisTurn = false;
      return { error: 'Chọn 1 loại tài nguyên hợp lệ.' };
    }
    let stolenTotal = 0;
    for (const p of state.players) {
      if (p.id === playerId || p.kicked) continue;
      const amt = p.resources[resource] || 0;
      if (amt > 0) {
        p.resources[resource] = 0;
        stolenTotal += amt;
        addPrivateLog(state, p.id, `💸 Bạn bị ${current.name} dùng Độc Quyền lấy mất ${amt} ${RES_VN[resource] || resource}!`, 'robber');
      }
    }
    current.resources[resource] += stolenTotal;
    addLog(state, `💰 ${current.name} dùng thẻ Độc Quyền (${RES_VN[resource] || resource}), thu được ${stolenTotal} lá!`, 'dev');
    addPrivateLog(state, playerId, `💰 Độc Quyền: bạn thu được +${stolenTotal} ${RES_VN[resource] || resource} từ cả bàn.`, 'resource');
    return { ok: true };
  }

  return { error: 'Loại thẻ không hợp lệ.' };
}

export function bankTrade(state, playerId, giveResource, receiveResource) {
  if (state.phase !== 'action') return { error: 'Chỉ giao dịch được trong lượt hành động.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (!RESOURCES.includes(giveResource) || !RESOURCES.includes(receiveResource) || giveResource === receiveResource) {
    return { error: 'Tài nguyên giao dịch không hợp lệ.' };
  }

  const rate = getBankTradeRate(state, playerId, giveResource);
  if (current.resources[giveResource] < rate) {
    return { error: `Cần ${rate} ${giveResource} để đổi với Ngân hàng/Cảng.` };
  }

  current.resources[giveResource] -= rate;
  current.resources[receiveResource] += 1;
  addLog(state, `⚓ ${current.name} đổi ${rate} ${RES_VN[giveResource] || giveResource} lấy 1 ${RES_VN[receiveResource] || receiveResource}.`, 'trade');
  addPrivateLog(state, playerId, `⚓ Đổi Cảng/Ngân hàng: -${rate} ${RES_VN[giveResource] || giveResource} ➔ +1 ${RES_VN[receiveResource] || receiveResource}.`, 'trade');
  return { ok: true };
}

export function proposeTrade(state, playerId, offer, request) {
  if (state.phase !== 'action') return { error: 'Chỉ đề xuất giao dịch trong lượt hành động.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  let offerSum = 0;
  let requestSum = 0;
  for (const r of RESOURCES) {
    const o = Math.max(0, Math.floor(offer[r] || 0));
    const q = Math.max(0, Math.floor(request[r] || 0));
    if (o > current.resources[r]) return { error: 'Bạn không đủ tài nguyên để đề xuất.' };
    offerSum += o;
    requestSum += q;
  }
  if (offerSum === 0 || requestSum === 0) return { error: 'Đề xuất cần có ít nhất 1 lá cho và 1 lá nhận.' };

  state.activeTrade = {
    fromId: playerId,
    offer: RESOURCES.reduce((acc, r) => ({ ...acc, [r]: Math.max(0, Math.floor(offer[r] || 0)) }), {}),
    request: RESOURCES.reduce((acc, r) => ({ ...acc, [r]: Math.max(0, Math.floor(request[r] || 0)) }), {}),
    declinedBy: [],
  };
  addLog(state, `🤝 ${current.name} gửi một đề xuất giao dịch cho cả bàn.`, 'trade');
  return { ok: true };
}

export function respondTrade(state, playerId, accept) {
  const trade = state.activeTrade;
  if (!trade) return { error: 'Không có giao dịch nào đang mở.' };
  if (trade.fromId === playerId) return { error: 'Không thể tự trả lời giao dịch của mình.' };

  const responder = getPlayerById(state, playerId);
  const proposer = getPlayerById(state, trade.fromId);
  if (!responder || !proposer || responder.kicked) return { error: 'Người chơi không hợp lệ.' };

  if (!accept) {
    if (!trade.declinedBy.includes(playerId)) trade.declinedBy.push(playerId);
    const activeOthers = state.players.filter((p) => !p.kicked && p.id !== trade.fromId).length;
    if (trade.declinedBy.length >= activeOthers) {
      state.activeTrade = null;
      addLog(state, `❌ Đề xuất giao dịch của ${proposer.name} bị từ chối hết.`, 'trade');
    }
    return { ok: true };
  }

  if (!hasResources(responder, trade.request)) {
    return { error: 'Bạn không đủ tài nguyên để nhận giao dịch này.' };
  }
  if (!hasResources(proposer, trade.offer)) {
    state.activeTrade = null;
    return { error: 'Người đề xuất không còn đủ tài nguyên.' };
  }

  for (const r of RESOURCES) {
    proposer.resources[r] -= trade.offer[r];
    responder.resources[r] += trade.offer[r];
    responder.resources[r] -= trade.request[r];
    proposer.resources[r] += trade.request[r];
  }
  state.activeTrade = null;
  addLog(state, `✅ ${responder.name} đã chấp nhận giao dịch với ${proposer.name}!`, 'trade');
  addPrivateLog(state, proposer.id, `🤝 Giao dịch thành công với ${responder.name} (+${formatResCounts(trade.request)}).`, 'trade');
  addPrivateLog(state, responder.id, `🤝 Bạn chấp nhận giao dịch với ${proposer.name} (+${formatResCounts(trade.offer)}).`, 'trade');
  return { ok: true };
}

export function cancelTrade(state, playerId) {
  if (state.activeTrade?.fromId === playerId) {
    state.activeTrade = null;
  }
  return { ok: true };
}

export function endTurn(state, playerId) {
  if (state.phase !== 'action') return { error: 'Chưa thể kết thúc lượt lúc này.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  state.activeTrade = null;
  state.playedDevCardThisTurn = false;
  state.dice = null;
  advanceTurnToNextActive(state);
  state.turnNumber += 1;
  state.phase = 'roll';

  const next = getCurrentPlayer(state);
  addLog(state, `➡️ Hết lượt. Đến lượt của ${next.name}!`, 'system');
  return { ok: true };
}

export function kickPlayerForAfk(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked) return;

  player.kicked = true;
  player.resources = emptyResources();
  player.settlementsBuilt = 0;
  player.citiesBuilt = 0;
  player.roadsBuilt = 0;
  player.shipsBuilt = 0;
  player.goldBonusVP = 0;
  player.knightsPlayed = 0;
  player.vpCards = 0;

  for (const [vId, owner] of Object.entries(state.vertexOwners)) {
    if (owner.playerId === playerId) delete state.vertexOwners[vId];
  }
  for (const [eId, owner] of Object.entries(state.edgeOwners)) {
    if (owner.playerId === playerId) delete state.edgeOwners[eId];
  }

  delete state.pendingDiscards[playerId];
  delete state.pendingGoldPicks[playerId];
  if (state.activeTrade?.fromId === playerId) state.activeTrade = null;

  addLog(state, `🚫 ${player.name} bị kick do AFK 3 lượt liên tiếp — thu hồi toàn bộ nhà, đường & thuyền!`, 'robber');

  updateAwardsAndCheckWin(state);

  const activePlayers = state.players.filter((p) => !p.kicked);
  if (activePlayers.length < 2) {
    state.phase = 'game_over';
    state.winnerId = activePlayers[0]?.id || null;
    if (activePlayers[0]) {
      addLog(state, `🏆 Chỉ còn ${activePlayers[0].name} trên bàn — CHIẾN THẮNG!`, 'win');
    }
    return;
  }

  if (state.phase === 'discard' && Object.keys(state.pendingDiscards).length === 0) {
    state.phase = 'robber';
  } else if (state.phase === 'gold_pick' && Object.keys(state.pendingGoldPicks).length === 0) {
    state.phase = 'action';
  }

  const current = getCurrentPlayer(state);
  if (current?.id === playerId) {
    if (state.phase === 'setup_settlement' || state.phase === 'setup_road') {
      advanceSetupStep(state);
    } else {
      state.activeTrade = null;
      state.playedDevCardThisTurn = false;
      state.freeRoadsRemaining = 0;
      state.dice = null;
      advanceTurnToNextActive(state);
      state.turnNumber += 1;
      state.phase = 'roll';
      addLog(state, `➡️ Chuyển lượt sang ${getCurrentPlayer(state).name}!`, 'system');
    }
  }
}

export function autoActTimeout(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.kicked) return;

  if (state.phase === 'discard' && state.pendingDiscards[playerId]) {
    const needed = state.pendingDiscards[playerId];
    const toDiscard = emptyResources();
    let rem = needed;
    const sorted = [...RESOURCES].sort((a, b) => player.resources[b] - player.resources[a]);
    while (rem > 0) {
      for (const r of sorted) {
        if (rem <= 0) break;
        if (player.resources[r] - toDiscard[r] > 0) {
          toDiscard[r] += 1;
          rem -= 1;
        }
      }
    }
    discardCards(state, playerId, toDiscard);
    return;
  }

  if (state.phase === 'gold_pick' && state.pendingGoldPicks[playerId]) {
    const needed = state.pendingGoldPicks[playerId];
    const picks = [];
    for (let i = 0; i < needed; i++) {
      const scarcest = [...RESOURCES].sort((a, b) => player.resources[a] - player.resources[b])[0];
      picks.push(scarcest);
    }
    pickGoldRoll(state, playerId, picks);
    return;
  }

  const current = getCurrentPlayer(state);
  if (current?.id !== playerId) return;

  if (state.phase === 'setup_settlement') {
    const valid = getValidSetupSettlementVertices(state);
    if (valid.length > 0) placeSetupSettlement(state, playerId, valid[0]);
  } else if (state.phase === 'setup_road') {
    const valid = getValidSetupRoadEdges(state, state.lastSetupVertexId);
    if (valid.length > 0) placeSetupRoad(state, playerId, valid[0]);
  } else if (state.phase === 'roll') {
    rollDice(state, playerId);
  } else if (state.phase === 'robber') {
    const candidates = state.board.hexes.filter(
      (h) => h.terrain !== 'sea' && h.id !== state.board.robberHexId
    );
    if (candidates.length > 0) moveRobber(state, playerId, candidates[0].id, null);
  } else if (state.phase === 'road_building') {
    state.freeRoadsRemaining = 0;
    state.phase = 'action';
    endTurn(state, playerId);
  } else if (state.phase === 'action') {
    endTurn(state, playerId);
  }
}

export function sanitizeStateForPlayer(state, viewerId, turnDeadline = null, afkMap = {}) {
  const isGameOver = state.phase === 'game_over';
  const current = getCurrentPlayer(state);

  return {
    mode: state.mode,
    winVP: state.winVP,
    discardLimit: state.discardLimit,
    turnDeadline,
    board: state.board,
    vertexOwners: state.vertexOwners,
    edgeOwners: state.edgeOwners,
    devDeckCount: state.devDeck.length,
    phase: state.phase,
    currentPlayerId: current?.id,
    turnNumber: state.turnNumber,
    dice: state.dice,
    playedDevCardThisTurn: state.playedDevCardThisTurn,
    freeRoadsRemaining: state.freeRoadsRemaining,
    pendingDiscards: state.pendingDiscards,
    pendingGoldPicks: state.pendingGoldPicks,
    activeTrade: state.activeTrade,
    longestRoadOwnerId: state.longestRoadOwnerId,
    longestRoadLength: state.longestRoadLength,
    largestArmyOwnerId: state.largestArmyOwnerId,
    largestArmyCount: state.largestArmyCount,
    winnerId: state.winnerId,
    lastStealEvent: state.lastStealEvent
      ? {
          id: state.lastStealEvent.id,
          thiefId: state.lastStealEvent.thiefId,
          thiefName: state.lastStealEvent.thiefName,
          victimId: state.lastStealEvent.victimId,
          victimName: state.lastStealEvent.victimName,
          resource:
            isGameOver ||
            viewerId === state.lastStealEvent.thiefId ||
            viewerId === state.lastStealEvent.victimId
              ? state.lastStealEvent.resource
              : null,
        }
      : null,
    logs: state.logs,
    privateLogs: state.privateLogs?.[viewerId] || [],
    validPlacements: {
      setupSettlement:
        state.phase === 'setup_settlement' && current?.id === viewerId
          ? getValidSetupSettlementVertices(state)
          : [],
      setupRoad:
        state.phase === 'setup_road' && current?.id === viewerId
          ? getValidSetupRoadEdges(state, state.lastSetupVertexId)
          : [],
      road:
        (state.phase === 'action' || state.phase === 'road_building') && current?.id === viewerId
          ? getValidRoadEdges(state, viewerId)
          : [],
      ship:
        state.phase === 'action' && current?.id === viewerId
          ? getValidShipEdges(state, viewerId)
          : [],
      settlement:
        state.phase === 'action' && current?.id === viewerId
          ? getValidSettlementVertices(state, viewerId)
          : [],
      city:
        state.phase === 'action' && current?.id === viewerId
          ? getValidCityVertices(state, viewerId)
          : [],
      watchtower:
        state.phase === 'action' && current?.id === viewerId
          ? getValidWatchtowerVertices(state, viewerId)
          : [],
      sabotage:
        state.phase === 'action' && current?.id === viewerId
          ? getValidSabotageEdges(state, viewerId)
          : [],
    },
    players: state.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        kicked: Boolean(p.kicked),
        afkStrikes: afkMap[p.id] || 0,
        resourceCount: totalCards(p.resources),
        resources: isSelf || isGameOver ? p.resources : null,
        devCardCount: p.devCards.filter((c) => !c.used).length,
        devCards: isSelf || isGameOver ? p.devCards : null,
        knightsPlayed: p.knightsPlayed,
        goldBonusVP: p.goldBonusVP || 0,
        roadsBuilt: p.roadsBuilt,
        shipsBuilt: p.shipsBuilt || 0,
        settlementsBuilt: p.settlementsBuilt,
        citiesBuilt: p.citiesBuilt,
        longestRoadLength: p.longestRoadLength,
        publicVP: getPlayerPublicVP(state, p),
        totalVP: isSelf || isGameOver ? getPlayerTotalVP(state, p) : null,
        harbors: [...getPlayerHarbors(state, p.id)],
      };
    }),
  };
}
