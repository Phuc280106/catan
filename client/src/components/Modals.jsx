import React, { useState } from 'react';
import { RESOURCE_META, RESOURCES } from '../constants.js';

export function DiscardModal({ needed, myResources, onSubmit }) {
  const [selected, setSelected] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const totalSelected = RESOURCES.reduce((s, r) => s + selected[r], 0);

  function adjust(r, delta) {
    const next = selected[r] + delta;
    if (next < 0 || next > myResources[r]) return;
    if (delta > 0 && totalSelected >= needed) return;
    setSelected({ ...selected, [r]: next });
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3>🏴‍☠️ Tung ra số 7 — Bỏ bài!</h3>
        <p>Bạn đang cầm quá 7 lá bài. Hãy chọn <strong>{needed}</strong> lá để bỏ ({totalSelected}/{needed}):</p>
        <div className="resource-picker-grid">
          {RESOURCES.map((r) => (
            <div key={r} className="picker-row">
              <span>{RESOURCE_META[r].emoji} {RESOURCE_META[r].label} (có {myResources[r]})</span>
              <div className="picker-controls">
                <button onClick={() => adjust(r, -1)} disabled={selected[r] <= 0}>-</button>
                <strong>{selected[r]}</strong>
                <button onClick={() => adjust(r, 1)} disabled={selected[r] >= myResources[r] || totalSelected >= needed}>+</button>
              </div>
            </div>
          ))}
        </div>
        <button
          className="btn-primary full-width"
          disabled={totalSelected !== needed}
          onClick={() => onSubmit(selected)}
        >
          Xác nhận bỏ {needed} lá
        </button>
      </div>
    </div>
  );
}

