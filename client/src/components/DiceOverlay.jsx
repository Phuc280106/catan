import React, { useEffect, useState } from 'react';

const PIP_POSITIONS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

function DieFace({ value, rolling, isSeven }) {
  const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
  return (
    <div className={`dice-3d ${rolling ? 'rolling' : 'landed'} ${isSeven && !rolling ? 'seven' : ''}`}>
      <svg viewBox="0 0 100 100" className="die-svg">
        <rect x="4" y="4" width="92" height="92" rx="18" fill="#ffffff" stroke="#cbd5e1" strokeWidth="4" />
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="9.5"
            fill={value === 1 || (isSeven && !rolling) ? '#dc2626' : '#0f172a'}
          />
        ))}
      </svg>
    </div>
  );
}

export default function DiceOverlay({ diceRoll }) {
  // diceRoll: { id, d1, d2, rollerName }
  const [rolling, setRolling] = useState(true);
  const [displayVals, setDisplayVals] = useState([1, 1]);

  useEffect(() => {
    if (!diceRoll) return;
    setRolling(true);

    const interval = setInterval(() => {
      setDisplayVals([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 65);

    const landTimer = setTimeout(() => {
      clearInterval(interval);
      setDisplayVals([diceRoll.d1, diceRoll.d2]);
      setRolling(false);
    }, 480);

    return () => {
      clearInterval(interval);
      clearTimeout(landTimer);
    };
  }, [diceRoll]);

  if (!diceRoll) return null;

  const sum = diceRoll.d1 + diceRoll.d2;
  const isSeven = sum === 7;

  return (
    <div key={diceRoll.id} className="dice-overlay">
      <div className="dice-overlay-roller">🎲 {diceRoll.rollerName} tung xúc xắc</div>
      <div className="dice-pair">
        <DieFace value={displayVals[0]} rolling={rolling} isSeven={isSeven} />
        <DieFace value={displayVals[1]} rolling={rolling} isSeven={isSeven} />
      </div>
      <div className={`dice-total-badge ${rolling ? 'hidden' : ''} ${isSeven ? 'seven' : ''}`}>
        Tổng: <strong>{sum}</strong> {isSeven ? '🏴‍☠️' : ''}
      </div>
    </div>
  );
}
