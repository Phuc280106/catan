export const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

export const TILE_TO_RESOURCE = {
  forest: 'wood',
  hills: 'brick',
  pasture: 'sheep',
  fields: 'wheat',
  mountains: 'ore',
  desert: null,
};

export const TILE_POOL = [
  'forest', 'forest', 'forest', 'forest',
  'hills', 'hills', 'hills',
  'pasture', 'pasture', 'pasture', 'pasture',
  'fields', 'fields', 'fields', 'fields',
  'mountains', 'mountains', 'mountains',
  'desert',
];

export const NUMBER_TOKENS = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

export const HARBOR_POOL = [
  '3:1', '3:1', '3:1', '3:1',
  'wood', 'brick', 'sheep', 'wheat', 'ore',
];

export const DEV_CARD_POOL = [
  ...Array(14).fill('knight'),
  ...Array(5).fill('vp'),
  ...Array(2).fill('roadBuilding'),
  ...Array(2).fill('yearOfPlenty'),
  ...Array(2).fill('monopoly'),
];

export const BUILD_COSTS = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  devCard: { sheep: 1, wheat: 1, ore: 1 },
};

export const PLAYER_COLORS = [
  { id: 'red', name: 'Đỏ', hex: '#ef4444' },
  { id: 'blue', name: 'Xanh dương', hex: '#3b82f6' },
  { id: 'orange', name: 'Cam', hex: '#f97316' },
  { id: 'green', name: 'Xanh lá', hex: '#10b981' },
];

export const PIP_VALUES = {
  2: 1, 12: 1,
  3: 2, 11: 2,
  4: 3, 10: 3,
  5: 4, 9: 4,
  6: 5, 8: 5,
};
