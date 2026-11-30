import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const modal = readFileSync(new URL('../components/ShareTreeModal.tsx', import.meta.url), 'utf8');

test('sharing controls and modal are restricted to the authenticated owner', () => {
  assert.match(app, /if \(!isOwner\) return;\s+scrollToTop\(\);\s+setShareModalOpen\(true\)/);
  assert.match(app, /shareModalOpen && tree && isOwner && \(/);
  assert.match(app, /if \(!isOwner && shareModalOpen\) setShareModalOpen\(false\)/);
  assert.doesNotMatch(app, /> Compartilhar árvore<\/button>/);
});

test('internal image and video capture callbacks reject non-owner access', () => {
  assert.match(app, /if \(!isOwner\) throw new Error\('A captura da árvore está disponível somente para o proprietário\.'\)/);
  assert.match(app, /if \(!isOwner\) throw new Error\('A gravação da árvore está disponível somente para o proprietário\.'\)/);
});

test('share modal exposes only the owner presentation', () => {
  assert.doesNotMatch(modal, /isOwner/);
  assert.match(modal, /Compartilhar minha árvore/);
  assert.doesNotMatch(modal, /Compartilhar esta árvore/);
});

test('visitor action hierarchy keeps decoration primary and participation informational', () => {
  const decoration = app.indexOf('🎄 Adicionar enfeite');
  const premium = app.indexOf('Presente especial');
  const ownTree = app.indexOf('Minha árvore');
  const status = app.indexOf('Você já decorou esta árvore');

  assert.ok(decoration >= 0 && decoration < premium);
  assert.ok(premium >= 0 && ownTree > premium);
  assert.ok(status > ownTree);
  assert.match(app, /role="status"/);
});
