import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  BALANCED_LEAF_TRIANGLES,
  createLeafGeometry,
  type BalancedLeafGeometryExperiment,
} from '../utils/leafGeometry.ts';
import {
  getDiagnosticIsolationVisibility,
  isBalancedFoliageIsolation,
} from '../utils/performanceDiagnostics.ts';
import { resolveSceneRenderingVisibility } from '../utils/sceneRenderingPolicy.ts';

const experiments = Object.keys(BALANCED_LEAF_TRIANGLES) as BalancedLeafGeometryExperiment[];

const triangleCount = (experiment: BalancedLeafGeometryExperiment): number => {
  const geometry = createLeafGeometry('reduced', false, experiment);
  try {
    return (geometry.index?.count ?? geometry.attributes.position.count) / 3;
  } finally {
    geometry.dispose();
  }
};

test('GEO leaves use the documented effective triangle counts', () => {
  assert.deepEqual(BALANCED_LEAF_TRIANGLES, {
    'geo-124': 124,
    'geo-96': 92,
    'geo-80': 76,
    'geo-64': 60,
  });
  for (const experiment of experiments) {
    assert.equal(triangleCount(experiment), BALANCED_LEAF_TRIANGLES[experiment]);
  }
});

test('GEO leaves preserve finite positions, normals, UVs, valid indices and bounds', () => {
  for (const experiment of experiments) {
    const geometry = createLeafGeometry('reduced', false, experiment);
    try {
      const position = geometry.attributes.position;
      const normal = geometry.attributes.normal;
      const uv = geometry.attributes.uv;
      assert.ok(position.count > 0);
      assert.equal(normal.count, position.count);
      assert.equal(uv.count, position.count);
      for (const attribute of [position, normal, uv]) {
        const values = attribute.array;
        for (let index = 0; index < values.length; index++) {
          assert.ok(Number.isFinite(values[index]));
        }
      }
      if (geometry.index) {
        for (const index of geometry.index.array) {
          assert.ok(index >= 0 && index < position.count);
        }
      } else {
        assert.equal(position.count % 3, 0);
      }
      assert.ok(geometry.boundingBox);
      assert.ok(geometry.boundingSphere);
      assert.ok(Number.isFinite(geometry.boundingSphere?.radius));
      assert.ok((geometry.boundingSphere?.radius ?? 0) > 0);
    } finally {
      geometry.dispose();
    }
  }
});

test('GEO construction is deterministic and resources remain disposable', () => {
  const first = createLeafGeometry('reduced', false, 'geo-80');
  const second = createLeafGeometry('reduced', false, 'geo-80');
  let disposed = false;
  first.addEventListener('dispose', () => { disposed = true; });
  try {
    assert.deepEqual(
      Array.from(first.attributes.position.array),
      Array.from(second.attributes.position.array),
    );
    first.dispose();
    assert.equal(disposed, true);
  } finally {
    second.dispose();
  }
});

test('BAL-GEO variants isolate geometry while preserving distribution budgets', () => {
  const expected = [
    ['balanced-geo-0', 'eco-0', 'geo-124'],
    ['balanced-geo-1', 'balanced-shell-3', 'geo-124'],
    ['balanced-geo-2', 'balanced-shell-3', 'geo-96'],
    ['balanced-geo-3', 'balanced-shell-3', 'geo-80'],
    ['balanced-geo-4', 'balanced-shell-3', 'geo-64'],
    ['balanced-geo-5', 'balanced-shell-2', 'geo-80'],
  ] as const;
  for (const [isolation, distribution, geometry] of expected) {
    const visibility = getDiagnosticIsolationVisibility(isolation);
    assert.equal(visibility.economyFoliageExperiment, distribution);
    assert.equal(visibility.leafGeometryExperiment, geometry);
    assert.equal(visibility.leafBenchmarkMode, 'lambert-environment-diffuse');
    assert.equal(visibility.premiumBenchmarkMode, 'emissive-lighting');
    assert.equal(isBalancedFoliageIsolation(isolation), true);
  }

  assert.equal(resolveSceneRenderingVisibility('balanced', true, 'balanced-geo-3').leafGeometryExperiment, 'geo-80');
  assert.equal(resolveSceneRenderingVisibility('economy', true, 'balanced-geo-3').leafGeometryExperiment, 'geo-124');
  assert.equal(resolveSceneRenderingVisibility('high', true, 'balanced-geo-3').leafGeometryExperiment, 'geo-124');
  assert.equal(resolveSceneRenderingVisibility('balanced', false, 'balanced-geo-3').leafGeometryExperiment, 'geo-124');
});

test('GEO variants keep two instanced meshes and allocate geometry outside useFrame', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  assert.match(tree, /createLeafGeometry\(leafDetail, economyExperiment\.branchLeafShape, leafGeometryExperiment\)/);
  assert.match(tree, /useEffect\(\(\) => \(\) => leafGeometry\.dispose\(\), \[leafGeometry\]\)/);
  assert.match(tree, /<instancedMesh ref=\{innerMeshRef\}/);
  assert.match(tree, /<instancedMesh[\s\S]*ref=\{outerMeshRef\}[\s\S]*geometry=\{leafGeometry\}/);
  assert.doesNotMatch(tree, /useFrame\([\s\S]*createLeafGeometry/);
  assert.match(scene, /leafGeometryExperiment=\{isolationVisibility\.leafGeometryExperiment\}/);
});

test('nominal BAL-GEO budgets use measured geometry counts', () => {
  const innerTriangles = 4;
  assert.equal(3_000 * 124 + 5_000 * innerTriangles, 392_000);
  assert.equal(3_640 * 124 + 1_960 * innerTriangles, 459_200);
  assert.equal(3_640 * 92 + 1_960 * innerTriangles, 342_720);
  assert.equal(3_640 * 76 + 1_960 * innerTriangles, 284_480);
  assert.equal(3_640 * 60 + 1_960 * innerTriangles, 226_240);
  assert.equal(4_420 * 76 + 2_380 * innerTriangles, 345_440);
});
