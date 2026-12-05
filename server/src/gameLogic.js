import { generateBoard, shuffle } from './board.js';
import { BUILD_COSTS, DEV_CARD_POOL, RESOURCES } from './constants.js';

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

function addLog(state, text, type = 'info') {
  state.logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    type,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  });
  if (state.logs.length > 60) state.logs.length = 60;
}

export function createGameState(roomPlayers) {
  const board = generateBoard();
  const players = roomPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isBot: Boolean(p.isBot),
    resources: emptyResources(),
    devCards: [], // { type, boughtTurn }
    knightsPlayed: 0,
    vpCards: 0,
    roadsBuilt: 0,
    settlementsBuilt: 0,
    citiesBuilt: 0,
    longestRoadLength: 0,
  }));

  // Snake draft order: 0..N-1 then N-1..0
  const setupOrder = [
    ...players.map((_, i) => i),
    ...players.map((_, i) => players.length - 1 - i),
  ];

  return {
    board,
    players,
    vertexOwners: {}, // vertexId -> { playerId, type: 'settlement' | 'city' }
    edgeOwners: {},   // edgeId -> { playerId }
    devDeck: shuffle(DEV_CARD_POOL),
    phase: 'setup_settlement', // setup_settlement | setup_road | roll | discard | robber | action | road_building | game_over
    setupOrder,
    setupStep: 0,
    lastSetupVertexId: null,
    currentPlayerIndex: setupOrder[0],
    turnNumber: 1,
    dice: null,
    playedDevCardThisTurn: false,
    freeRoadsRemaining: 0,
    pendingDiscards: {}, // playerId -> count needed
    robberReason: null,  // 'seven' | 'knight'
    activeTrade: null,   // { fromId, offer, request, declinedBy: [] }
    longestRoadOwnerId: null,
    longestRoadLength: 4, // must reach >= 5 to claim
    largestArmyOwnerId: null,
    largestArmyCount: 2,  // must reach >= 3 to claim
    winnerId: null,
    logs: [
      {
        id: 'init',
        text: 'Ván đấu Catan đã bắt đầu! Giai đoạn đặt nhà khởi đầu (2 lượt).',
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
    const v = state.board.vertices[vId];
    return v.adjVertices.every((adjId) => !state.vertexOwners[adjId]);
  });
}

export function getValidSetupRoadEdges(state, vertexId) {
  const v = state.board.vertices[vertexId];
  if (!v) return [];
  return v.adjEdges.filter((eId) => !state.edgeOwners[eId]);
}

export function getValidRoadEdges(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.roadsBuilt >= 15) return [];

  return Object.keys(state.board.edges).filter((eId) => {
    if (state.edgeOwners[eId]) return false;
    const edge = state.board.edges[eId];
    return edge.vertices.some((vId) => {
      const owner = state.vertexOwners[vId];
      if (owner && owner.playerId === playerId) return true;
      if (owner && owner.playerId !== playerId) return false; // blocked by opponent settlement
      const v = state.board.vertices[vId];
      return v.adjEdges.some((adjE) => state.edgeOwners[adjE]?.playerId === playerId);
    });
  });
}

export function getValidSettlementVertices(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.settlementsBuilt >= 5) return [];

  return Object.keys(state.board.vertices).filter((vId) => {
    if (state.vertexOwners[vId]) return false;
    const v = state.board.vertices[vId];
    // Distance rule
    if (v.adjVertices.some((adjId) => state.vertexOwners[adjId])) return false;
    // Must connect to player's own road
    return v.adjEdges.some((eId) => state.edgeOwners[eId]?.playerId === playerId);
  });
}

export function getValidCityVertices(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.citiesBuilt >= 4) return [];
  return Object.keys(state.vertexOwners).filter(
    (vId) => state.vertexOwners[vId].playerId === playerId && state.vertexOwners[vId].type === 'settlement'
  );
}

