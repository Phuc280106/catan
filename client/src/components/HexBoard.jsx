import React, { useState } from 'react';
import { PIP_DOTS, RESOURCE_META } from '../constants.js';

function TerrainArt({ terrain, x, y }) {
  switch (terrain) {
    case 'forest':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Back trees */}
          <g transform="translate(-24, -18) scale(0.85)">
            <rect x="-2.5" y="10" width="5" height="8" fill="#451a03" rx="1" />
            <polygon points="0,-16 -13,2 13,2" fill="#15803d" />
            <polygon points="0,-8 -15,11 15,11" fill="#166534" />
          </g>
          <g transform="translate(23, -16) scale(0.9)">
            <rect x="-2.5" y="10" width="5" height="8" fill="#451a03" rx="1" />
            <polygon points="0,-16 -13,2 13,2" fill="#22c55e" />
            <polygon points="0,-8 -15,11 15,11" fill="#15803d" />
          </g>
          {/* Front center tree */}
          <g transform="translate(0, -24)">
            <rect x="-3" y="10" width="6" height="9" fill="#78350f" rx="1" />
            <polygon points="0,-19 -14,-1 14,-1" fill="#22c55e" />
            <polygon points="0,-10 -17,11 17,11" fill="#16a34a" />
            <polygon points="0,-19 0,-1 14,-1" fill="rgba(0,0,0,0.14)" />
          </g>
          {/* Lower side bushes */}
          <circle cx="-30" cy="14" r="10" fill="#14532d" opacity="0.6" />
          <circle cx="30" cy="16" r="11" fill="#14532d" opacity="0.6" />
        </g>
      );

    case 'hills':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Rolling clay hills */}
          <path d="M -56 26 Q -22 -14 14 26 Z" fill="#9a3412" opacity="0.7" />
          <path d="M -12 30 Q 26 -18 58 30 Z" fill="#7c2d12" opacity="0.75" />
          {/* Stacked bricks */}
          <g transform="translate(-14, -22)">
            <rect x="-14" y="0" width="16" height="8" rx="1.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
            <rect x="4" y="0" width="16" height="8" rx="1.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
            <rect x="-5" y="-9" width="16" height="8" rx="1.5" fill="#f87171" stroke="#7f1d1d" strokeWidth="1" />
          </g>
          <g transform="translate(22, -10) scale(0.8)">
            <rect x="-10" y="0" width="14" height="7" rx="1.5" fill="#ea580c" stroke="#7c2d12" strokeWidth="1" />
            <rect x="6" y="0" width="14" height="7" rx="1.5" fill="#dc2626" stroke="#7c2d12" strokeWidth="1" />
          </g>
        </g>
      );

    case 'pasture':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Soft rolling meadow */}
          <path d="M -58 28 Q -15 0 30 28 Z" fill="#4d7c0f" opacity="0.45" />
          <path d="M -20 34 Q 25 2 60 34 Z" fill="#3f6212" opacity="0.4" />
          {/* Cute fluffy sheep 1 */}
          <g transform="translate(-18, -16)">
            <circle cx="-4" cy="0" r="6" fill="#f8fafc" />
            <circle cx="3" cy="-2" r="6.5" fill="#ffffff" />
            <circle cx="8" cy="1" r="5" fill="#f8fafc" />
            <circle cx="1" cy="3" r="5.5" fill="#f1f5f9" />
            <circle cx="-9" cy="-1" r="3.5" fill="#1e293b" />
          </g>
          {/* Cute fluffy sheep 2 */}
          <g transform="translate(22, -20) scale(0.82)">
            <circle cx="-4" cy="0" r="6" fill="#f8fafc" />
            <circle cx="3" cy="-2" r="6.5" fill="#ffffff" />
            <circle cx="8" cy="1" r="5" fill="#f8fafc" />
            <circle cx="10" cy="-1" r="3.5" fill="#1e293b" />
          </g>
          {/* Little flowers */}
          <circle cx="-28" cy="16" r="2" fill="#fef08a" />
          <circle cx="28" cy="12" r="2" fill="#fbcfe8" />
        </g>
      );

    case 'fields':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Plowed golden field rows */}
          <path d="M -56 10 Q 0 -2 56 10" fill="none" stroke="#a16207" strokeWidth="3" opacity="0.35" />
          <path d="M -56 22 Q 0 10 56 22" fill="none" stroke="#a16207" strokeWidth="3" opacity="0.35" />
          <path d="M -56 34 Q 0 22 56 34" fill="none" stroke="#a16207" strokeWidth="3" opacity="0.35" />
          {/* Wheat stalks */}
          {[-24, -8, 8, 24].map((wx, idx) => (
            <g key={idx} transform={`translate(${wx}, ${idx % 2 === 0 ? -20 : -15})`}>
              <line x1="0" y1="14" x2="0" y2="-10" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
              <ellipse cx="-3" cy="-6" rx="2.5" ry="4.5" transform="rotate(-25 -3 -6)" fill="#fef08a" />
              <ellipse cx="3" cy="-6" rx="2.5" ry="4.5" transform="rotate(25 3 -6)" fill="#fde047" />
              <ellipse cx="-3" cy="0" rx="2.5" ry="4.5" transform="rotate(-25 -3 0)" fill="#fef08a" />
              <ellipse cx="3" cy="0" rx="2.5" ry="4.5" transform="rotate(25 3 0)" fill="#fde047" />
              <ellipse cx="0" cy="-11" rx="2.3" ry="4.5" fill="#fef9c3" />
            </g>
          ))}
        </g>
      );

    case 'mountains':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Left peak */}
          <polygon points="-46,24 -18,-26 10,24" fill="#475569" />
          <polygon points="-18,-26 -27,-10 -16,-13 -9,-9" fill="#f8fafc" />
          {/* Right peak */}
          <polygon points="-2,26 24,-22 48,26" fill="#334155" />
          <polygon points="24,-22 15,-6 24,-9 33,-6" fill="#e2e8f0" />
          {/* Center tall peak */}
          <polygon points="-26,28 2,-38 30,28" fill="#64748b" />
          <polygon points="2,-38 30,28 2,28" fill="#475569" />
          <polygon points="2,-38 -9,-12 -1,-16 5,-10 13,-13" fill="#ffffff" />
        </g>
      );

    case 'desert':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Sand dunes */}
          <path d="M -56 18 Q -20 -4 16 18 T 58 14 L 58 44 L -56 44 Z" fill="#d97706" opacity="0.28" />
          <path d="M -56 28 Q -10 8 36 30 L 58 28 L 58 46 L -56 46 Z" fill="#b45309" opacity="0.24" />
          {/* Cactus */}
          <g transform="translate(0, -14)">
            <rect x="-3.5" y="-14" width="7" height="24" rx="3.5" fill="#15803d" />
            <path d="M -3.5 -2 L -11 -2 L -11 -10" fill="none" stroke="#15803d" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 3.5 -6 L 11 -6 L 11 -13" fill="none" stroke="#16a34a" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      );

    case 'sea':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path d="M -28 -10 Q -14 -17 0 -10 T 28 -10" fill="none" stroke="rgba(186, 230, 253, 0.35)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M -22 12 Q -10 6 2 12 T 24 12" fill="none" stroke="rgba(186, 230, 253, 0.28)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'gold':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon points="-24,22 -6,-18 14,22" fill="#b45309" />
          <polygon points="-2,24 18,-14 36,24" fill="#92400e" />
          {/* Gold nuggets */}
          <circle cx="-12" cy="-14" r="7" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="8" cy="-22" r="9" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
          <circle cx="22" cy="-10" r="6" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
          <text x="0" y="-26" textAnchor="middle" fontSize="13">✨</text>
        </g>
      );

    default:
      return null;
  }
}

