import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PIP_DOTS, RESOURCE_META } from '../constants.js';

const SCALE = 0.05; // 62px hexSize -> 3.1 world units
const HEX_R = 2.98;
const HEX_H = 0.55;
const HEX_TOP_Y = HEX_H / 2;

const TERRAIN_COLORS = {
  forest: 0x166534,
  hills: 0xc2410c,
  pasture: 0x65a30d,
  fields: 0xeab308,
  mountains: 0x64748b,
  desert: 0xe7c68b,
};

function makeNumberTexture(num, isProducing) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isProducing ? '#fef08a' : '#fefce8';
  ctx.beginPath();
  ctx.arc(80, 80, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isProducing ? '#d97706' : '#92400e';
  ctx.lineWidth = 8;
  ctx.stroke();

  const isHot = num === 6 || num === 8;
  ctx.fillStyle = isHot ? '#dc2626' : '#0f172a';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 80, 70);

  const dots = '•'.repeat(PIP_DOTS[num] || 0);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(dots, 80, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHarborTexture(type) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const isGeneric = type === '3:1';
  const meta = !isGeneric ? RESOURCE_META[type] : null;

  ctx.fillStyle = isGeneric ? '#fef3c7' : meta.bg;
  ctx.beginPath();
  ctx.arc(80, 80, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#451a03';
  ctx.font = `bold ${isGeneric ? 48 : 38}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isGeneric ? '3:1' : '2:1', 80, isGeneric ? 80 : 54);

  if (!isGeneric) {
    ctx.font = '46px sans-serif';
    ctx.fillText(meta.emoji, 80, 108);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTerrainProps(terrain) {
  const group = new THREE.Group();

  if (terrain === 'forest') {
    const positions = [
      [-0.95, -0.75, 1.0],
      [0.95, -0.7, 0.9],
      [0, -1.15, 1.15],
      [-1.15, 0.55, 0.8],
      [1.1, 0.55, 0.85],
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.9 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7, flatShading: true });

    positions.forEach(([px, pz, s]) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.45, 6), trunkMat);
      trunk.position.y = 0.22;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.85, 6), leafMat1);
      c1.position.y = 0.72;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 6), leafMat2);
      c2.position.y = 1.12;
      c2.castShadow = true;
      tree.add(trunk, c1, c2);
      tree.position.set(px, 0, pz);
      tree.scale.setScalar(s);
      group.add(tree);
    });
  } else if (terrain === 'hills') {
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85, flatShading: true });
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
    const h1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.95, 7), hillMat);
    h1.position.set(-0.7, 0.45, -0.7);
    h1.castShadow = true;
    const h2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.8, 7), hillMat);
    h2.position.set(0.85, 0.38, -0.5);
    h2.castShadow = true;
    group.add(h1, h2);

    // Stacked bricks
    [
      [-0.25, 0.14, 0.3],
      [0.25, 0.14, 0.3],
      [0, 0.38, 0.3],
    ].forEach(([bx, by, bz]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.25), brickMat);
      b.position.set(bx, by - 0.02, bz - 1.1);
      b.castShadow = true;
      group.add(b);
    });
  } else if (terrain === 'pasture') {
    const woolMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    [
      [-0.85, -0.65, 0.4],
      [0.85, -0.75, -0.5],
      [0.15, -1.1, 1.2],
    ].forEach(([sx, sz, rot]) => {
      const sheep = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), woolMat);
      body.scale.set(1.25, 0.95, 1);
      body.position.y = 0.28;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), headMat);
      head.position.set(0.34, 0.36, 0);
      sheep.add(body, head);
      sheep.position.set(sx, 0, sz);
      sheep.rotation.y = rot;
      group.add(sheep);
    });
  } else if (terrain === 'fields') {
    const stalkMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55 });
    for (let i = -3; i <= 3; i++) {
      for (let j = -1; j <= 1; j++) {
        if (Math.abs(i) === 3 && j !== 0) continue;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 5), stalkMat);
        stalk.position.set(i * 0.42, 0.26, -0.75 + j * 0.45);
        stalk.castShadow = true;
        group.add(stalk);
      }
    }
  } else if (terrain === 'mountains') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, flatShading: true });
    [
      [0, -0.65, 1.15, 1.75],
      [-0.95, -0.3, 0.85, 1.25],
      [0.95, -0.25, 0.9, 1.3],
    ].forEach(([mx, mz, r, h]) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rockMat);
      peak.position.set(mx, h / 2, mz);
      peak.castShadow = true;
      peak.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 6), snowMat);
      cap.position.set(mx, h * 0.8, mz);
      group.add(peak, cap);
    });
  } else if (terrain === 'desert') {
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.9, 8), cactusMat);
    trunk.position.set(0, 0.45, -0.5);
    trunk.castShadow = true;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 7), cactusMat);
    armL.position.set(-0.22, 0.55, -0.5);
    armL.rotation.z = Math.PI / 3;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.38, 7), cactusMat);
    armR.position.set(0.22, 0.62, -0.5);
    armR.rotation.z = -Math.PI / 3;
    group.add(trunk, armL, armR);
  }

  return group;
}

function createSettlementMesh(colorHex) {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), wallMat);
  base.position.y = 0.22;
  base.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.38, 4), roofMat);
  roof.position.y = 0.62;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(base, roof);
  return g;
}

function createCityMesh(colorHex) {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.65 });
  const keep = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.62), wallMat);
  keep.position.y = 0.29;
  keep.castShadow = true;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.95, 8), wallMat);
  tower.position.set(-0.18, 0.47, 0);
  tower.castShadow = true;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 8), goldMat);
  spire.position.set(-0.18, 1.15, 0);
  spire.castShadow = true;
  g.add(keep, tower, spire);
  return g;
}

function createSailboatMesh(sailColor, accentColor) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const sailMat = new THREE.MeshStandardMaterial({ color: sailColor, roughness: 0.5, side: THREE.DoubleSide });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
  const flagMat = new THREE.MeshStandardMaterial({ color: accentColor });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.42), hullMat);
  hull.position.y = 0.12;
  hull.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.1, 6), mastMat);
  mast.position.y = 0.65;
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 3), sailMat);
  sail.position.set(0.05, 0.72, 0);
  sail.scale.set(1, 1, 0.2);
  sail.castShadow = true;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), flagMat);
  flag.position.set(0.12, 1.18, 0);
  g.add(hull, mast, sail, flag);
  return g;
}

export default function Board3D({
  state,
  playerId,
  buildMode,
  onPlaceSetupSettlement,
  onPlaceSetupRoad,
  onBuildRoad,
  onBuildSettlement,
  onBuildCity,
  onSelectRobberHex,
}) {
  const mountRef = useRef(null);
  const sceneRefs = useRef(null);
  const callbacksRef = useRef({});

  callbacksRef.current = {
    state,
    playerId,
    buildMode,
    onPlaceSetupSettlement,
    onPlaceSetupRoad,
    onBuildRoad,
    onBuildSettlement,
    onBuildCity,
    onSelectRobberHex,
  };

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x072c49);
    scene.fog = new THREE.FogExp2(0x072c49, 0.012);

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 200);
    camera.position.set(0, 23, 21);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 12;
    controls.maxDistance = 44;
    controls.target.set(0, 0, 0);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x0c4a6e, 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    dirLight.position.set(16, 28, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 70;
    const d = 22;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Shimmering Ocean
    const oceanGeo = new THREE.PlaneGeometry(140, 140, 40, 40);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.22,
      metalness: 0.35,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.15;
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Bling-Bling Sparkle Particles floating gently above island
    const sparkCount = 90;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 32;
      sparkPos[i * 3 + 1] = 0.8 + Math.random() * 6;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
    });
    const sparkles = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkles);

    const boardGroup = new THREE.Group();
    const dynamicGroup = new THREE.Group();
    const shipsGroup = new THREE.Group();
    scene.add(boardGroup, dynamicGroup, shipsGroup);

    const interactables = [];
    const pulseTargets = [];

    sceneRefs.current = {
      scene,
      camera,
      controls,
      renderer,
      boardGroup,
      dynamicGroup,
      shipsGroup,
      interactables,
      pulseTargets,
    };

    // Raycaster click vs drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = null;

    function onPointerDown(e) {
      downPos = { x: e.clientX, y: e.clientY };
    }

    function onPointerUp(e) {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 8) return; // Was a drag/orbit

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, true);
      if (hits.length === 0) return;

      let obj = hits[0].object;
      while (obj && !obj.userData?.actionType) obj = obj.parent;
      if (!obj?.userData?.actionType) return;

      const cb = callbacksRef.current;
      const { actionType, id } = obj.userData;
      if (actionType === 'setup_settlement') cb.onPlaceSetupSettlement(id);
      else if (actionType === 'setup_road') cb.onPlaceSetupRoad(id);
      else if (actionType === 'road') cb.onBuildRoad(id);
      else if (actionType === 'settlement') cb.onBuildSettlement(id);
      else if (actionType === 'city') cb.onBuildCity(id);
      else if (actionType === 'robber_hex') cb.onSelectRobberHex(id);
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    function onResize() {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    let animId;
    const clock = new THREE.Clock();
    function animate() {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle bobbing for ships
      shipsGroup.children.forEach((ship, i) => {
        ship.position.y = Math.sin(t * 2.0 + i * 0.7) * 0.08;
        ship.rotation.z = Math.sin(t * 1.5 + i) * 0.06;
      });

      // Pulse valid placement targets & producing hexes
      pulseTargets.forEach((mesh) => {
        const s = 1 + Math.sin(t * 4.5) * 0.1;
        mesh.scale.set(s, s, s);
      });

      // Gentle sparkle drift
      sparkles.rotation.y = t * 0.04;
      sparkMat.opacity = 0.55 + Math.sin(t * 2.2) * 0.25;

      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild static board hexes + harbors when board changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !state?.board) return;
    const { boardGroup, shipsGroup } = refs;
    boardGroup.clear();
    shipsGroup.clear();

    const { board } = state;
    const hexGeo = new THREE.CylinderGeometry(HEX_R, HEX_R * 1.03, HEX_H, 6);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });

    board.hexes.forEach((hex) => {
      const hx = hex.x * SCALE;
      const hz = hex.y * SCALE;

      const tileGroup = new THREE.Group();
      tileGroup.position.set(hx, 0, hz);

      const mat = new THREE.MeshStandardMaterial({
        color: TERRAIN_COLORS[hex.terrain] || 0x999999,
        roughness: 0.72,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(hexGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tileGroup.add(mesh);

      // Sandy bevel rim underneath
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(HEX_R * 1.04, HEX_R * 1.07, 0.14, 6), rimMat);
      rim.position.y = -0.18;
      tileGroup.add(rim);

      // 3D Terrain props
      const props = createTerrainProps(hex.terrain);
      props.position.y = HEX_TOP_Y;
      tileGroup.add(props);

      boardGroup.add(tileGroup);
    });

    // Harbors + 3D Sailboats
    const dockMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    board.harbors.forEach((harbor) => {
      const v1 = board.vertices[harbor.vertices[0]];
      const v2 = board.vertices[harbor.vertices[1]];
      const hx = harbor.x * SCALE;
      const hz = harbor.y * SCALE;

      // Wooden dock beams
      [v1, v2].forEach((v) => {
        const vx = v.x * SCALE;
        const vz = v.y * SCALE;
        const dx = hx - vx;
        const dz = hz - vz;
        const len = Math.hypot(dx, dz);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.14), dockMat);
        beam.position.set((vx + hx) / 2, 0.05, (vz + hz) / 2);
        beam.rotation.y = -Math.atan2(dz, dx);
        boardGroup.add(beam);
      });

      // Harbor buoy badge
      const tex = makeHarborTexture(harbor.type);
      const buoy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.72, 0.14, 20),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      );
      buoy.position.set(hx, 0.08, hz);
      buoy.castShadow = true;
      boardGroup.add(buoy);

      // 3D Sailboat further out in ocean
      const len = Math.hypot(harbor.x, harbor.y) || 1;
      const sx = (harbor.x + (harbor.x / len) * 34) * SCALE;
      const sz = (harbor.y + (harbor.y / len) * 34) * SCALE;
      const isGeneric = harbor.type === '3:1';
      const meta = !isGeneric ? RESOURCE_META[harbor.type] : null;
      const ship = createSailboatMesh(isGeneric ? '#fef3c7' : meta.bg, isGeneric ? '#f59e0b' : meta.color);
      ship.position.set(sx, 0, sz);
      ship.rotation.y = Math.atan2(harbor.x, harbor.y) + Math.PI / 2;
      shipsGroup.add(ship);
    });
  }, [state?.board]);

  // Update dynamic state: tokens, robber, roads, settlements, cities, valid targets
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !state) return;

    const { dynamicGroup, interactables, pulseTargets } = refs;
    dynamicGroup.clear();
    interactables.length = 0;
    pulseTargets.length = 0;

    const { board, vertexOwners, edgeOwners, players, phase, currentPlayerId, validPlacements, dice } = state;
    const isMyTurn = currentPlayerId === playerId;
    const playerColorMap = Object.fromEntries(players.map((p) => [p.id, p.color.hex]));
    const diceSum = dice ? dice[0] + dice[1] : null;
    const canMoveRobber = isMyTurn && phase === 'robber';

    // Number tokens, producing highlights & robber
    board.hexes.forEach((hex) => {
      const hx = hex.x * SCALE;
      const hz = hex.y * SCALE;
      const isRobber = board.robberHexId === hex.id;
      const isProducing = Boolean(diceSum && diceSum !== 7 && hex.number === diceSum && !isRobber);

      if (hex.number && !isRobber) {
        const tex = makeNumberTexture(hex.number, isProducing);
        const token = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.78, 0.12, 24),
          new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.35,
            emissive: isProducing ? new THREE.Color(0xfacc15) : new THREE.Color(0x000000),
            emissiveIntensity: isProducing ? 0.35 : 0,
          })
        );
        token.position.set(hx, HEX_TOP_Y + 0.06, hz + 0.75);
        token.castShadow = true;
        dynamicGroup.add(token);
      }

      if (isProducing) {
        const glowRing = new THREE.Mesh(
          new THREE.RingGeometry(HEX_R * 0.88, HEX_R * 1.02, 6),
          new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        glowRing.rotation.x = -Math.PI / 2;
        glowRing.rotation.z = Math.PI / 6;
        glowRing.position.set(hx, HEX_TOP_Y + 0.03, hz);
        dynamicGroup.add(glowRing);
        pulseTargets.push(glowRing);
      }

      if (isRobber) {
        const robberGroup = new THREE.Group();
        const rMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.3 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.15, 12), rMat);
        body.position.y = 0.58;
        body.castShadow = true;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), rMat);
        head.position.y = 1.28;
        head.castShadow = true;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.05, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.06;
        robberGroup.add(body, head, ring);
        robberGroup.position.set(hx, HEX_TOP_Y, hz + 0.75);
        dynamicGroup.add(robberGroup);
      }

      if (canMoveRobber && !isRobber) {
        const hitHex = new THREE.Mesh(
          new THREE.CylinderGeometry(HEX_R * 0.9, HEX_R * 0.9, 0.25, 6),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28 })
        );
        hitHex.position.set(hx, HEX_TOP_Y + 0.08, hz);
        hitHex.userData = { actionType: 'robber_hex', id: hex.id };
        dynamicGroup.add(hitHex);
        interactables.push(hitHex);
        pulseTargets.push(hitHex);
      }
    });

    // Owned Roads & Valid Road Targets
    const validEdgeAction = !isMyTurn
      ? null
      : phase === 'setup_road'
      ? 'setup_road'
      : phase === 'road_building' || (phase === 'action' && buildMode === 'road')
      ? 'road'
      : null;

    const validEdgesSet = new Set(
      validEdgeAction === 'setup_road'
        ? validPlacements.setupRoad
        : validEdgeAction === 'road'
        ? validPlacements.road
        : []
    );

    Object.values(board.edges).forEach((edge) => {
      const v1 = board.vertices[edge.vertices[0]];
      const v2 = board.vertices[edge.vertices[1]];
      const mx = ((v1.x + v2.x) / 2) * SCALE;
      const mz = ((v1.y + v2.y) / 2) * SCALE;
      const dx = (v2.x - v1.x) * SCALE;
      const dz = (v2.y - v1.y) * SCALE;
      const len = Math.hypot(dx, dz) * 0.78;
      const angle = -Math.atan2(dz, dx);

      const owner = edgeOwners[edge.id];
      if (owner) {
        const road = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.22, 0.34),
          new THREE.MeshStandardMaterial({ color: playerColorMap[owner.playerId], roughness: 0.45 })
        );
        road.position.set(mx, HEX_TOP_Y + 0.11, mz);
        road.rotation.y = angle;
        road.castShadow = true;
        dynamicGroup.add(road);
      } else if (validEdgesSet.has(edge.id)) {
        const target = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.26, 0.42),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
        );
        target.position.set(mx, HEX_TOP_Y + 0.14, mz);
        target.rotation.y = angle;
        target.userData = { actionType: validEdgeAction, id: edge.id };
        dynamicGroup.add(target);
        interactables.push(target);
        pulseTargets.push(target);
      }
    });

    // Owned Settlements / Cities & Valid Vertex Targets
    const validVertexAction = !isMyTurn
      ? null
      : phase === 'setup_settlement'
      ? 'setup_settlement'
      : phase === 'action' && buildMode === 'settlement'
      ? 'settlement'
      : phase === 'action' && buildMode === 'city'
      ? 'city'
      : null;

    const validVerticesSet = new Set(
      validVertexAction === 'setup_settlement'
        ? validPlacements.setupSettlement
        : validVertexAction === 'settlement'
        ? validPlacements.settlement
        : validVertexAction === 'city'
        ? validPlacements.city
        : []
    );

    Object.values(board.vertices).forEach((v) => {
      const vx = v.x * SCALE;
      const vz = v.y * SCALE;
      const owner = vertexOwners[v.id];
      const isValid = validVerticesSet.has(v.id);

      if (owner?.type === 'settlement') {
        const house = createSettlementMesh(playerColorMap[owner.playerId]);
        house.position.set(vx, HEX_TOP_Y, vz);
        dynamicGroup.add(house);

        if (isValid && validVertexAction === 'city') {
          const halo = new THREE.Mesh(
            new THREE.SphereGeometry(0.55, 12, 12),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.45 })
          );
          halo.position.set(vx, HEX_TOP_Y + 0.45, vz);
          halo.userData = { actionType: 'city', id: v.id };
          dynamicGroup.add(halo);
          interactables.push(halo);
          pulseTargets.push(halo);
        }
      } else if (owner?.type === 'city') {
        const city = createCityMesh(playerColorMap[owner.playerId]);
        city.position.set(vx, HEX_TOP_Y, vz);
        dynamicGroup.add(city);
      } else if (isValid) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 14, 14),
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.7,
          })
        );
        beacon.position.set(vx, HEX_TOP_Y + 0.35, vz);
        beacon.userData = { actionType: validVertexAction, id: v.id };
        dynamicGroup.add(beacon);
        interactables.push(beacon);
        pulseTargets.push(beacon);
      }
    });
  }, [state, playerId, buildMode]);

  function resetCamera() {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.camera.position.set(0, 23, 21);
    refs.controls.target.set(0, 0, 0);
    refs.controls.update();
  }

  return (
    <div className="board-3d-container">
      <div ref={mountRef} className="board-3d-canvas" />
      <div className="board-3d-controls">
        <button className="btn-hud" onClick={resetCamera} title="Đưa góc nhìn 3D về mặc định">
          🎥 Reset góc nhìn
        </button>
        <span className="board-3d-hint">Kéo để xoay 360° • Cuộn/Chụm để Zoom</span>
      </div>
    </div>
  );
}