export function getPlayerHarbors(state, playerId) {
  const harbors = new Set();
  for (const [vId, owner] of Object.entries(state.vertexOwners)) {
    if (owner.playerId === playerId && state.board.vertices[vId].harbor) {
      harbors.add(state.board.vertices[vId].harbor);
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
    // Opponent settlement/city breaks continuous road through this vertex (unless just starting here, which never happens for opponent vertex)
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
  let vp = player.settlementsBuilt * 1 + player.citiesBuilt * 2;
  if (state.longestRoadOwnerId === player.id) vp += 2;
  if (state.largestArmyOwnerId === player.id) vp += 2;
  return vp;
}

export function getPlayerTotalVP(state, player) {
  return getPlayerPublicVP(state, player) + player.vpCards;
}

function updateAwardsAndCheckWin(state) {
  // Update longest road
  for (const p of state.players) {
    p.longestRoadLength = computeLongestRoad(state, p.id);
  }

  // Check if current holder lost or someone beat it
  let bestRoadLen = 4;
  let bestRoadPlayerId = null;

  if (state.longestRoadOwnerId) {
    const holder = getPlayerById(state, state.longestRoadOwnerId);
    if (holder && holder.longestRoadLength >= 5) {
      bestRoadLen = holder.longestRoadLength;
      bestRoadPlayerId = holder.id;
    }
  }

  for (const p of state.players) {
    if (p.longestRoadLength >= 5 && p.longestRoadLength > bestRoadLen) {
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

  // Check largest army
  for (const p of state.players) {
    if (p.knightsPlayed >= 3 && p.knightsPlayed > state.largestArmyCount) {
      state.largestArmyCount = p.knightsPlayed;
      state.largestArmyOwnerId = p.id;
      addLog(state, `${p.name} giành danh hiệu Đội Quân Lớn Nhất (${p.knightsPlayed} Hiệp sĩ, +2 ĐCT)!`, 'award');
    }
  }

  // Check win condition (current player on their turn)
  const current = getCurrentPlayer(state);
  if (getPlayerTotalVP(state, current) >= 10) {
    state.phase = 'game_over';
    state.winnerId = current.id;
    addLog(state, `🏆 ${current.name} đã đạt ${getPlayerTotalVP(state, current)} điểm chiến thắng và CHIẾN THẮNG!`, 'win');
  }
}

export function placeSetupSettlement(state, playerId, vertexId) {
  if (state.phase !== 'setup_settlement') return { error: 'Không phải lúc đặt nhà khởi đầu.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };

  const valid = getValidSetupSettlementVertices(state);
  if (!valid.includes(vertexId)) return { error: 'Vị trí đặt nhà không hợp lệ.' };

  state.vertexOwners[vertexId] = { playerId, type: 'settlement' };
  current.settlementsBuilt += 1;
  state.lastSetupVertexId = vertexId;

  // Second round grants starting resources from adjacent hexes
  const isSecondRound = state.setupStep >= state.players.length;
  if (isSecondRound) {
    const v = state.board.vertices[vertexId];
    const gained = [];
    for (const hId of v.adjHexes) {
      const hex = state.board.hexes.find((h) => h.id === hId);
      if (hex && hex.resource) {
        current.resources[hex.resource] += 1;
        gained.push(hex.resource);
      }
    }
    addLog(state, `${current.name} đặt nhà thứ 2 và nhận tài nguyên khởi đầu.`, 'build');
  } else {
    addLog(state, `${current.name} đặt nhà khởi đầu thứ 1.`, 'build');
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

  state.edgeOwners[edgeId] = { playerId };
  current.roadsBuilt += 1;
  addLog(state, `${current.name} đặt đường khởi đầu.`, 'build');

  state.setupStep += 1;
  if (state.setupStep >= state.setupOrder.length) {
    state.currentPlayerIndex = 0;
    state.phase = 'roll';
    addLog(state, `Hoàn tất khởi đầu! Lượt của ${state.players[0].name} — hãy tung xúc xắc.`, 'system');
  } else {
    state.currentPlayerIndex = state.setupOrder[state.setupStep];
    state.phase = 'setup_settlement';
  }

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
      const count = totalCards(p.resources);
      if (count > 7) {
        pending[p.id] = Math.floor(count / 2);
      }
    }
    state.pendingDiscards = pending;
    state.robberReason = 'seven';
    if (Object.keys(pending).length > 0) {
      state.phase = 'discard';
      addLog(state, `Ra số 7! Người chơi có trên 7 lá bài phải bỏ một nửa.`, 'robber');
    } else {
      state.phase = 'robber';
      addLog(state, `Ra số 7! ${current.name} hãy di chuyển Tên Cướp.`, 'robber');
    }
    return { ok: true };
  }

  // Distribute resources
  const matchingHexes = state.board.hexes.filter(
    (h) => h.number === sum && h.id !== state.board.robberHexId && h.resource
  );

  const gainsByPlayer = {};
  for (const hex of matchingHexes) {
    for (const vId of hex.vertices) {
      const owner = state.vertexOwners[vId];
      if (!owner) continue;
      const amount = owner.type === 'city' ? 2 : 1;
      const p = getPlayerById(state, owner.playerId);
      p.resources[hex.resource] += amount;
      gainsByPlayer[p.id] = gainsByPlayer[p.id] || [];
      gainsByPlayer[p.id].push(`${amount} ${hex.resource}`);
    }
  }

  const summary = Object.entries(gainsByPlayer)
    .map(([pId, list]) => `${getPlayerById(state, pId).name} (+${list.join(', ')})`)
    .join('; ');
  if (summary) {
    addLog(state, `Thu hoạch: ${summary}.`, 'resource');
  } else {
    addLog(state, `Không có ai nhận tài nguyên ở lượt tung này.`, 'resource');
  }

  state.phase = 'action';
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

  if (Object.keys(state.pendingDiscards).length === 0) {
    state.phase = 'robber';
    addLog(state, `${getCurrentPlayer(state).name} hãy di chuyển Tên Cướp.`, 'robber');
  }
  return { ok: true };
}

export function getRobberTargets(state, hexId, moverId) {
  const hex = state.board.hexes.find((h) => h.id === hexId);
  if (!hex) return [];
  const targetIds = new Set();
  for (const vId of hex.vertices) {
    const owner = state.vertexOwners[vId];
    if (owner && owner.playerId !== moverId) {
      const p = getPlayerById(state, owner.playerId);
      if (totalCards(p.resources) > 0) targetIds.add(p.id);
    }
  }
  return [...targetIds];
}

export function moveRobber(state, playerId, hexId, stealFromPlayerId = null) {
  if (state.phase !== 'robber') return { error: 'Không phải lúc di chuyển Tên Cướp.' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { error: 'Chưa tới lượt bạn.' };
  if (hexId === state.board.robberHexId) return { error: 'Phải đặt Tên Cướp sang ô khác.' };

  const hex = state.board.hexes.find((h) => h.id === hexId);
  if (!hex) return { error: 'Ô không tồn tại.' };

  state.board.robberHexId = hexId;
  const targets = getRobberTargets(state, hexId, playerId);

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
      addLog(state, `🏴‍☠️ ${current.name} đặt Tên Cướp và cướp 1 lá từ ${victim.name}.`, 'robber');
    }
  } else {
    addLog(state, `🏴‍☠️ ${current.name} di chuyển Tên Cướp.`, 'robber');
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
  state.edgeOwners[edgeId] = { playerId };
  current.roadsBuilt += 1;
  addLog(state, `🛣️ ${current.name} xây 1 con đường.`, 'build');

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
  addLog(state, `🏠 ${current.name} xây 1 Nhà mới!`, 'build');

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
    updateAwardsAndCheckWin(state);
  } else {
    current.devCards.push({ type, boughtTurn: state.turnNumber, used: false });
    addLog(state, `🃏 ${current.name} mua 1 Thẻ Phát Triển.`, 'dev');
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
    addLog(state, `🌾 ${current.name} dùng thẻ Mùa Bội Thu, nhận ${r1} & ${r2}.`, 'dev');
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
      if (p.id === playerId) continue;
      const amt = p.resources[resource] || 0;
      p.resources[resource] = 0;
      stolenTotal += amt;
    }
    current.resources[resource] += stolenTotal;
    addLog(state, `💰 ${current.name} dùng thẻ Độc Quyền (${resource}), thu được ${stolenTotal} lá!`, 'dev');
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
  addLog(state, `⚓ ${current.name} đổi ${rate} ${giveResource} lấy 1 ${receiveResource}.`, 'trade');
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
  if (!responder || !proposer) return { error: 'Người chơi không hợp lệ.' };

  if (!accept) {
    if (!trade.declinedBy.includes(playerId)) trade.declinedBy.push(playerId);
    if (trade.declinedBy.length >= state.players.length - 1) {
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
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  state.phase = 'roll';

  const next = getCurrentPlayer(state);
  addLog(state, `➡️ Hết lượt. Đến lượt của ${next.name}!`, 'system');
  return { ok: true };
}

export function sanitizeStateForPlayer(state, viewerId) {
  const isGameOver = state.phase === 'game_over';
  const current = getCurrentPlayer(state);

  return {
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
      settlement:
        state.phase === 'action' && current?.id === viewerId
          ? getValidSettlementVertices(state, viewerId)
          : [],
      city:
        state.phase === 'action' && current?.id === viewerId
          ? getValidCityVertices(state, viewerId)
          : [],
    },
    players: state.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        resourceCount: totalCards(p.resources),
        resources: isSelf || isGameOver ? p.resources : null,
        devCardCount: p.devCards.filter((c) => !c.used).length,
        devCards: isSelf || isGameOver ? p.devCards : null,
        knightsPlayed: p.knightsPlayed,
        roadsBuilt: p.roadsBuilt,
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