export default function HexBoard({
  state,
  playerId,
  buildMode,
  onPlaceSetupSettlement,
  onPlaceSetupRoad,
  onBuildRoad,
  onBuildShip,
  onBuildSettlement,
  onBuildCity,
  onBuildWatchtower,
  onSabotageEdge,
  onSelectRobberHex,
}) {
  const { board, vertexOwners, edgeOwners, players, phase, currentPlayerId, validPlacements } = state;
  const isMyTurn = currentPlayerId === playerId;
  const playerColorMap = Object.fromEntries(players.map((p) => [p.id, p.color.hex]));

  const validVerticesSet = new Set(
    !isMyTurn
      ? []
      : phase === 'setup_settlement'
      ? validPlacements.setupSettlement
      : phase === 'action' && buildMode === 'settlement'
      ? validPlacements.settlement
      : phase === 'action' && buildMode === 'city'
      ? validPlacements.city
      : phase === 'action' && buildMode === 'watchtower'
      ? validPlacements.watchtower || []
      : []
  );

  const validEdgesSet = new Set(
    !isMyTurn
      ? []
      : phase === 'setup_road'
      ? validPlacements.setupRoad
      : phase === 'road_building' || (phase === 'action' && buildMode === 'road')
      ? validPlacements.road
      : phase === 'action' && buildMode === 'ship'
      ? validPlacements.ship || []
      : phase === 'action' && buildMode === 'sabotage'
      ? validPlacements.sabotage || []
      : []
  );

  const canMoveRobber = isMyTurn && phase === 'robber';
  const isSeafarers = board.mode === 'seafarers';
  const vb = isSeafarers ? '-422 -395 844 790' : '-322 -300 644 600';
  const [vbX, vbY, vbW, vbH] = vb.split(' ');
  const [zoom, setZoom] = useState(1);

  function handleVertexClick(vId) {
    if (!validVerticesSet.has(vId)) return;
    if (phase === 'setup_settlement') onPlaceSetupSettlement(vId);
    else if (buildMode === 'settlement') onBuildSettlement(vId);
    else if (buildMode === 'city') onBuildCity(vId);
    else if (buildMode === 'watchtower') onBuildWatchtower(vId);
  }

  function handleEdgeClick(eId) {
    if (!validEdgesSet.has(eId)) return;
    if (phase === 'setup_road') onPlaceSetupRoad(eId);
    else if (buildMode === 'ship') onBuildShip(eId);
    else if (buildMode === 'sabotage') onSabotageEdge(eId);
    else onBuildRoad(eId);
  }

  return (
    <div className={`board-wrapper ${isSeafarers ? 'seafarers-board' : ''}`}>
      <div className="board-zoom-controls">
        <button type="button" className="btn-hud" onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(1))))} title="Phóng to bàn cờ">
          🔍+
        </button>
        {zoom > 1 && (
          <button type="button" className="btn-hud" onClick={() => setZoom(1)} title="Về kích thước mặc định">
            1x
          </button>
        )}
        <button type="button" className="btn-hud" onClick={() => setZoom((z) => Math.max(1, Number((z - 0.2).toFixed(1))))} title="Thu nhỏ bàn cờ">
          🔍-
        </button>
      </div>
      <div className="board-scroll-inner">
        <svg
          viewBox={vb}
          className="hex-board-svg"
          style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
        >
        <defs>
          {/* Ocean */}
          <radialGradient id="oceanGrad" cx="50%" cy="48%" r="72%">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0c4a6e" />
          </radialGradient>

          {/* Terrain Gradients */}
          <radialGradient id="grad-forest" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#166534" />
            <stop offset="100%" stopColor="#052e16" />
          </radialGradient>
          <radialGradient id="grad-hills" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#7c2d12" />
          </radialGradient>
          <radialGradient id="grad-pasture" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#84cc16" />
            <stop offset="100%" stopColor="#3f6212" />
          </radialGradient>
          <radialGradient id="grad-fields" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </radialGradient>
          <radialGradient id="grad-mountains" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </radialGradient>
          <radialGradient id="grad-desert" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>
          <radialGradient id="grad-sea" cx="50%" cy="50%" r="75%">
            <stop offset="0%" stopColor="#0369a1" />
            <stop offset="100%" stopColor="#0c4a6e" />
          </radialGradient>
          <radialGradient id="grad-gold" cx="45%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="60%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#92400e" />
          </radialGradient>

          <filter id="dropShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.45" />
          </filter>

          {/* Clip paths for each hex so terrain artwork stays crisp inside hex */}
          {board.hexes.map((hex) => {
            const pts = hex.vertices
              .map((vId) => `${board.vertices[vId].x},${board.vertices[vId].y}`)
              .join(' ');
            return (
              <clipPath key={`clip-${hex.id}`} id={`clip-${hex.id}`}>
                <polygon points={pts} />
              </clipPath>
            );
          })}
        </defs>

        {/* Ocean Backdrop & Subtle Sea Rings */}
        <rect x={vbX} y={vbY} width={vbW} height={vbH} rx="22" fill="url(#oceanGrad)" />
        <circle cx="0" cy="0" r={isSeafarers ? 385 : 290} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" strokeDasharray="10 10" />
        <circle cx="0" cy="0" r={isSeafarers ? 340 : 250} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1.5" />
        {/* Subtle ocean wave accents */}
        {[
          [-275, -240], [260, -245], [-290, 20], [285, -35], [-260, 240], [265, 235],
        ].map(([wx, wy], i) => (
          <path
            key={`wave-${i}`}
            d={`M ${wx - 16} ${wy} Q ${wx - 8} ${wy - 5} ${wx} ${wy} T ${wx + 16} ${wy}`}
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}

        {/* Shallow coastal water glow around the island */}
        {board.hexes.map((hex) => {
          const pts = hex.vertices
            .map((vId) => `${board.vertices[vId].x},${board.vertices[vId].y}`)
            .join(' ');
          return (
            <polygon
              key={`coast-${hex.id}`}
              points={pts}
              fill="none"
              stroke="rgba(186, 230, 253, 0.35)"
              strokeWidth="12"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Harbors + Sailboats */}
        {board.harbors.map((harbor, idx) => {
          const v1 = board.vertices[harbor.vertices[0]];
          const v2 = board.vertices[harbor.vertices[1]];
          const isGeneric = harbor.type === '3:1';
          const resMeta = !isGeneric ? RESOURCE_META[harbor.type] : null;

          // Place a sailboat slightly further out into the sea from the harbor badge
          const len = Math.hypot(harbor.x, harbor.y) || 1;
          const nx = harbor.x / len;
          const ny = harbor.y / len;
          const shipX = harbor.x + nx * 30;
          const shipY = harbor.y + ny * 30;
          const sailColor = isGeneric ? '#fef3c7' : resMeta.bg;
          const sailAccent = isGeneric ? '#f59e0b' : resMeta.color;

          return (
            <g key={harbor.id}>
              <line x1={v1.x} y1={v1.y} x2={harbor.x} y2={harbor.y} stroke="#78350f" strokeWidth="5.5" strokeLinecap="round" />
              <line x1={v1.x} y1={v1.y} x2={harbor.x} y2={harbor.y} stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
              <line x1={v2.x} y1={v2.y} x2={harbor.x} y2={harbor.y} stroke="#78350f" strokeWidth="5.5" strokeLinecap="round" />
              <line x1={v2.x} y1={v2.y} x2={harbor.x} y2={harbor.y} stroke="#d97706" strokeWidth="3" strokeLinecap="round" />

              {/* Sailboat */}
              <g
                transform={`translate(${shipX}, ${shipY})`}
                className="harbor-ship"
                style={{ animationDelay: `${idx * 0.35}s` }}
                filter="url(#dropShadow)"
              >
                {/* Water wake */}
                <path d="M -11 8 Q 0 11 11 8" fill="none" stroke="rgba(224, 242, 254, 0.75)" strokeWidth="1.8" strokeLinecap="round" />
                {/* Hull */}
                <path d="M -11 2 L 11 2 L 7 8 L -7 8 Z" fill="#78350f" stroke="#451a03" strokeWidth="1.2" strokeLinejoin="round" />
                {/* Mast */}
                <line x1="0" y1="2" x2="0" y2="-14" stroke="#451a03" strokeWidth="1.6" strokeLinecap="round" />
                {/* Main sail */}
                <path d="M 1 -13 Q 10 -6 9 0 L 1 0 Z" fill={sailColor} stroke={sailAccent} strokeWidth="1" strokeLinejoin="round" />
                {/* Jib sail */}
                <path d="M -1 -10 L -8 0 L -1 0 Z" fill="#ffffff" opacity="0.9" />
              </g>

              {/* Harbor Badge */}
              <circle
                cx={harbor.x}
                cy={harbor.y}
                r="17.5"
                fill={isGeneric ? '#fef3c7' : resMeta.bg}
                stroke="#78350f"
                strokeWidth="2.2"
                filter="url(#dropShadow)"
              />
              <circle
                cx={harbor.x}
                cy={harbor.y}
                r="14.5"
                fill="none"
                stroke="rgba(120, 53, 15, 0.25)"
                strokeWidth="1"
              />
              <text
                x={harbor.x}
                y={harbor.y + (isGeneric ? 4 : -1)}
                textAnchor="middle"
                fontSize={isGeneric ? '11' : '9'}
                fontWeight="800"
                fill="#451a03"
              >
                {isGeneric ? '3:1' : '2:1'}
              </text>
              {!isGeneric && (
                <text x={harbor.x} y={harbor.y + 10.5} textAnchor="middle" fontSize="10.5">
                  {resMeta.emoji}
                </text>
              )}
            </g>
          );
        })}

        {/* Hex Tiles with Custom Vector Art */}
        {board.hexes.map((hex) => {
          const pts = hex.vertices
            .map((vId) => `${board.vertices[vId].x},${board.vertices[vId].y}`)
            .join(' ');
          const isSea = hex.terrain === 'sea';
          const isRobber = board.robberHexId === hex.id;
          const isPirate = board.pirateHexId === hex.id;
          const isHotNumber = hex.number === 6 || hex.number === 8;
          const canTargetRobber = canMoveRobber && ((isSea && isSeafarers && !isPirate) || (!isSea && !isRobber));
          const diceSum = state.dice ? state.dice[0] + state.dice[1] : null;
          const isProducing = Boolean(diceSum && diceSum !== 7 && hex.number === diceSum && !isRobber);

          return (
            <g
              key={hex.id}
              onClick={() => canTargetRobber && onSelectRobberHex(hex.id)}
              style={{ cursor: canTargetRobber ? 'pointer' : 'default' }}
              className={`${canTargetRobber ? 'robber-target-hex' : ''} ${isProducing ? 'producing-hex' : ''}`.trim()}
            >
              {/* Base gradient fill */}
              <polygon
                points={pts}
                fill={`url(#grad-${hex.terrain})`}
              />

              {/* Clipped terrain illustration */}
              <g clipPath={`url(#clip-${hex.id})`}>
                <TerrainArt terrain={hex.terrain} x={hex.x} y={hex.y} />
                {isProducing && (
                  <rect
                    x={hex.x - 70}
                    y={hex.y - 70}
                    width="140"
                    height="140"
                    fill="rgba(253, 224, 71, 0.24)"
                    className="producing-overlay"
                  />
                )}
                {(isRobber || isPirate) && (
                  <rect x={hex.x - 70} y={hex.y - 70} width="140" height="140" fill="rgba(15, 23, 42, 0.38)" />
                )}
              </g>

              {/* Crisp bevel border */}
              <polygon
                points={pts}
                fill="none"
                stroke={isProducing ? '#fde047' : isSea ? 'rgba(125, 211, 252, 0.35)' : hex.terrain === 'gold' ? '#fde047' : '#fef3c7'}
                strokeWidth={isProducing ? '4.8' : isSea ? '1.5' : '2.8'}
                strokeLinejoin="round"
              />
              {!isSea && (
                <polygon
                  points={pts}
                  fill="none"
                  stroke="rgba(69, 26, 3, 0.45)"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              )}

              {/* Number Token */}
              {hex.number && !isRobber && (
                <g filter="url(#dropShadow)">
                  {isProducing && (
                    <circle cx={hex.x} cy={hex.y + 12} r="23.5" fill="none" stroke="#fde047" strokeWidth="3.2" className="pulse-target" />
                  )}
                  <circle cx={hex.x} cy={hex.y + 12} r="19" fill={isProducing ? '#fef08a' : '#fefce8'} stroke={isProducing ? '#d97706' : '#92400e'} strokeWidth="2" />
                  <circle cx={hex.x} cy={hex.y + 12} r="16" fill="none" stroke="rgba(146, 64, 14, 0.25)" strokeWidth="1" />
                  <text
                    x={hex.x}
                    y={hex.y + 16}
                    textAnchor="middle"
                    fontSize="17"
                    fontWeight="800"
                    fill={isHotNumber ? '#dc2626' : '#1e293b'}
                  >
                    {hex.number}
                  </text>
                  <text
                    x={hex.x}
                    y={hex.y + 25}
                    textAnchor="middle"
                    fontSize="8.5"
                    letterSpacing="0.5"
                    fill={isHotNumber ? '#dc2626' : '#475569'}
                  >
                    {'•'.repeat(PIP_DOTS[hex.number] || 0)}
                  </text>
                </g>
              )}

              {/* Robber Pawn */}
              {isRobber && (
                <g filter="url(#dropShadow)" transform={`translate(${hex.x}, ${hex.y + 12})`}>
                  <circle r="17" fill="#0f172a" stroke="#f87171" strokeWidth="2.2" />
                  <circle cx="0" cy="-5" r="5" fill="#e2e8f0" />
                  <path d="M -8 10 C -8 2, 8 2, 8 10 Z" fill="#cbd5e1" />
                </g>
              )}

              {/* Pirate Ship Pawn */}
              {isPirate && (
                <g filter="url(#dropShadow)" transform={`translate(${hex.x}, ${hex.y + 6})`}>
                  <circle r="18" fill="#0f172a" stroke="#ef4444" strokeWidth="2.2" />
                  <text x="0" y="6" textAnchor="middle" fontSize="18">🏴‍☠️</text>
                </g>
              )}
            </g>
          );
        })}

        {/* Edges (Roads, Ships & Valid Targets) */}
        {Object.values(board.edges).map((edge) => {
          const v1 = board.vertices[edge.vertices[0]];
          const v2 = board.vertices[edge.vertices[1]];
          const owner = edgeOwners[edge.id];
          const isValid = validEdgesSet.has(edge.id);

          if (owner) {
            const color = playerColorMap[owner.playerId];
            const isSabotageTarget = isValid && buildMode === 'sabotage';
            if (owner.type === 'ship') {
              return (
                <g
                  key={edge.id}
                  filter="url(#dropShadow)"
                  onClick={() => isSabotageTarget && handleEdgeClick(edge.id)}
                  style={{ cursor: isSabotageTarget ? 'pointer' : 'default' }}
                >
                  <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} stroke={isSabotageTarget ? '#ef4444' : '#0f172a'} strokeWidth={isSabotageTarget ? '10' : '7'} strokeDasharray="4 4" strokeLinecap="round" className={isSabotageTarget ? 'pulse-target' : ''} />
                  <circle cx={edge.x} cy={edge.y} r="9" fill={color} stroke={isSabotageTarget ? '#ef4444' : '#0f172a'} strokeWidth="2.2" />
                  <text x={edge.x} y={edge.y + 4} textAnchor="middle" fontSize="10">{isSabotageTarget ? '💣' : '⛵'}</text>
                </g>
              );
            }
            return (
              <g
                key={edge.id}
                onClick={() => isSabotageTarget && handleEdgeClick(edge.id)}
                style={{ cursor: isSabotageTarget ? 'pointer' : 'default' }}
              >
                <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} stroke={isSabotageTarget ? '#ef4444' : '#0f172a'} strokeWidth={isSabotageTarget ? '13' : '9.5'} strokeLinecap="round" className={isSabotageTarget ? 'pulse-target' : ''} />
                <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} stroke={color} strokeWidth="5.8" strokeLinecap="round" />
              </g>
            );
          }

          if (isValid) {
            const isShipTarget = buildMode === 'ship';
            return (
              <g key={edge.id} onClick={() => handleEdgeClick(edge.id)} style={{ cursor: 'pointer' }}>
                <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} stroke="transparent" strokeWidth="16" strokeLinecap="round" />
                <line
                  x1={v1.x}
                  y1={v1.y}
                  x2={v2.x}
                  y2={v2.y}
                  stroke={isShipTarget ? '#38bdf8' : '#fde047'}
                  strokeWidth="6"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  className="pulse-target"
                />
              </g>
            );
          }

          return null;
        })}

        {/* Vertices (Settlements, Cities, & Valid Targets) */}
        {Object.values(board.vertices).map((v) => {
          const owner = vertexOwners[v.id];
          const isValid = validVerticesSet.has(v.id);
          const color = owner ? playerColorMap[owner.playerId] : null;

          if (owner?.type === 'settlement') {
            return (
              <g
                key={v.id}
                transform={`translate(${v.x}, ${v.y})`}
                onClick={() => isValid && handleVertexClick(v.id)}
                style={{ cursor: isValid ? 'pointer' : 'default' }}
                filter="url(#dropShadow)"
              >
                {isValid && <circle r="16" fill="none" stroke="#fde047" strokeWidth="3" className="pulse-target" />}
                <polygon
                  points="0,-11 10,-2 10,9 -10,9 -10,-2"
                  fill={color}
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </g>
            );
          }

          if (owner?.type === 'city') {
            return (
              <g key={v.id} transform={`translate(${v.x}, ${v.y})`} filter="url(#dropShadow)">
                <polygon
                  points="-12,10 -12,-3 -5,-3 -5,-12 3,-12 3,-3 12,-3 12,10"
                  fill={color}
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <circle cx="-1" cy="-6.5" r="2.2" fill="#fef08a" />
              </g>
            );
          }

          if (owner?.type === 'watchtower') {
            return (
              <g key={v.id} transform={`translate(${v.x}, ${v.y})`} filter="url(#dropShadow)">
                <rect x="-6" y="-8" width="12" height="18" rx="1.5" fill={color} stroke="#0f172a" strokeWidth="2" />
                <polygon points="-9,-8 -9,-13 -4,-13 -4,-10 0,-10 0,-13 4,-13 4,-10 9,-10 9,-8" fill={color} stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
                <circle cx="0" cy="-1" r="2" fill="#f8fafc" />
              </g>
            );
          }

          if (isValid) {
            const isTowerTarget = buildMode === 'watchtower';
            return (
              <g key={v.id} transform={`translate(${v.x}, ${v.y})`} onClick={() => handleVertexClick(v.id)} style={{ cursor: 'pointer' }}>
                <circle r="13" fill="transparent" />
                <circle r="8.5" fill={isTowerTarget ? '#c084fc' : '#fef08a'} stroke="#0f172a" strokeWidth="2.2" className="pulse-target" />
              </g>
            );
          }

          return null;
        })}
      </svg>
      </div>
    </div>
  );
}
