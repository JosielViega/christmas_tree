import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  getEconomyFoliageExperimentConfig,
  getStratifiedFoliageSample,
} from '../utils/economyFoliage.ts';
import {
  getDiagnosticIsolationVisibility,
  isEconomyFoliageIsolation,
} from '../utils/performanceDiagnostics.ts';
import { resolveSceneRenderingVisibility } from '../utils/sceneRenderingPolicy.ts';

test('ECO variants keep K material and expose bounded geometry budgets', () => {
  assert.deepEqual(getEconomyFoliageExperimentConfig('eco-0'), {
    densityScale: 1,
    stratifiedDistribution: false,
    branchLeafShape: false,
    branchOrientation: false,
    layeredVariation: false,
  });
  assert.equal(getEconomyFoliageExperimentConfig('eco-1').densityScale, 1);
  assert.equal(getEconomyFoliageExperimentConfig('eco-2').densityScale, 1);
  assert.equal(getEconomyFoliageExperimentConfig('eco-3').densityScale, 1);
  assert.equal(getEconomyFoliageExperimentConfig('eco-4-10').densityScale, 1.1);
  assert.equal(getEconomyFoliageExperimentConfig('eco-4-20').densityScale, 1.2);

  for (const isolation of [
    'economy-foliage-0',
    'economy-foliage-1',
    'economy-foliage-2',
    'economy-foliage-3',
    'economy-foliage-4-10',
    'economy-foliage-4-20',
  ] as const) {
    const rendering = getDiagnosticIsolationVisibility(isolation);
    assert.equal(rendering.leafBenchmarkMode, 'lambert-environment-diffuse');
    assert.equal(rendering.premiumBenchmarkMode, 'emissive-lighting');
    assert.equal(isEconomyFoliageIsolation(isolation), true);
  }
});

test('stratified distribution is deterministic, bounded and varies by retry', () => {
  const first = getStratifiedFoliageSample(42, 0, 5_000);
  const repeated = getStratifiedFoliageSample(42, 0, 5_000);
  const retry = getStratifiedFoliageSample(42, 1, 5_000);
  assert.deepEqual(first, repeated);
  assert.notDeepEqual(first, retry);
  for (const sample of [first, retry]) {
    assert.ok(sample.heightUnit >= 0 && sample.heightUnit < 1);
    assert.ok(sample.angle >= 0 && sample.angle < Math.PI * 2);
  }
});

test('ECO experiments are isolated to economy diagnostics and restore ECO-0', () => {
  const economyExperiment = resolveSceneRenderingVisibility('economy', true, 'economy-foliage-3');
  assert.equal(economyExperiment.economyFoliageExperiment, 'eco-3');

  const balancedGuard = resolveSceneRenderingVisibility('balanced', true, 'economy-foliage-3');
  assert.equal(balancedGuard.leafBenchmarkMode, 'original');
  assert.equal(balancedGuard.economyFoliageExperiment, 'eco-0');

  const highGuard = resolveSceneRenderingVisibility('high', true, 'economy-foliage-3');
  assert.equal(highGuard.leafBenchmarkMode, 'original');
  assert.equal(highGuard.economyFoliageExperiment, 'eco-0');

  const normalEconomy = resolveSceneRenderingVisibility('economy', false, 'economy-foliage-3');
  assert.equal(normalEconomy.leafBenchmarkMode, 'lambert-environment-diffuse');
  assert.equal(normalEconomy.economyFoliageExperiment, 'eco-0');
});

test('experiments reuse instancing, do not allocate per frame and preserve scene integrations', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../components/PerformanceDiagnostics.tsx', import.meta.url), 'utf8');

  assert.match(tree, /effectiveParticleCount = Math\.round\(particleCount \* economyExperiment\.densityScale\)/);
  assert.match(tree, /branchLeafShape \? 0\.78 : 0\.8/);
  assert.match(tree, /branchLeafShape \? -0\.38 : -0\.4/);
  assert.match(tree, /<instancedMesh ref=\{innerMeshRef\}/);
  assert.match(tree, /<instancedMesh ref=\{outerMeshRef\}/);
  assert.match(tree, /getStratifiedFoliageSample\(i, attempts, effectiveParticleCount\)/);
  assert.doesNotMatch(tree, /useFrame\([\s\S]*getEconomyFoliageExperimentConfig/);
  assert.match(scene, /economyFoliageExperiment=\{isolationVisibility\.economyFoliageExperiment\}/);
  assert.match(scene, /<Presents[\s\S]*premiumGifts=\{premiumGifts\}/);
  assert.match(scene, /<SocialOrnament/);
  assert.match(panel, /activeQuality === 'economy' \|\| !isEconomyFoliageIsolation\(item\.value\)/);
});
