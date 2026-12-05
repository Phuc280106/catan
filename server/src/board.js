import { HARBOR_POOL, NUMBER_TOKENS, TILE_POOL, TILE_TO_RESOURCE } from './constants.js';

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

function generateAxialCoords() {
  const coords = [];
  for (let r = -2; r <= 2; r++) {
    for (let q = -2; q <= 2; q++) {
      if (Math.abs(q + r) <= 2) {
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

function assignValidNumbers(hexes) {
  const nonDesertIndices = hexes
    .map((h, idx) => (h.terrain !== 'desert' ? idx : -1))
    .filter((idx) => idx !== -1);

  for (let attempt = 0; attempt < 200; attempt++) {
    const nums = shuffle(NUMBER_TOKENS);
    const candidate = new Map();
    nonDesertIndices.forEach((hexIdx, i) => {
      candidate.set(hexIdx, nums[i]);
    });

    let valid = true;
    for (let i = 0; i < nonDesertIndices.length && valid; i++) {
      const idxA = nonDesertIndices[i];
      const numA = candidate.get(idxA);
      if (numA !== 6 && numA !== 8) continue;

      for (let j = i + 1; j < nonDesertIndices.length; j++) {
        const idxB = nonDesertIndices[j];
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

  // Fallback if random attempts didn't separate 6/8
  const nums = shuffle(NUMBER_TOKENS);
  nonDesertIndices.forEach((idx, i) => {
    hexes[idx].number = nums[i];
  });
}

export function generateBoard() {
  const coords = generateAxialCoords();
  const terrains = shuffle(TILE_POOL);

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
      resource: TILE_TO_RESOURCE[terrain],
      number: null,
      vertices: hexVertexIds,
      edges: hexEdgeIds,
    };
  });

  assignValidNumbers(hexes);

  // Place 9 harbors evenly around perimeter edges (edges with only 1 adjacent hex)
  const perimeterEdges = Object.values(edges)
    .filter((e) => e.adjHexes.length === 1)
    .map((e) => ({
      edge: e,
      angle: Math.atan2(e.y, e.x),
    }))
    .sort((a, b) => a.angle - b.angle);

  const harborTypes = shuffle(HARBOR_POOL);
  const harbors = [];
  const step = perimeterEdges.length / 9;

  for (let i = 0; i < 9; i++) {
    const idx = Math.floor(i * step + 1) % perimeterEdges.length;
    const { edge } = perimeterEdges[idx];
    const type = harborTypes[i];

    // Outward normal from center (0, 0)
    const len = Math.hypot(edge.x, edge.y) || 1;
    const nx = edge.x / len;
    const ny = edge.y / len;

    const harbor = {
      id: `p${i}`,
      type,
      edgeId: edge.id,
      vertices: edge.vertices,
      x: Number((edge.x + nx * 28).toFixed(2)),
      y: Number((edge.y + ny * 28).toFixed(2)),
      edgeX: edge.x,
      edgeY: edge.y,
    };
    harbors.push(harbor);

    vertices[edge.vertices[0]].harbor = type;
    vertices[edge.vertices[1]].harbor = type;
  }

  const desertHex = hexes.find((h) => h.terrain === 'desert');

  return {
    hexSize: HEX_SIZE,
    hexes,
    vertices,
    edges,
    harbors,
    robberHexId: desertHex.id,
  };
}
