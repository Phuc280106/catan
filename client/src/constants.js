export const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

export const RESOURCE_META = {
  wood: { label: 'Gỗ', emoji: '🌲', color: '#15803d', bg: '#dcfce7' },
  brick: { label: 'Gạch', emoji: '🧱', color: '#b91c1c', bg: '#fee2e2' },
  sheep: { label: 'Cừu', emoji: '🐑', color: '#65a30d', bg: '#ecfccb' },
  wheat: { label: 'Lúa', emoji: '🌾', color: '#ca8a04', bg: '#fef9c3' },
  ore: { label: 'Đá', emoji: '⛰️', color: '#475569', bg: '#e2e8f0' },
};

export const TERRAIN_META = {
  forest: { label: 'Rừng', fill: '#166534', stroke: '#14532d', icon: '🌲' },
  hills: { label: 'Đồi đất', fill: '#c2410c', stroke: '#9a3412', icon: '🧱' },
  pasture: { label: 'Đồng cỏ', fill: '#65a30d', stroke: '#4d7c0f', icon: '🐑' },
  fields: { label: 'Cánh đồng', fill: '#eab308', stroke: '#ca8a04', icon: '🌾' },
  mountains: { label: 'Núi đá', fill: '#64748b', stroke: '#475569', icon: '⛰️' },
  desert: { label: 'Sa mạc', fill: '#e7c68b', stroke: '#d4a359', icon: '🏜️' },
};

export const BUILD_COSTS = {
  road: { wood: 1, brick: 1 },
  ship: { wood: 1, sheep: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  watchtower: { ore: 2, wood: 1 },
  sabotage: { ore: 2, brick: 1 },
  devCard: { sheep: 1, wheat: 1, ore: 1 },
};

export const DEV_CARD_META = {
  knight: { label: 'Hiệp Sĩ', emoji: '⚔️', desc: 'Di chuyển Tên Cướp & cướp 1 lá bài từ đối thủ.' },
  vp: { label: 'Điểm Chiến Thắng', emoji: '🏆', desc: '+1 Điểm Chiến Thắng (tự động tính).' },
  roadBuilding: { label: 'Mở Đường', emoji: '🛣️', desc: 'Xây miễn phí 2 con đường.' },
  yearOfPlenty: { label: 'Mùa Bội Thu', emoji: '🌾', desc: 'Nhận miễn phí 2 tài nguyên bất kỳ từ ngân hàng.' },
  monopoly: { label: 'Độc Quyền', emoji: '💰', desc: 'Chọn 1 loại tài nguyên, lấy toàn bộ từ người chơi khác.' },
};

export const PIP_DOTS = {
  2: 1, 12: 1,
  3: 2, 11: 2,
  4: 3, 10: 3,
  5: 4, 9: 4,
  6: 5, 8: 5,
};
