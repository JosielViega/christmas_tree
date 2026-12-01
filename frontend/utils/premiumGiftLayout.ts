import type { PerformanceQuality } from './performance';

export const PREMIUM_GIFT_LAYOUT_VERSION = 2 as const;
export const PREMIUM_GIFT_VISIBLE_LIMIT = 12;
export const PREMIUM_GIFT_SCALE = 1.2;
export const MAGIC_GIFT_SCALE_MULTIPLIER = 1.35;
export const PREMIUM_GIFT_CLEARANCE = 1.95;
export const MAGIC_GIFT_CLEARANCE = 2.45;
export const PREMIUM_GIFT_FOCUS_DISTANCE = 7.2;
export const PREMIUM_GIFT_MOBILE_FOCUS_DISTANCE = 8.6;
export const PREMIUM_GIFT_COMPACT_FOCUS_DISTANCE = 9;
export const PREMIUM_GIFT_HALO_RADIUS = 0.9;
export const PREMIUM_GIFT_HALO_INTENSITY = 0.62;

const DESKTOP_FOCUS_FRAME = { distance: PREMIUM_GIFT_FOCUS_DISTANCE, targetYOffset: 0 } as const;
const MOBILE_FOCUS_FRAME = { distance: PREMIUM_GIFT_MOBILE_FOCUS_DISTANCE, targetYOffset: -0.95 } as const;
const COMPACT_FOCUS_FRAME = { distance: PREMIUM_GIFT_COMPACT_FOCUS_DISTANCE, targetYOffset: -1.05 } as const;

export const isMagicGift = (productCode: string | null | undefined): boolean => productCode === 'magic';

export const getPremiumGiftScale = (productCode: string | null | undefined, selected = false): number => (
  PREMIUM_GIFT_SCALE * (isMagicGift(productCode) ? MAGIC_GIFT_SCALE_MULTIPLIER : 1) * (selected ? 1.06 : 1)
);

export const getPremiumGiftClearance = (productCode: string | null | undefined): number => (
  isMagicGift(productCode) ? MAGIC_GIFT_CLEARANCE : PREMIUM_GIFT_CLEARANCE
);

export const getMagicGiftEffectPolicy = (quality: PerformanceQuality, reducedMotion: boolean) => ({
  particleCount: quality === 'high' ? 12 : quality === 'balanced' ? 7 : 3,
  animate: !reducedMotion && quality !== 'economy',
  opacity: quality === 'high' ? 0.78 : quality === 'balanced' ? 0.62 : 0.48,
});

export const getPremiumGiftFocusFrame = (
  viewportWidth: number,
  viewportHeight: number,
  productCode: string | null | undefined = null,
) => {
  const distanceMultiplier = isMagicGift(productCode) ? 1.14 : 1;
  if (viewportWidth >= 640) {
    return { ...DESKTOP_FOCUS_FRAME, distance: DESKTOP_FOCUS_FRAME.distance * distanceMultiplier };
  }
  const compactViewport = viewportWidth <= 390 || viewportHeight <= 700;
  const frame = compactViewport ? COMPACT_FOCUS_FRAME : MOBILE_FOCUS_FRAME;
  return { ...frame, distance: frame.distance * distanceMultiplier };
};

export const getPremiumGiftTransform = (positionIndex: number, layoutVersion: number = PREMIUM_GIFT_LAYOUT_VERSION) => {
  if (![1, PREMIUM_GIFT_LAYOUT_VERSION].includes(layoutVersion) || !Number.isInteger(positionIndex) || positionIndex < 0) {
    throw new Error('Invalid premium gift position.');
  }
  const ring = Math.floor(positionIndex / PREMIUM_GIFT_VISIBLE_LIMIT);
  const slot = positionIndex % PREMIUM_GIFT_VISIBLE_LIMIT;
  const angle = (slot / PREMIUM_GIFT_VISIBLE_LIMIT) * Math.PI * 2 + (ring % 2) * Math.PI / PREMIUM_GIFT_VISIBLE_LIMIT;
  const radius = (layoutVersion === 1 ? 4.9 : 7.2) + ring * 1.5;
  return {
    position: [Math.sin(angle) * radius, -6.82, Math.cos(angle) * radius] as [number, number, number],
    rotation: [0, angle, 0] as [number, number, number],
  };
};
