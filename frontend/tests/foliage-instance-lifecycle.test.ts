import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { initializeFoliageInstances, type FoliageInstanceParticle } from '../utils/foliageInstances.ts';
import { createLeafGeometry, type BalancedLeafGeometryExperiment } from '../utils/leafGeometry.ts';

const particles = (count: number): FoliageInstanceParticle[] => Array.from({ length: count }, (_, index) => ({
  position: [index * 0.25 - 0.4, index * 0.3 - 0.6, index * -0.2 + 0.3],
  quaternion: new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(index * 0.1, index * -0.08, index * 0.04))
    .toArray(),
  scale: 0.55 + index * 0.06,
  thickness: 0.21 + index * 0.005,
  color: new THREE.Color().setHSL(0.31 + index * 0.005, 0.7, 0.3 + index * 0.02),
}));

const assertInitialized = (mesh: THREE.InstancedMesh, expectedCount: number): void => {
  assert.equal(mesh.count, expectedCount);
  assert.ok(mesh.instanceColor);
  assert.equal(mesh.instanceColor?.count, mesh.instanceMatrix.count);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let index = 0; index < expectedCount; index++) {
    mesh.getMatrixAt(index, matrix);
    assert.ok(matrix.elements.every(Number.isFinite));
    assert.notDeepEqual(matrix.elements, new THREE.Matrix4().elements);
    mesh.getColorAt(index, color);
    assert.ok(color.toArray().every(Number.isFinite));
  }
  assert.ok(mesh.boundingBox);
  assert.ok(mesh.boundingSphere);
  assert.ok(mesh.boundingBox?.min.toArray().every(Number.isFinite));
  assert.ok(mesh.boundingBox?.max.toArray().every(Number.isFinite));
  assert.ok(mesh.boundingSphere?.center.toArray().every(Number.isFinite));
  assert.ok(Number.isFinite(mesh.boundingSphere?.radius));
  assert.ok((mesh.boundingSphere?.radius ?? 0) > 0);
};

test('BAL-GEO geometry changes preserve mesh buffers and reinitialize every instance', () => {
  const material = new THREE.MeshBasicMaterial();
  const initialGeometry = createLeafGeometry('reduced', false, 'geo-124');
  const mesh = new THREE.InstancedMesh(initialGeometry, material, 4);
  const foliage = particles(4);
  initializeFoliageInstances(mesh, foliage, 0.18, 1.5);

  const meshIdentity = mesh.uuid;
  const matrixBuffer = mesh.instanceMatrix;
  const colorBuffer = mesh.instanceColor;
  const sequence: BalancedLeafGeometryExperiment[] = ['geo-96', 'geo-80', 'geo-64', 'geo-124'];
  const disposed = new Set<string>();

  try {
    assertInitialized(mesh, foliage.length);
    for (const experiment of sequence) {
      const previous = mesh.geometry;
      const previousMatrixVersion = mesh.instanceMatrix.version;
      const previousColorVersion = mesh.instanceColor?.version ?? -1;
      previous.addEventListener('dispose', () => disposed.add(previous.uuid));
      mesh.geometry = createLeafGeometry('reduced', false, experiment);
      previous.dispose();
      initializeFoliageInstances(mesh, foliage, 0.18, 1.5);

      assert.equal(mesh.uuid, meshIdentity);
      assert.equal(mesh.instanceMatrix, matrixBuffer);
      assert.equal(mesh.instanceColor, colorBuffer);
      assert.ok(disposed.has(previous.uuid));
      assert.ok(mesh.instanceMatrix.version > previousMatrixVersion);
      assert.ok((mesh.instanceColor?.version ?? -1) > previousColorVersion);
      assertInitialized(mesh, foliage.length);
    }
  } finally {
    mesh.geometry.dispose();
    material.dispose();
  }
});

test('BAL-GEO-5 and restoration initialize reconstructed meshes with valid buffers', () => {
  const distributionChanges = [
    { experiment: 'geo-80' as const, foliage: particles(3) },
    { experiment: 'geo-124' as const, foliage: particles(4) },
  ];

  for (const state of distributionChanges) {
    const geometry = createLeafGeometry('reduced', false, state.experiment);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.InstancedMesh(geometry, material, state.foliage.length);
    try {
      initializeFoliageInstances(mesh, state.foliage, 0.18, 1.5);
      assertInitialized(mesh, state.foliage.length);
    } finally {
      geometry.dispose();
      material.dispose();
    }
  }
});

test('TreeMesh changes geometry as a property and reruns setup for geometry changes', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  assert.match(tree, /args=\{\[undefined, undefined, outerParticles\.length\]\}/);
  assert.match(tree, /geometry=\{leafGeometry\}/);
  assert.match(tree, /\[innerParticles, leafGeometry, outerParticles\]/);
  assert.doesNotMatch(tree, /args=\{\[leafGeometry, undefined, outerParticles\.length\]\}/);
});
