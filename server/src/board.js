import {
  HARBOR_POOL,
  HARBOR_POOL_EXPANDED,
  NUMBER_TOKENS,
  TILE_POOL,
  TILE_TO_RESOURCE,
} from './constants.js';

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const HEX_SIZE = 62;
const SQRT3 = Math.sqrt(3);

function hexToPixel(q, r) {
  const x = HEX_SIZE * SQRT3 * (q + r / 2);
  const y = HEX_SIZE * 1.5 * r;
  return { x, y };
}

function getHexCorners(cx, cy) {
  const corners = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({
      x: cx + HEX_SIZE * Math.cos(angle),
      y: cy + HEX_SIZE * Math.sin(angle),
    });
  }
  return corners;
}

function generateAxialCoords(radius) {
  const coords = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      if (Math.abs(q + r) <= radius) {
        coords.push({ q, r });
      }
    }
  }
  return coords;
}

function areHexesAdjacent(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = (-a.q - a.r) - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

function assignValidNumbers(hexes, tokenPool) {
  const numberedIndices = hexes
    .map((h, idx) => (h.terrain !== 'desert' && h.terrain !== 'sea' ? idx : -1))
    .filter((idx) => idx !== -1);

  for (let attempt = 0; attempt < 250; attempt++) {
    const nums = shuffle(tokenPool);
    const candidate = new Map();
    numberedIndices.forEach((hexIdx, i) => {
      candidate.set(hexIdx, nums[i]);
    });

    let valid = true;
    for (let i = 0; i < numberedIndices.length && valid; i++) {
      const idxA = numberedIndices[i];
      const numA = candidate.get(idxA);
      if (numA !== 6 && numA !== 8) continue;

      for (let j = i + 1; j < numberedIndices.length; j++) {
        const idxB = numberedIndices[j];
        const numB = candidate.get(idxB);
        if ((numB === 6 || numB === 8) && areHexesAdjacent(hexes[idxA], hexes[idxB])) {
          valid = false;
          break;
        }
      }
    }

    if (valid) {
      for (const [idx, num] of candidate.entries()) {
        hexes[idx].number = num;
      }
      return;
    }
  }

  const nums = shuffle(tokenPool);
  numberedIndices.forEach((idx, i) => {
    hexes[idx].number = nums[i];
  });
}

function assignTerrains(coords, mode) {
  if (mode !== 'seafarers') {
    return shuffle(TILE_POOL);
  }

  // 37-hex Seafarers archipelago:
  // 3 Gold Mines at outer corners, separated from main island by Sea channels
  const goldCoords = new Set(['3,-3', '-3,0', '0,3']);
  const seaCoords = new Set([
    // Ring 2 sea inlets blocking direct land access to Gold Mines
    '2,-2', '-2,0', '0,2',
    // Ring 3 sea buffers around the 3 Gold Mines
    '3,-2', '2,-3', '-3,1', '-2,-1', '1,2', '-1,3',
    // 3 extra sea channels around the outer ring for naval routes
    '3,0', '0,-3', '-3,3',
  ]);

  // Remaining 22 hexes = 21 resource hexes + 1 desert
  const landPool = shuffle([
    'forest', 'forest', 'forest', 'forest', 'forest',
    'hills', 'hills', 'hills', 'hills',
    'pasture', 'pasture', 'pasture', 'pasture', 'pasture',
    'fields', 'fields', 'fields', 'fields',
    'mountains', 'mountains', 'mountains',
    'desert',
  ]);

  let landIdx = 0;
  return coords.map(({ q, r }) => {
    const key = `${q},${r}`;
    if (goldCoords.has(key)) return 'gold';
    if (seaCoords.has(key)) return 'sea';
    return landPool[landIdx++];
  });
}

export function generateBoard(mode = 'standard') {
  const isSeafarers = mode === 'seafarers';
  const radius = isSeafarers ? 3 : 2;
  const coords = generateAxialCoords(radius);
  const terrains = assignTerrains(coords, mode);

  const vertexMap = new Map();
  const vertices = {};
  const edgeMap = new Map();
  const edges = {};

  let vCounter = 0;
  let eCounter = 0;

  const hexes = coords.map((coord, idx) => {
    const terrain = terrains[idx];
    const { x, y } = hexToPixel(coord.q, coord.r);
    const corners = getHexCorners(x, y);
    const hexId = `h${idx}`;

    const hexVertexIds = corners.map((c) => {
      const key = `${Math.round(c.x * 10)},${Math.round(c.y * 10)}`;
      if (!vertexMap.has(key)) {
        const id = `v${vCounter++}`;
        vertexMap.set(key, id);
        vertices[id] = {
          id,
          x: Number(c.x.toFixed(2)),
          y: Number(c.y.toFixed(2)),
          adjHexes: [],
          adjVertices: [],
          adjEdges: [],
          harbor: null,
          harborSeaHexId: null,
        };
      }
      const vId = vertexMap.get(key);
      if (!vertices[vId].adjHexes.includes(hexId)) {
        vertices[vId].adjHexes.push(hexId);
      }
      return vId;
    });

    const hexEdgeIds = [];
    for (let i = 0; i < 6; i++) {
      const vA = hexVertexIds[i];
      const vB = hexVertexIds[(i + 1) % 6];
      const eKey = vA < vB ? `${vA}-${vB}` : `${vB}-${vA}`;
      if (!edgeMap.has(eKey)) {
        const id = `e${eCounter++}`;
        edgeMap.set(eKey, id);
        edges[id] = {
          id,
          vertices: [vA, vB],
          adjHexes: [],
          x: Number(((vertices[vA].x + vertices[vB].x) / 2).toFixed(2)),
          y: Number(((vertices[vA].y + vertices[vB].y) / 2).toFixed(2)),
        };

        if (!vertices[vA].adjVertices.includes(vB)) vertices[vA].adjVertices.push(vB);
        if (!vertices[vB].adjVertices.includes(vA)) vertices[vB].adjVertices.push(vA);
        if (!vertices[vA].adjEdges.includes(id)) vertices[vA].adjEdges.push(id);
        if (!vertices[vB].adjEdges.includes(id)) vertices[vB].adjEdges.push(id);
      }
      const eId = edgeMap.get(eKey);
      if (!edges[eId].adjHexes.includes(hexId)) {
        edges[eId].adjHexes.push(hexId);
      }
      hexEdgeIds.push(eId);
    }

    return {
      id: hexId,
      q: coord.q,
      r: coord.r,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      terrain,
      resource: TILE_TO_RESOURCE[terrain] ?? null,
      number: null,
      vertices: hexVertexIds,
      edges: hexEdgeIds,
    };
  });

  const hexById = Object.fromEntries(hexes.map((h) => [h.id, h]));

  if (isSeafarers) {
    // 24 numbered hexes (21 resource + 3 gold)
    const seafarerTokens = [
      2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6,
      8, 8, 8, 9, 9, 9, 10, 10, 11, 11, 12, 12,
    ];
    assignValidNumbers(hexes, seafarerTokens);
  } else {
    assignValidNumbers(hexes, NUMBER_TOKENS);
  }

  // Place harbors
  let candidateEdges;
  if (isSeafarers) {
    // Coastal edges between a non-gold land hex and a sea/outer perimeter
    candidateEdges = Object.values(edges).filter((e) => {
      const hList = e.adjHexes.map((id) => hexById[id]);
      const hasLand = hList.some((h) => h.terrain !== 'sea' && h.terrain !== 'gold');
      const hasSeaOrOutside = hList.length === 1 || hList.some((h) => h.terrain === 'sea');
      return hasLand && hasSeaOrOutside;
    });
  } else {
    candidateEdges = Object.values(edges).filter((e) => e.adjHexes.length === 1);
  }

  const sortedCandidates = candidateEdges
    .map((e) => ({ edge: e, angle: Math.atan2(e.y, e.x) }))
    .sort((a, b) => a.angle - b.angle);

  const harborPool = isSeafarers ? HARBOR_POOL_EXPANDED : HARBOR_POOL;
  const harborTypes = shuffle(harborPool);
  const harbors = [];
  const step = sortedCandidates.length / harborTypes.length;

  for (let i = 0; i < harborTypes.length; i++) {
    const idx = Math.floor(i * step + 1) % sortedCandidates.length;
    const { edge } = sortedCandidates[idx];
    const type = harborTypes[i];

    // Find outward or sea-facing direction
    const seaHexId = edge.adjHexes.find((id) => hexById[id].terrain === 'sea') || null;
    let badgeX;
    let badgeY;
    if (seaHexId) {
      const seaHex = hexById[seaHexId];
      const dx = seaHex.x - edge.x;
      const dy = seaHex.y - edge.y;
      const dLen = Math.hypot(dx, dy) || 1;
      badgeX = edge.x + (dx / dLen) * 24;
      badgeY = edge.y + (dy / dLen) * 24;
    } else {
      const len = Math.hypot(edge.x, edge.y) || 1;
      badgeX = edge.x + (edge.x / len) * 28;
      badgeY = edge.y + (edge.y / len) * 28;
    }

    const harbor = {
      id: `p${i}`,
      type,
      edgeId: edge.id,
      vertices: edge.vertices,
      seaHexId,
      x: Number(badgeX.toFixed(2)),
      y: Number(badgeY.toFixed(2)),
      edgeX: edge.x,
      edgeY: edge.y,
    };
    harbors.push(harbor);

    vertices[edge.vertices[0]].harbor = type;
    vertices[edge.vertices[0]].harborSeaHexId = seaHexId;
    vertices[edge.vertices[1]].harbor = type;
    vertices[edge.vertices[1]].harborSeaHexId = seaHexId;
  }

  const desertHex = hexes.find((h) => h.terrain === 'desert') || hexes[0];
  const firstSeaHex = hexes.find((h) => h.terrain === 'sea') || null;

  return {
    mode,
    radius,
    hexSize: HEX_SIZE,
    hexes,
    vertices,
    edges,
    harbors,
    robberHexId: desertHex.id,
    pirateHexId: firstSeaHex ? firstSeaHex.id : null,
  };
}
