import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  copyDiagnosticText,
  createDiagnosticReport,
  DIAGNOSTIC_ISOLATIONS,
  FrameTimeBuffer,
  getDiagnosticIsolationVisibility,
  getLimitedBrowserIdentity,
  isPerformanceDiagnosticsEnabled,
  summarizeDiagnosticFrames,
} from '../utils/performanceDiagnostics.ts';
import type { PerformanceMetrics } from '../utils/performanceDiagnostics.ts';
import {
  OPTIMIZED_LOWER_QUALITY_ISOLATION,
  PRODUCTION_PROFILE_ISOLATIONS,
  resolveSceneRenderingVisibility,
} from '../utils/sceneRenderingPolicy.ts';

const metrics: PerformanceMetrics = {
  averageFps: 50,
  smoothedFps: 55,
  onePercentLowFps: 25,
  averageFrameMs: 20,
  p95FrameMs: 30,
  p99FrameMs: 40,
  drawCalls: 42,
  triangles: 123_456,
  textures: 8,
  geometries: 12,
  dpr: 1.5,
  framebufferWidth: 585,
  framebufferHeight: 1_266,
  viewportWidth: 390,
  viewportHeight: 844,
  devicePixelRatio: 2.625,
  hardwareConcurrency: 8,
  deviceMemoryGb: 8,
  jsHeapMb: null,
  timeToInteractiveMs: null,
  contextLosses: 0,
  rendererInfoAutoReset: true,
  gpuTimeMs: null,
  cpuFrameTimeMs: null,
};

test('diagnostics require the explicit perf=1 query parameter', () => {
  assert.equal(isPerformanceDiagnosticsEnabled('?perf=1'), true);
  assert.equal(isPerformanceDiagnosticsEnabled('?tree=public&perf=1'), true);
  assert.equal(isPerformanceDiagnosticsEnabled(''), false);
  assert.equal(isPerformanceDiagnosticsEnabled('?perf=0'), false);
  assert.equal(isPerformanceDiagnosticsEnabled('?performance=1'), false);
});

test('fixed frame buffer stays bounded and preserves chronological values', () => {
  const buffer = new FrameTimeBuffer(3);
  buffer.push(10);
  buffer.push(20);
  buffer.push(Number.NaN);
  buffer.push(30);
  buffer.push(40);
  assert.equal(buffer.length, 3);
  assert.equal(buffer.capacity, 3);
  assert.deepEqual(buffer.values(), [20, 30, 40]);
  buffer.clear();
  assert.deepEqual(buffer.values(), []);
});

test('diagnostic summary distinguishes smoothed FPS and 1 percent low', () => {
  const frames = [100, ...Array(60).fill(20)];
  const summary = summarizeDiagnosticFrames(frames);
  assert.ok(summary.averageFps < 50);
  assert.equal(summary.smoothedFps, 50);
  assert.equal(summary.p99FrameMs, 100);
  assert.equal(summary.onePercentLowFps, 10);
});

