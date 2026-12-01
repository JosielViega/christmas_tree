import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
const halo = readFileSync(new URL('../components/SelectionHalo.tsx', import.meta.url), 'utf8');
const ornament = readFileSync(new URL('../components/SocialOrnament.tsx', import.meta.url), 'utf8');
const polaroid = readFileSync(new URL('../components/Polaroid.tsx', import.meta.url), 'utf8');
const presents = readFileSync(new URL('../components/Presents.tsx', import.meta.url), 'utf8');

test('one shared low-cost halo identifies every selected scene item', () => {
  assert.match(scene, /isSelected=\{focusedPhoto\?\.id === photo\.id\}/);
  assert.match(scene, /isSelected=\{focusedPhoto\?\.id === `ornament-/);
  assert.match(scene, /selectedPremiumGiftId=\{focusedPhoto\?\.id\.startsWith\('premium-gift-'\)/);
  assert.match(polaroid, /isSelected && <SelectionHalo/);
  assert.match(ornament, /isSelected && <SelectionHalo/);
  assert.match(presents, /selected && <SelectionHalo/);
  assert.match(presents, /radius=\{magical \? PREMIUM_GIFT_HALO_RADIUS \/ 1\.18 : PREMIUM_GIFT_HALO_RADIUS\}/);
  assert.match(presents, /intensity=\{magical \? PREMIUM_GIFT_HALO_INTENSITY \* 0\.78 : PREMIUM_GIFT_HALO_INTENSITY\}/);
});

test('halo is procedural, non-interactive and avoids a full-screen post-processing pass', () => {
  assert.match(halo, /ringGeometry/);
  assert.match(halo, /raycast=\{\(\) => null\}/);
  assert.match(halo, /depthWrite=\{false\}/);
  assert.match(halo, /animated/);
  assert.match(halo, /intensity = 1/);
  assert.doesNotMatch(halo, /EffectComposer|Outline|new THREE\.Texture/);
});

test('closing and navigating reuse focusedPhoto as the single selection source', () => {
  assert.match(app, /setFocusedPhoto\(null\)/);
  assert.match(app, /focusOrnament\(direction === 'next'/);
  assert.match(app, /handleNextPhoto/);
  assert.match(app, /handlePrevPhoto/);
});

test('focused cards leave the scene visible on mobile and move aside on desktop', () => {
  assert.equal((app.match(/max-h-\[48dvh\]/g) ?? []).length, 3);
  assert.equal((app.match(/sm:right-4/g) ?? []).length >= 3, true);
  assert.match(scene, /size\.width < 640/);
  assert.match(scene, /focusTarget\.y -= 1\.45/);
  assert.match(scene, /getPremiumGiftFocusFrame\(size\.width, size\.height, focusedPhoto\.premiumGiftProductCode\)/);
  assert.match(scene, /focusTarget\.y \+= premiumGiftFrame\.targetYOffset/);
});
