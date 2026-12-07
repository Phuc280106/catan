import { BUILD_COSTS, PIP_VALUES, RESOURCES } from './constants.js';
import {
  bankTrade,
  buildCity,
  buildRoad,
  buildSettlement,
  buildShip,
  buyDevCard,
  claimGoldResource,
  discardCards,
  endTurn,
  getBankTradeRate,
  getCurrentPlayer,
  getRobberTargets,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  getValidSetupRoadEdges,
  getValidSetupSettlementVertices,
  getValidShipEdges,
  moveRobber,
  pickGoldRoll,
  placeSetupRoad,
  placeSetupSettlement,
  playDevCard,
  respondTrade,
  rollDice,
} from './gameLogic.js';

function scoreVertex(state, vId) {
  const v = state.board.vertices[vId];
  let score = 0;
  const seenResources = new Set();
  for (const hId of v.adjHexes) {
    const hex = state.board.hexes.find((h) => h.id === hId);
    if (!hex || !hex.number) continue;
    score += PIP_VALUES[hex.number] || 0;
    if (hex.resource && !seenResources.has(hex.resource)) {
      seenResources.add(hex.resource);
      score += 1.5; // Diversity bonus
    }
  }
  if (v.harbor) score += 0.8;
  return score;
}

function canAfford(player, cost) {
  return Object.entries(cost).every(([r, amt]) => (player.resources[r] || 0) >= amt);
}