test('copied report is structured and excludes private application data', () => {
  const report = createDiagnosticReport({
    capturedAt: '2026-12-02T12:00:00.000Z',
    scenario: 'zoomed-out',
    quality: 'balanced',
    measuredDurationMs: 20_000,
    metrics,
    browser: 'Chrome 140 / Android',
    isolation: 'no-photos',
  });
  assert.match(report, /cenário: C — Zoom afastado/);
  assert.match(report, /fps_1%_low: 25\.0/);
  assert.match(report, /tempo_gpu_ms: indisponível/);
  assert.match(report, /framebuffer: 585x1266/);
  assert.match(report, /isolamento: Sem Polaroids/);
  assert.match(report, /técnica_isolamento: Desmonta Polaroids/);
  assert.doesNotMatch(report, /cookie|csrf|token|recovery|owner|message|payment|https?:\/\//i);
});

test('isolation presets remove only the declared render groups and restore the full scene', () => {
  const complete = getDiagnosticIsolationVisibility('full');
  assert.deepEqual(getDiagnosticIsolationVisibility('full'), complete);
  assert.equal(getDiagnosticIsolationVisibility('no-stars').stars, false);
  assert.equal(getDiagnosticIsolationVisibility('no-ambient').ambientEffects, false);
  assert.equal(getDiagnosticIsolationVisibility('no-premium-gifts').premiumGifts, false);
  assert.equal(getDiagnosticIsolationVisibility('no-premium-gifts').decorativePresents, true);
  assert.equal(getDiagnosticIsolationVisibility('premium-box-only').premiumBenchmarkMode, 'box-only');
  assert.equal(getDiagnosticIsolationVisibility('premium-no-effects').premiumBenchmarkMode, 'no-effects');
  assert.equal(getDiagnosticIsolationVisibility('no-photos').photos, false);
  assert.equal(getDiagnosticIsolationVisibility('no-social').socialOrnaments, false);
  assert.equal(getDiagnosticIsolationVisibility('no-foliage').foliage, false);
  assert.equal(getDiagnosticIsolationVisibility('opaque-foliage').leafBenchmarkMode, 'opaque');
  assert.equal(getDiagnosticIsolationVisibility('foliage-unlit-textured').leafBenchmarkMode, 'unlit-textured');
  assert.equal(getDiagnosticIsolationVisibility('foliage-lambert').leafBenchmarkMode, 'lambert');
  assert.equal(getDiagnosticIsolationVisibility('foliage-no-texture').leafBenchmarkMode, 'no-texture');
  assert.equal(getDiagnosticIsolationVisibility('foliage-front-side').leafBenchmarkMode, 'front-side');
  assert.equal(getDiagnosticIsolationVisibility('foliage-no-depth-write').leafBenchmarkMode, 'no-depth-write');
  assert.equal(getDiagnosticIsolationVisibility('premium-no-light').premiumBenchmarkMode, 'no-light');
  assert.equal(getDiagnosticIsolationVisibility('premium-no-ground-glow').premiumBenchmarkMode, 'no-ground-glow');
  assert.equal(getDiagnosticIsolationVisibility('premium-no-halo').premiumBenchmarkMode, 'no-halo');
  assert.equal(getDiagnosticIsolationVisibility('premium-no-magic').premiumBenchmarkMode, 'no-magic');
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert').leafBenchmarkMode, 'lambert');
  assert.equal(getDiagnosticIsolationVisibility('candidate-premium-emissive').premiumBenchmarkMode, 'emissive-lighting');
  assert.deepEqual(getDiagnosticIsolationVisibility('candidate-combined'), {
    ...complete,
    leafBenchmarkMode: 'lambert',
    premiumBenchmarkMode: 'emissive-lighting',
  });
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert-front-side').leafBenchmarkMode, 'lambert-front-side');
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert-emissive').leafBenchmarkMode, 'lambert-emissive');
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert-color').leafBenchmarkMode, 'lambert-color');
  assert.deepEqual(getDiagnosticIsolationVisibility('candidate-calibrated-combined'), {
    ...complete,
    leafBenchmarkMode: 'lambert-emissive',
    premiumBenchmarkMode: 'emissive-lighting',
  });
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert-normal-ambient').leafBenchmarkMode, 'lambert-normal-ambient');
  assert.equal(getDiagnosticIsolationVisibility('candidate-lambert-environment').leafBenchmarkMode, 'lambert-environment-diffuse');
  assert.deepEqual(getDiagnosticIsolationVisibility('candidate-environment-combined'), {
    ...complete,
    leafBenchmarkMode: 'lambert-environment-diffuse',
    premiumBenchmarkMode: 'emissive-lighting',
  });
  assert.deepEqual(getDiagnosticIsolationVisibility('full'), complete);
});

test('candidate presets expose the requested A through K comparison order', () => {
  const labels = DIAGNOSTIC_ISOLATIONS.slice(0, 11).map((item) => item.label);
  assert.deepEqual(labels, [
    'A — Original histórica (Standard + PointLight)',
    'B — Lambert',
    'C — Premium sem PointLight',
    'D — Lambert + Premium otimizado',
    'E — Lambert + FrontSide',
    'F — Lambert + preenchimento emissivo',
    'G — Lambert + resposta de cor ajustada',
    'H — Lambert calibrado + Premium otimizado',
    'I — Lambert + ambiente por normal',
    'J — Lambert + ambiente difuso aproximado',
    'K — Otimizada (ambiente difuso + Premium sem PointLight)',
  ]);
});

test('normal balanced and economy rendering promote K while high remains original', () => {
  assert.equal(OPTIMIZED_LOWER_QUALITY_ISOLATION, 'candidate-environment-combined');
  assert.deepEqual(PRODUCTION_PROFILE_ISOLATIONS, {
    balanced: 'balanced-geo-5',
    economy: 'hollow-shell-4',
  });
  const balanced = resolveSceneRenderingVisibility('balanced', false, 'full');
  assert.equal(balanced.leafBenchmarkMode, 'lambert-environment-diffuse');
  assert.equal(balanced.premiumBenchmarkMode, 'emissive-lighting');
  assert.equal(balanced.economyFoliageExperiment, 'balanced-shell-2');
  assert.equal(balanced.leafGeometryExperiment, 'geo-80');
  const economy = resolveSceneRenderingVisibility('economy', false, 'full');
  assert.equal(economy.leafBenchmarkMode, 'lambert-environment-diffuse');
  assert.equal(economy.premiumBenchmarkMode, 'emissive-lighting');
  assert.equal(economy.economyFoliageExperiment, 'shell-4');
  assert.equal(economy.leafGeometryExperiment, 'geo-124');
  const high = resolveSceneRenderingVisibility('high', false, 'candidate-environment-combined');
  assert.equal(high.leafBenchmarkMode, 'original');
  assert.equal(high.premiumBenchmarkMode, 'full');
});

test('diagnostic A stays historical and K stays optimized without affecting high quality', () => {
  for (const quality of ['balanced', 'economy'] as const) {
    const historical = resolveSceneRenderingVisibility(quality, true, 'full');
    assert.equal(historical.leafBenchmarkMode, 'original');
    assert.equal(historical.premiumBenchmarkMode, 'full');

    const optimized = resolveSceneRenderingVisibility(quality, true, 'candidate-environment-combined');
    assert.equal(optimized.leafBenchmarkMode, 'lambert-environment-diffuse');
    assert.equal(optimized.premiumBenchmarkMode, 'emissive-lighting');
  }
  const highDiagnostic = resolveSceneRenderingVisibility('high', true, 'candidate-environment-combined');
  assert.equal(highDiagnostic.leafBenchmarkMode, 'original');
  assert.equal(highDiagnostic.premiumBenchmarkMode, 'full');
});

test('A and K switching preserves gift textures, photographs and capture architecture', () => {
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  const presents = readFileSync(new URL('../components/Presents.tsx', import.meta.url), 'utf8');
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');

  assert.match(scene, /resolveSceneRenderingVisibility\(activeQuality, diagnosticsEnabled, effectiveDiagnosticIsolation\)/);
  assert.match(scene, /<StoryCaptureController/);
  assert.match(scene, /<StoryCaptureFillLights/);
  assert.match(presents, /\[publishedTextureEnabled, gift\.texture_url\]/);
  assert.match(presents, /publishedTexture \?\? fallbackTexture/);
  assert.match(tree, /const material = useMemo\(\(\) => \{/);
  assert.match(tree, /useEffect\(\(\) => \(\) => material\.dispose\(\), \[material\]\)/);
  assert.doesNotMatch(tree, /useFrame\([\s\S]*new THREE\.MeshLambertMaterial/);
});

test('tree-only benchmark keeps foliage and necessary lighting while removing secondary scene groups', () => {
  const isolated = getDiagnosticIsolationVisibility('tree-only');
  assert.equal(isolated.foliage, true);
  assert.equal(isolated.stars, false);
  assert.equal(isolated.ambientEffects, false);
  assert.equal(isolated.treeDecorations, false);
  assert.equal(isolated.decorativePresents, false);
  assert.equal(isolated.premiumGifts, false);
  assert.equal(isolated.photos, false);
  assert.equal(isolated.socialOrnaments, false);
});

test('premium isolation can avoid private texture requests and auxiliary render effects', () => {
  const presents = readFileSync(new URL('../components/Presents.tsx', import.meta.url), 'utf8');
  assert.match(presents, /publishedTextureEnabled = benchmarkMode !== 'box-only'/);
  assert.match(presents, /if \(!publishedTextureEnabled\)/);
  assert.match(presents, /\[publishedTextureEnabled, gift\.texture_url\]/);
  assert.match(presents, /benchmarkMode === 'box-only'[\s\S]*PremiumGiftGeometryBenchmark/);
  assert.match(presents, /showMagic && magical && <MagicGiftEffect/);
  assert.match(presents, /showHalo && selected && <SelectionHalo/);
  assert.match(presents, /showLight && <pointLight/);
  assert.match(presents, /showGroundGlow && <mesh/);
  assert.doesNotMatch(presents, /fetch\(|localStorage|sessionStorage/);
});

test('foliage variants isolate one material property while leaving production defaults intact', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  assert.match(tree, /benchmarkMode = 'original'/);
  assert.match(tree, /benchmarkMode === 'unlit-textured'.*meshBasicMaterial/s);
  assert.match(tree, /isLambertBenchmark = \['lambert', 'lambert-front-side', 'lambert-emissive', 'lambert-color'\]\.includes\(benchmarkMode\)/);
  assert.match(tree, /isLambertBenchmark && <meshLambertMaterial/);
  assert.match(tree, /benchmarkMode === 'no-texture' \? null : leafTexture/);
  assert.match(tree, /benchmarkMode === 'front-side'.*THREE\.FrontSide/s);
  assert.match(tree, /depthWrite=\{benchmarkMode !== 'no-depth-write'\}/);
  assert.match(tree, /meshStandardMaterial key=\{benchmarkMode\}/);
  assert.match(tree, /benchmarkMode === 'lambert-front-side'.*THREE\.FrontSide/s);
  assert.match(tree, /benchmarkMode === 'lambert-emissive' \? leafMaterial\.emissive : '#000000'/);
  assert.match(tree, /benchmarkMode === 'lambert-emissive' \? leafMaterial\.emissiveIntensity : 0/);
  assert.match(tree, /benchmarkMode === 'lambert-color' \? LAMBERT_COLOR_RESPONSE : '#ffffff'/);
  assert.match(tree, /LAMBERT_COLOR_RESPONSE = new THREE\.Color\(\)\.setRGB\(1\.06, 1\.12, 1\.06\)/);
  assert.doesNotMatch(tree, /alphaTest|alphaToCoverage|transparent=\{true\}/);
});

test('calibrated foliage remains diagnostic-only and high quality stays on the original material', () => {
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  const diagnostics = readFileSync(new URL('../utils/performanceDiagnostics.ts', import.meta.url), 'utf8');
  const full = getDiagnosticIsolationVisibility('full');
  assert.match(scene, /diagnosticsEnabled && activeQuality !== 'high' \? diagnosticIsolation : 'full'/);
  assert.match(scene, /isPerformanceDiagnosticsEnabled\(window\.location\.search\)/);
  assert.match(tree, /benchmarkMode = 'original'/);
  assert.match(diagnostics, /candidate-lambert-emissive/);
  assert.match(diagnostics, /candidate-lambert-color/);
  assert.match(diagnostics, /candidate-calibrated-combined/);
  assert.match(diagnostics, /candidate-lambert-normal-ambient/);
  assert.match(diagnostics, /candidate-lambert-environment/);
  assert.match(diagnostics, /candidate-environment-combined/);
  assert.equal(full.leafBenchmarkMode, 'original');
  assert.equal(full.premiumBenchmarkMode, 'full');
});

test('ambient foliage candidates preserve Lambert lighting and add only cheap normal-oriented diffuse fill', () => {
  const tree = readFileSync(new URL('../components/TreeMesh.tsx', import.meta.url), 'utf8');
  assert.match(tree, /new THREE\.MeshLambertMaterial\(\{ map, side \}\)/);
  assert.match(tree, /#include <lights_fragment_end>/);
  assert.match(tree, /inverseTransformDirection\( geometryNormal, viewMatrix \)/);
  assert.match(tree, /reflectedLight\.indirectDiffuse \+= diffuseColor\.rgb \* leafAmbientFill/);
  assert.match(tree, /leafQuadratic = 3\.0 \* leafVertical \* leafVertical - 1\.0/);
  assert.match(tree, /reflectedLight\.indirectDiffuse \+= diffuseColor\.rgb \* max\( leafEnvironmentDiffuse/);
  assert.match(tree, /customProgramCacheKey = \(\) => `ambient-leaf-\$\{approximation\}-v1`/);
  assert.match(tree, /useEffect\(\(\) => \(\) => material\.dispose\(\), \[material\]\)/);
  assert.doesNotMatch(tree, /AmbientLambertLeafMaterial[\s\S]*textureCube\(/);
});

test('diagnostic counters aggregate every render pass and restore renderer info behavior', () => {
  const probe = readFileSync(new URL('../components/PerformanceDiagnostics.tsx', import.meta.url), 'utf8');
  assert.match(probe, /previousInfoAutoReset\.current = gl\.info\.autoReset/);
  assert.match(probe, /gl\.info\.autoReset = false/);
  assert.match(probe, /gl\.info\.reset\(\)/);
  assert.match(probe, /gl\.info\.autoReset = previousInfoAutoReset\.current/);
  assert.match(probe, /renderCounters\.current = \{[\s\S]*calls: gl\.info\.render\.calls,[\s\S]*triangles: gl\.info\.render\.triangles/);
  assert.match(probe, /}, -1_000\);/);
});

test('optimized premium lighting removes only the per-gift light and preserves commercial effects', () => {
  const presents = readFileSync(new URL('../components/Presents.tsx', import.meta.url), 'utf8');
  assert.match(presents, /economicalLighting = benchmarkMode === 'emissive-lighting'/);
  assert.match(presents, /showLight = auxiliaryEffects && benchmarkMode !== 'no-light' && !economicalLighting/);
  assert.match(presents, /emissiveIntensity=\{magic \? 0\.52 : economicalLighting \? 0\.18 : 0\}/);
  assert.match(presents, /showGroundGlow && <mesh/);
  assert.match(presents, /showMagic && magical && <MagicGiftEffect/);
  assert.match(presents, /showHalo && selected && <SelectionHalo/);
});

test('limited browser identity never copies the complete user agent', () => {
  const identity = getLimitedBrowserIdentity({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SecretDeviceBuild) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36',
    platform: 'Linux armv8l',
  });
  assert.equal(identity, 'Chrome 140 / Android');
  assert.doesNotMatch(identity, /SecretDeviceBuild|Mozilla|AppleWebKit/);
});

test('clipboard failure remains recoverable through manual report selection', async () => {
  let copied = '';
  assert.equal(await copyDiagnosticText('report', { writeText: async (value) => { copied = value; } }), true);
  assert.equal(copied, 'report');
  assert.equal(await copyDiagnosticText('report'), false);
  assert.equal(await copyDiagnosticText('report', { writeText: async () => { throw new Error('blocked'); } }), false);
});

test('panel is mobile-safe, low-frequency and cannot alter scene quality', () => {
  const scene = readFileSync(new URL('../components/Scene.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../components/PerformanceDiagnostics.tsx', import.meta.url), 'utf8');
  assert.match(scene, /isPerformanceDiagnosticsEnabled\(window\.location\.search\)/);
  assert.match(scene, /diagnosticsEnabled && <PerformanceProbe/);
  assert.doesNotMatch(scene, /import\.meta\.env\.DEV.*perf/);
  assert.doesNotMatch(panel, /DiagnosticSettings|reducedDpr|dynamicLights|automaticOrnaments|giftsAndPhotos/);
  assert.match(panel, /safe-area-inset-top/);
  assert.match(panel, /maxHeight: 'calc\(100dvh/);
  assert.match(panel, /now - lastReportAt\.current < 1_000/);
  assert.match(scene, /activeQuality !== 'high' \? diagnosticIsolation : 'full'/);
  assert.match(scene, /setDiagnosticResult\(null\)/);
  assert.match(scene, /showPremiumGifts=\{isolationVisibility\.premiumGifts\}/);
  assert.match(panel, /Perfil Alto bloqueado na cena completa/);
  assert.doesNotMatch(panel, /setInterval|setTimeout|console\.log/);
});
