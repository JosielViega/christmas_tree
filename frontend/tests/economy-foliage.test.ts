import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  getEconomyFoliageExperimentConfig,
  getHollowShellFoliageSample,
  getStratifiedFoliageSample,
} from '../utils/economyFoliage.ts';
import {
  getDiagnosticIsolationVisibility,
  isBalancedFoliageIsolation,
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
    hollowShell: false,
    coverageRefinement: false,
    shellProfile: 'economy',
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

test('CASCA variants keep K, use exact budgets and stay economy-only', () => {
  const expected = [
    ['hollow-shell-0', 'eco-0', 1],
    ['hollow-shell-1', 'shell-1', 1],
    ['hollow-shell-2', 'shell-2', 0.85],
    ['hollow-shell-3', 'shell-3', 0.7],
    ['hollow-shell-4', 'shell-4', 0.85],
  ] as const;

  for (const [isolation, experiment, densityScale] of expected) {
    const rendering = getDiagnosticIsolationVisibility(isolation);
    assert.equal(rendering.leafBenchmarkMode, 'lambert-environment-diffuse');
    assert.equal(rendering.premiumBenchmarkMode, 'emissive-lighting');
    assert.equal(rendering.economyFoliageExperiment, experiment);
    assert.equal(isEconomyFoliageIsolation(isolation), true);
    assert.equal(getEconomyFoliageExperimentConfig(experiment).densityScale, densityScale);
  }

  assert.equal(resolveSceneRenderingVisibility('balanced', true, 'hollow-shell-2').economyFoliageExperiment, 'eco-0');
  assert.equal(resolveSceneRenderingVisibility('high', true, 'hollow-shell-2').economyFoliageExperiment, 'eco-0');
  assert.equal(resolveSceneRenderingVisibility('economy', false, 'hollow-shell-2').economyFoliageExperiment, 'shell-4');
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

test('hollow shell is deterministic, finite and leaves the radial core empty', () => {
  const samples = Array.from({ length: 5_000 }, (_, index) => (
    getHollowShellFoliageSample(index, 0, 5_000)
  ));
  assert.deepEqual(samples[42], getHollowShellFoliageSample(42, 0, 5_000));
  assert.notDeepEqual(samples[42], getHollowShellFoliageSample(42, 1, 5_000));
  assert.equal(samples.filter((sample) => sample.outerLayer).length, 3_500);
  assert.equal(samples.filter((sample) => !sample.outerLayer).length, 1_500);

  for (const sample of samples) {
    assert.ok(Number.isFinite(sample.heightUnit));
    assert.ok(Number.isFinite(sample.angle));
    assert.ok(Number.isFinite(sample.radialFraction));
    assert.ok(sample.heightUnit >= 0 && sample.heightUnit < 1);
    assert.ok(sample.angle >= 0 && sample.angle < Math.PI * 2);
    assert.ok(sample.radialFraction >= 0.68 && sample.radialFraction <= 1.025);
  }
});

test('CASCA instance budgets and layer counts are exact', () => {
  const budgets = [
    ['shell-1', 5_000, 3_500, 1_500],
    ['shell-2', 4_250, 2_975, 1_275],
    ['shell-3', 3_500, 2_450, 1_050],
    ['shell-4', 4_250, 2_975, 1_275],
  ] as const;
  for (const [experiment, total, outer, inner] of budgets) {
    const config = getEconomyFoliageExperimentConfig(experiment);
    assert.equal(Math.round(5_000 * config.densityScale), total);
    const samples = Array.from({ length: total }, (_, index) => (
      getHollowShellFoliageSample(index, 0, total, config.coverageRefinement)
    ));
    assert.equal(samples.filter((sample) => sample.outerLayer).length, outer);
    assert.equal(samples.filter((sample) => !sample.outerLayer).length, inner);
  }
});

test('BAL-CASCA variants are balanced-only and keep material K', () => {
  const expected = [
    ['balanced-shell-0', 'eco-0', 1],
    ['balanced-shell-1', 'balanced-shell-1', 1],
    ['balanced-shell-2', 'balanced-shell-2', 0.85],
    ['balanced-shell-3', 'balanced-shell-3', 0.7],
    ['balanced-shell-4', 'balanced-shell-4', 0.85],
  ] as const;

  for (const [isolation, experiment, densityScale] of expected) {
    const rendering = getDiagnosticIsolationVisibility(isolation);
    assert.equal(rendering.leafBenchmarkMode, 'lambert-environment-diffuse');
    assert.equal(rendering.premiumBenchmarkMode, 'emissive-lighting');
    assert.equal(rendering.economyFoliageExperiment, experiment);
    assert.equal(isBalancedFoliageIsolation(isolation), true);
    assert.equal(isEconomyFoliageIsolation(isolation), false);
    assert.equal(getEconomyFoliageExperimentConfig(experiment).densityScale, densityScale);
  }

  assert.equal(resolveSceneRenderingVisibility('balanced', true, 'balanced-shell-2').economyFoliageExperiment, 'balanced-shell-2');
  assert.equal(resolveSceneRenderingVisibility('economy', true, 'balanced-shell-2').economyFoliageExperiment, 'eco-0');
  assert.equal(resolveSceneRenderingVisibility('high', true, 'balanced-shell-2').economyFoliageExperiment, 'eco-0');
  assert.equal(resolveSceneRenderingVisibility('balanced', false, 'balanced-shell-2').economyFoliageExperiment, 'balanced-shell-2');
});

test('balanced shell uses profile-specific deterministic layers and an empty core', () => {
  const budgets = [
    ['balanced-shell-1', 8_000, 5_200, 2_800],
    ['balanced-shell-2', 6_800, 4_420, 2_380],
    ['balanced-shell-3', 5_600, 3_640, 1_960],
    ['balanced-shell-4', 6_800, 4_420, 2_380],
  ] as const;

  for (const [experiment, total, outer, inner] of budgets) {
    const config = getEconomyFoliageExperimentConfig(experiment);
    assert.equal(config.shellProfile, 'balanced');
    assert.equal(Math.round(8_000 * config.densityScale), total);
    const samples = Array.from({ length: total }, (_, index) => (
      getHollowShellFoliageSample(index, 0, total, config.coverageRefinement, config.shellProfile)
    ));
    assert.equal(samples.filter((sample) => sample.outerLayer).length, outer);
    assert.equal(samples.filter((sample) => !sample.outerLayer).length, inner);
    for (const sample of samples) {
      assert.ok(Number.isFinite(sample.radialFraction));
      assert.ok(sample.radialFraction >= 0.65 && sample.radialFraction <= 1.025);
    }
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
  assert.equal(normalEconomy.economyFoliageExperiment, 'shell-4');
});

test('experiments reuse instancing, do not allocate per frame and preserve scene integrations', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../components/PerformanceDiagnostics.tsx', import.meta.url), 'utf8');
  const leafGeometry = readFileSync(new URL('../utils/leafGeometry.ts', import.meta.url), 'utf8');
  const foliageInstances = readFileSync(new URL('../utils/foliageInstances.ts', import.meta.url), 'utf8');

  assert.match(tree, /effectiveParticleCount = Math\.round\(particleCount \* economyExperiment\.densityScale\)/);
  assert.match(leafGeometry, /branchLeafShape \? 0\.78 : 0\.8/);
  assert.match(leafGeometry, /branchLeafShape \? -0\.38 : -0\.4/);
  assert.match(tree, /<instancedMesh ref=\{innerMeshRef\}/);
  assert.match(tree, /<instancedMesh[\s\S]*ref=\{outerMeshRef\}[\s\S]*geometry=\{leafGeometry\}/);
  assert.match(tree, /getStratifiedFoliageSample\(i, attempts, effectiveParticleCount\)/);
  assert.match(tree, /getHollowShellFoliageSample\(i, attempts, effectiveParticleCount, economyExperiment\.coverageRefinement, economyExperiment\.shellProfile\)/);
  assert.match(foliageInstances, /mesh\.computeBoundingBox\(\)/);
  assert.match(foliageInstances, /mesh\.computeBoundingSphere\(\)/);
  assert.doesNotMatch(tree, /useFrame\([\s\S]*getEconomyFoliageExperimentConfig/);
  assert.match(scene, /economyFoliageExperiment=\{isolationVisibility\.economyFoliageExperiment\}/);
  assert.match(scene, /<Presents[\s\S]*premiumGifts=\{premiumGifts\}/);
  assert.match(scene, /<SocialOrnament/);
  assert.match(panel, /activeQuality === 'economy' \|\| !isEconomyFoliageIsolation\(item\.value\)/);
  assert.match(panel, /activeQuality === 'balanced' \|\| !isBalancedFoliageIsolation\(item\.value\)/);
});