export function stepBots(state) {
  if (!state || state.phase === 'game_over') return false;

  // 1. Handle bot discards
  if (state.phase === 'discard') {
    for (const [pId, count] of Object.entries(state.pendingDiscards)) {
      const p = state.players.find((pl) => pl.id === pId);
      if (p?.isBot) {
        const toDiscard = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
        let remaining = count;
        // Discard from highest stacks first
        const sorted = [...RESOURCES].sort((a, b) => p.resources[b] - p.resources[a]);
        while (remaining > 0) {
          for (const r of sorted) {
            if (remaining <= 0) break;
            if (p.resources[r] - toDiscard[r] > 0) {
              toDiscard[r] += 1;
              remaining -= 1;
            }
          }
        }
        discardCards(state, pId, toDiscard);
        return true;
      }
    }
    return false;
  }

  // 1b. Handle bot gold roll picks
  if (state.phase === 'gold_pick') {
    for (const [pId, count] of Object.entries(state.pendingGoldPicks || {})) {
      const p = state.players.find((pl) => pl.id === pId);
      if (p?.isBot) {
        const picks = [];
        for (let i = 0; i < count; i++) {
          const scarcest = [...RESOURCES].sort((a, b) => p.resources[a] - p.resources[b])[0];
          picks.push(scarcest);
        }
        pickGoldRoll(state, pId, picks);
        return true;
      }
    }
    return false;
  }

  // 2. Handle bot response to active player trade
  if (state.activeTrade) {
    const trade = state.activeTrade;
    for (const p of state.players) {
      if (!p.isBot || p.id === trade.fromId || trade.declinedBy.includes(p.id)) continue;
      const canGive = RESOURCES.every((r) => p.resources[r] >= (trade.request[r] || 0));
      const offerSum = RESOURCES.reduce((s, r) => s + (trade.offer[r] || 0), 0);
      const reqSum = RESOURCES.reduce((s, r) => s + (trade.request[r] || 0), 0);
      // Accept if bot gets >= what it gives and can afford it
      const accept = canGive && offerSum >= reqSum;
      respondTrade(state, p.id, accept);
      return true;
    }
  }

  const current = getCurrentPlayer(state);
  if (!current?.isBot) return false;

  // 3. Setup settlement
  if (state.phase === 'setup_settlement') {
    const valid = getValidSetupSettlementVertices(state);
    valid.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
    if (valid.length > 0) {
      placeSetupSettlement(state, current.id, valid[0]);
      return true;
    }
  }

  // 4. Setup road
  if (state.phase === 'setup_road') {
    const valid = getValidSetupRoadEdges(state, state.lastSetupVertexId);
    if (valid.length > 0) {
      const pick = valid[Math.floor(Math.random() * valid.length)];
      placeSetupRoad(state, current.id, pick);
      return true;
    }
  }

  // 5. Roll dice (or play knight before rolling if robber is on bot's hex)
  if (state.phase === 'roll') {
    rollDice(state, current.id);
    return true;
  }

  // 6. Move robber (land hex only for bots)
  if (state.phase === 'robber') {
    const candidates = state.board.hexes.filter(
      (h) => h.terrain !== 'sea' && h.id !== state.board.robberHexId
    );
    let bestHex = candidates[0];
    let bestScore = -999;

    for (const hex of candidates) {
      let s = 0;
      let hasSelf = false;
      for (const vId of hex.vertices) {
        const owner = state.vertexOwners[vId];
        if (!owner) continue;
        if (owner.playerId === current.id) hasSelf = true;
        else s += (PIP_VALUES[hex.number] || 1) * (owner.type === 'city' ? 2 : 1);
      }
      if (hasSelf) s -= 20;
      if (s > bestScore) {
        bestScore = s;
        bestHex = hex;
      }
    }

    const targets = getRobberTargets(state, bestHex.id, current.id);
    moveRobber(state, current.id, bestHex.id, targets[0] || null);
    return true;
  }

  // 7. Free road building
  if (state.phase === 'road_building') {
    const valid = getValidRoadEdges(state, current.id);
    if (valid.length > 0) {
      buildRoad(state, current.id, valid[0]);
      return true;
    }
  }

  // 8. Action phase: Gold Claim > City > Settlement > Ship > Dev Card > Road > Bank Trade > End Turn
  if (state.phase === 'action') {
    if (current.goldBonusVP > 0 && !state.usedGoldPickThisTurn) {
      const scarcest = [...RESOURCES].sort((a, b) => current.resources[a] - current.resources[b])[0];
      claimGoldResource(state, current.id, scarcest);
      return true;
    }

    const citySpots = getValidCityVertices(state, current.id);
    if (citySpots.length > 0 && canAfford(current, BUILD_COSTS.city)) {
      citySpots.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
      buildCity(state, current.id, citySpots[0]);
      return true;
    }

    const settlementSpots = getValidSettlementVertices(state, current.id);
    if (settlementSpots.length > 0 && canAfford(current, BUILD_COSTS.settlement)) {
      settlementSpots.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
      buildSettlement(state, current.id, settlementSpots[0]);
      return true;
    }

    if (state.devDeck.length > 0 && canAfford(current, BUILD_COSTS.devCard) && Math.random() < 0.65) {
      buyDevCard(state, current.id);
      return true;
    }

    const shipSpots = getValidShipEdges(state, current.id);
    if (shipSpots.length > 0 && canAfford(current, BUILD_COSTS.ship) && current.shipsBuilt < 8 && Math.random() < 0.7) {
      buildShip(state, current.id, shipSpots[0]);
      return true;
    }

    const roadSpots = getValidRoadEdges(state, current.id);
    if (roadSpots.length > 0 && canAfford(current, BUILD_COSTS.road) && current.roadsBuilt < 11) {
      buildRoad(state, current.id, roadSpots[Math.floor(Math.random() * roadSpots.length)]);
      return true;
    }

    // Play knight if available and hasn't played dev card yet
    if (!state.playedDevCardThisTurn) {
      const knight = current.devCards.find(
        (c) => c.type === 'knight' && !c.used && c.boughtTurn < state.turnNumber
      );
      if (knight) {
        playDevCard(state, current.id, 'knight');
        return true;
      }
    }

    // Bank trade excess resource for needed resource
    for (const give of RESOURCES) {
      const rate = getBankTradeRate(state, current.id, give);
      if (current.resources[give] >= rate + 1) {
        const scarcest = [...RESOURCES].sort((a, b) => current.resources[a] - current.resources[b])[0];
        if (scarcest !== give) {
          bankTrade(state, current.id, give, scarcest);
          return true;
        }
      }
    }

    endTurn(state, current.id);
    return true;
  }

  return false;
}