export function RobberStealModal({ targets, players, onSelect, onCancel }) {
  const [selectedTargetId, setSelectedTargetId] = useState(targets.length === 1 ? targets[0] : null);
  const [pickedIndex, setPickedIndex] = useState(null);

  const selectedPlayer = players.find((pl) => pl.id === selectedTargetId);
  const cardCount = selectedPlayer?.resourceCount || 0;

  function handlePickCard(idx) {
    if (pickedIndex !== null || !selectedTargetId) return;
    setPickedIndex(idx);
    setTimeout(() => {
      onSelect(selectedTargetId);
    }, 240);
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card wide">
        <h3>🥷 Cướp Bài Đối Thủ</h3>

        {targets.length > 1 && (
          <div className="steal-target-tabs">
            {targets.map((id) => {
              const p = players.find((pl) => pl.id === id);
              if (!p) return null;
              const active = selectedTargetId === id;
              return (
                <button
                  key={id}
                  className={`steal-target-chip ${active ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedTargetId(id);
                    setPickedIndex(null);
                  }}
                >
                  <span className="dot" style={{ background: p.color.hex }} />
                  <span>{p.name}</span>
                  <span className="chip-count">({p.resourceCount} lá)</span>
                </button>
              );
            })}
          </div>
        )}

        {selectedPlayer ? (
          <div className="steal-hand-section">
            <p className="hint center">
              <span className="dot" style={{ background: selectedPlayer.color.hex, marginRight: 6 }} />
              <strong>{selectedPlayer.name}</strong> đang cầm <strong>{cardCount}</strong> lá bài — Chạm vào 1 lá để bốc:
            </p>
            <div className="facedown-cards-grid">
              {Array.from({ length: cardCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`facedown-card ${pickedIndex === idx ? 'picked' : ''}`}
                  onClick={() => handlePickCard(idx)}
                  aria-label={`Bốc lá bài số ${idx + 1}`}
                >
                  <span className="card-back-emblem">🏝️</span>
                  <span className="card-back-q">?</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="hint center">Chọn một người chơi ở trên để xem số bài và bốc 1 lá.</p>
        )}

        <button className="btn-ghost full-width" onClick={onCancel}>Chọn ô đất khác</button>
      </div>
    </div>
  );
}

export function DevCardResourceModal({ mode, onConfirm, onCancel }) {
  const [r1, setR1] = useState('wood');
  const [r2, setR2] = useState('wheat');

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3>{mode === 'yearOfPlenty' ? '🌾 Mùa Bội Thu — Chọn 2 tài nguyên' : '💰 Độc Quyền — Chọn 1 tài nguyên'}</h3>
        <div className="dev-resource-select">
          <label>Tài nguyên {mode === 'yearOfPlenty' ? '1' : ''}:</label>
          <div className="res-chip-group">
            {RESOURCES.map((r) => (
              <button
                key={r}
                className={`res-chip ${r1 === r ? 'active' : ''}`}
                onClick={() => setR1(r)}
              >
                {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
              </button>
            ))}
          </div>

          {mode === 'yearOfPlenty' && (
            <>
              <label>Tài nguyên 2:</label>
              <div className="res-chip-group">
                {RESOURCES.map((r) => (
                  <button
                    key={r}
                    className={`res-chip ${r2 === r ? 'active' : ''}`}
                    onClick={() => setR2(r)}
                  >
                    {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-ghost" onClick={onCancel}>Huỷ</button>
          <button
            className="btn-primary"
            onClick={() => onConfirm(mode === 'yearOfPlenty' ? { r1, r2 } : { resource: r1 })}
          >
            Xác nhận
          </button>
        </div>
      </div>
    </div>
  );
}

export function TradeModal({ myPlayer, onBankTrade, onProposeTrade, onClose }) {
  const [tab, setTab] = useState('bank');
  const [giveRes, setGiveRes] = useState('wood');
  const [recvRes, setRecvRes] = useState('wheat');

  const [offer, setOffer] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [request, setRequest] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });

  function getRate(res) {
    if (myPlayer.harbors.includes(res)) return 2;
    if (myPlayer.harbors.includes('3:1')) return 3;
    return 4;
  }

  const rate = getRate(giveRes);
  const canBankTrade = myPlayer.resources[giveRes] >= rate && giveRes !== recvRes;

  function adjustOffer(r, delta) {
    const next = offer[r] + delta;
    if (next < 0 || next > myPlayer.resources[r]) return;
    setOffer({ ...offer, [r]: next });
  }

  function adjustRequest(r, delta) {
    const next = request[r] + delta;
    if (next < 0 || next > 10) return;
    setRequest({ ...request, [r]: next });
  }

  const offerSum = RESOURCES.reduce((s, r) => s + offer[r], 0);
  const reqSum = RESOURCES.reduce((s, r) => s + request[r], 0);

  return (
    <div className="modal-backdrop">
      <div className="modal-card wide">
        <div className="modal-header">
          <h3>🤝 Giao Dịch Tài Nguyên</h3>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        <div className="tabs">
          <button className={tab === 'bank' ? 'active' : ''} onClick={() => setTab('bank')}>⚓ Ngân hàng / Cảng</button>
          <button className={tab === 'player' ? 'active' : ''} onClick={() => setTab('player')}>👥 Người chơi khác</button>
        </div>

        {tab === 'bank' ? (
          <div className="trade-section">
            <p className="hint">Tỷ lệ đổi của bạn cho <strong>{RESOURCE_META[giveRes].label}</strong>: <strong>{rate}:1</strong></p>
            <label>Đưa ra ({rate} lá):</label>
            <div className="res-chip-group">
              {RESOURCES.map((r) => (
                <button key={r} className={`res-chip ${giveRes === r ? 'active' : ''}`} onClick={() => setGiveRes(r)}>
                  {RESOURCE_META[r].emoji} {RESOURCE_META[r].label} ({myPlayer.resources[r]}) [{getRate(r)}:1]
                </button>
              ))}
            </div>
            <label>Nhận lại (1 lá):</label>
            <div className="res-chip-group">
              {RESOURCES.map((r) => (
                <button
                  key={r}
                  className={`res-chip ${recvRes === r ? 'active' : ''}`}
                  disabled={r === giveRes}
                  onClick={() => setRecvRes(r)}
                >
                  {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
                </button>
              ))}
            </div>
            <button
              className="btn-primary full-width"
              disabled={!canBankTrade}
              onClick={() => onBankTrade(giveRes, recvRes)}
            >
              Đổi {rate} {RESOURCE_META[giveRes].label} lấy 1 {RESOURCE_META[recvRes].label}
            </button>
          </div>
        ) : (
          <div className="trade-section">
            <div className="two-col-trade">
              <div>
                <h4>Bạn đưa:</h4>
                {RESOURCES.map((r) => (
                  <div key={r} className="picker-row compact">
                    <span>{RESOURCE_META[r].emoji} {RESOURCE_META[r].label} ({myPlayer.resources[r]})</span>
                    <div className="picker-controls">
                      <button onClick={() => adjustOffer(r, -1)}>-</button>
                      <strong>{offer[r]}</strong>
                      <button onClick={() => adjustOffer(r, 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h4>Bạn muốn nhận:</h4>
                {RESOURCES.map((r) => (
                  <div key={r} className="picker-row compact">
                    <span>{RESOURCE_META[r].emoji} {RESOURCE_META[r].label}</span>
                    <div className="picker-controls">
                      <button onClick={() => adjustRequest(r, -1)}>-</button>
                      <strong>{request[r]}</strong>
                      <button onClick={() => adjustRequest(r, 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <button
              className="btn-primary full-width"
              disabled={offerSum === 0 || reqSum === 0}
              onClick={() => {
                onProposeTrade(offer, request);
                onClose();
              }}
            >
              Gửi đề xuất cho cả bàn
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function GameOverModal({ state, isHost, onRestart, onReturnLobby, onLeave }) {
  const winner = state.players.find((p) => p.id === state.winnerId);
  const sorted = [...state.players].sort((a, b) => (b.totalVP ?? b.publicVP) - (a.totalVP ?? a.publicVP));

  return (
    <div className="modal-backdrop">
      <div className="modal-card wide">
        <div className="trophy-header">
          <div className="trophy-icon">🏆</div>
          <h2>{winner?.name} Chiến Thắng!</h2>
          <p>Chúc mừng nhà khai hoang vĩ đại nhất đảo Catan</p>
        </div>
        <div className="scoreboard">
          {sorted.map((p, idx) => (
            <div key={p.id} className="score-row">
              <span>#{idx + 1} <span className="dot" style={{ background: p.color.hex }} /> <strong>{p.name}</strong></span>
              <span>
                🏠 {p.settlementsBuilt} | 🏰 {p.citiesBuilt} | 🛣️ {p.longestRoadLength} | ⚔️ {p.knightsPlayed}
                {' — '}<strong>{p.totalVP ?? p.publicVP} ĐCT</strong>
              </span>
            </div>
          ))}
        </div>
        {isHost ? (
          <div className="modal-actions" style={{ justifyContent: 'stretch', marginTop: 12 }}>
            <button className="btn-primary" style={{ flex: 1 }} onClick={onRestart}>
              🔄 Chơi ván mới
            </button>
            <button className="btn-secondary" style={{ flex: 1 }} onClick={onReturnLobby}>
              🏠 Về phòng chờ
            </button>
          </div>
        ) : (
          <p className="hint center">Đang chờ chủ phòng bắt đầu ván mới...</p>
        )}
        <button className="btn-ghost full-width" onClick={onLeave}>
          🚪 Thoát phòng
        </button>
      </div>
    </div>
  );
}

export function GoldPickModal({ count, title, subtitle, onSubmit, onCancel }) {
  const [picks, setPicks] = useState(Array(count).fill('wood'));

  function setPickAt(idx, res) {
    const next = [...picks];
    next[idx] = res;
    setPicks(next);
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3>{title || '🪙 Đảo Vàng — Chọn Tài Nguyên'}</h3>
        <p className="hint">{subtitle || `Hãy chọn ${count} tài nguyên tuỳ thích:`}</p>
        {picks.map((val, idx) => (
          <div key={idx} style={{ marginTop: 10 }}>
            {count > 1 && <label className="hint">Tài nguyên #{idx + 1}:</label>}
            <div className="res-chip-group">
              {RESOURCES.map((r) => (
                <button
                  key={r}
                  className={`res-chip ${val === r ? 'active' : ''}`}
                  onClick={() => setPickAt(idx, r)}
                >
                  {RESOURCE_META[r].emoji} {RESOURCE_META[r].label}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="modal-actions">
          {onCancel && <button className="btn-ghost" onClick={onCancel}>Huỷ</button>}
          <button className="btn-primary" onClick={() => onSubmit(picks)}>
            Xác nhận nhận {count} lá
          </button>
        </div>
      </div>
    </div>
  );
}

export function RulesModal({ mode = 'standard', onClose }) {
  const isSeafarers = mode === 'seafarers';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isSeafarers ? '🌊 Luật Chơi: Biển Khơi (5–8 người)' : '🏝️ Luật Chơi: Bàn Chuẩn (2–4 người)'}</h3>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>

        <div className="rules-content">
          <div className="rules-block">
            <h4>🎯 Mục tiêu &amp; Điểm Chiến Thắng ({isSeafarers ? '12 ĐCT' : '10 ĐCT'})</h4>
            <ul>
              <li>🏠 <strong>Nhà:</strong> 1 ĐCT <em>(tối đa 5 Nhà)</em></li>
              <li>🏰 <strong>Thành phố:</strong> 2 ĐCT <em>(nâng từ Nhà, tối đa 4 Thành phố)</em></li>
              {isSeafarers && (
                <li>🪙 <strong>Đảo Vàng:</strong> +1 ĐCT thưởng khi đặt chân lên Đảo Vàng <em>(tối đa 1 Nhà)</em></li>
              )}
              <li>🏆 <strong>Con Đường Dài Nhất:</strong> +2 ĐCT <em>(từ 5 đoạn liên tiếp trở lên)</em></li>
              <li>🛡️ <strong>Đội Quân Lớn Nhất:</strong> +2 ĐCT <em>(dùng từ 3 thẻ Hiệp Sĩ trở lên)</em></li>
              <li>🃏 <strong>Thẻ Điểm Chiến Thắng:</strong> +1 ĐCT/lá <em>(tự cộng ngầm)</em></li>
            </ul>
          </div>

          <div className="rules-block">
            <h4>🛠️ Chi phí xây dựng</h4>
            <ul>
              <li>🛣️ <strong>Đường:</strong> 🌲1 Gỗ + 🧱1 Gạch</li>
              {isSeafarers && (
                <li>⛵ <strong>Thuyền:</strong> 🌲1 Gỗ + 🐑1 Cừu <em>(cần có ít nhất 1 Nhà sát biển)</em></li>
              )}
              <li>🏠 <strong>Nhà:</strong> 🌲1 Gỗ + 🧱1 Gạch + 🐑1 Cừu + 🌾1 Lúa</li>
              <li>🏰 <strong>Thành phố:</strong> 🌾2 Lúa + ⛰️3 Đá</li>
              {isSeafarers && (
                <>
                  <li>🗼 <strong>Tháp Canh:</strong> ⛰️2 Đá + 🌲1 Gỗ <em>(tối đa 3/người)</em></li>
                  <li>💣 <strong>Phá Đường / Đốt Thuyền:</strong> ⛰️2 Đá + 🧱1 Gạch</li>
                </>
              )}
              <li>🃏 <strong>Thẻ Phát Triển:</strong> 🐑1 Cừu + 🌾1 Lúa + ⛰️1 Đá</li>
            </ul>
          </div>

          {isSeafarers && (
            <div className="rules-block">
              <h4>🌊 Quy tắc riêng Biển Khơi (37 ô)</h4>
              <ul>
                <li><strong>Đảo Vàng:</strong> Không được đặt Nhà khởi đầu lên Đảo Vàng — phải đóng Thuyền từ đất liền ra mới xây được. Mỗi người tối đa <strong>1 Nhà</strong> trên Đảo Vàng (+1 ĐCT thưởng), và mỗi khi Mỏ Vàng trúng số xúc xắc được <strong>tự chọn tài nguyên tuỳ thích</strong> (Nhà +1, Thành phố +2).</li>
                <li><strong>Tàu Cướp Biển:</strong> Ra số 7 hoặc dùng Hiệp Sĩ có thể dời Tàu Cướp Biển sang ô biển để chặn Cảng, chặn đóng thuyền mới và cướp 1 lá của người có Thuyền tại ô biển đó.</li>
                <li><strong>🗼 Tháp Canh:</strong> Xây trên giao điểm trống nối đường của bạn (không bị giới hạn khoảng cách). Cắt đứt mạch đường đối thủ đi qua và làm <strong>Thành phố đối thủ đứng sát bên chỉ nhận +1</strong> thay vì +2.</li>
                <li><strong>💣 Phá Đường / Đốt Thuyền:</strong> Xoá 1 đoạn Đường hoặc Thuyền ở <strong>đầu mút</strong> của đối thủ (đoạn không nối trực tiếp vào Nhà/Thành phố).</li>
              </ul>
            </div>
          )}

          <div className="rules-block">
            <h4>🔄 Cách chơi &amp; Thời gian lượt</h4>
            <ol>
              <li><strong>Khởi đầu (2 lượt):</strong> Lượt 1 đi xuôi, lượt 2 đi ngược. Đặt 1 Nhà + 1 Đường nối liền. Nhà phải cách Nhà khác ít nhất 2 cạnh. Đặt Nhà thứ 2 xong được nhận tài nguyên quanh nhà đó.</li>
              <li><strong>Tung xúc xắc:</strong> Ra số khác 7 → các ô trùng số phát tài nguyên (Nhà +1, Thành phố +2). Ra <strong>số 7</strong> → ai cầm trên <strong>{isSeafarers ? '10' : '7'} lá</strong> phải bỏ một nửa; người tung dời Tên Cướp{isSeafarers ? ' / Tàu Cướp Biển' : ''} để chặn ô và bốc trộm 1 lá của đối thủ.</li>
              <li><strong>Hành động:</strong> Giao dịch với bàn hoặc Ngân hàng/Cảng (4:1, 3:1, 2:1), xây công trình, hoặc dùng tối đa <strong>1 Thẻ Phát Triển/lượt</strong> (thẻ mới mua chờ lượt sau mới dùng được).</li>
              <li><strong>Thời gian &amp; AFK:</strong> Mỗi lượt có <strong>60 giây</strong>; nếu AFK <strong>3 lượt liên tiếp</strong> sẽ bị kick khỏi phòng và thu hồi toàn bộ công trình.</li>
            </ol>
          </div>
        </div>

        <button className="btn-primary full-width" onClick={onClose}>Đã hiểu!</button>
      </div>
    </div>
  );
}
