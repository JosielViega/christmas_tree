import type { PerformanceQuality } from './performance.ts';
import { summarizeFrameTimes } from './performance.ts';
import type { EconomyFoliageExperiment } from './economyFoliage.ts';
import type { BalancedLeafGeometryExperiment } from './leafGeometry.ts';

export const DIAGNOSTIC_SAMPLE_DURATION_MS = 20_000;
export const DIAGNOSTIC_ROLLING_CAPACITY = 360;
export const DIAGNOSTIC_SAMPLE_CAPACITY = 1_800;

export const DIAGNOSTIC_SCENARIOS = [
  { value: 'stationary', label: 'A — Árvore parada' },
  { value: 'rotation', label: 'B — Rotação manual' },
  { value: 'zoomed-out', label: 'C — Zoom afastado' },
  { value: 'presents', label: 'D — Presentes publicados' },
  { value: 'ambient', label: 'E — Efeito ambiental' },
] as const;

export type DiagnosticScenario = (typeof DIAGNOSTIC_SCENARIOS)[number]['value'];

export const DIAGNOSTIC_ISOLATIONS = [
  { value: 'full', label: 'A — Original histórica (Standard + PointLight)', implementation: 'Referência anterior à promoção: cena completa com folhagem Standard e luz pontual individual nos presentes.' },
  { value: 'candidate-lambert', label: 'B — Lambert', implementation: 'Candidata: troca somente a folhagem externa por Lambert, preservando textura, geometria, faces e profundidade.' },
  { value: 'candidate-premium-emissive', label: 'C — Premium sem PointLight', implementation: 'Candidata: remove a luz pontual individual e preserva a percepção luminosa com emissividade nas fitas.' },
  { value: 'candidate-combined', label: 'D — Lambert + Premium otimizado', implementation: 'Candidata combinada identificada: folhagem Lambert e presentes com fitas emissivas sem PointLight.' },
  { value: 'candidate-lambert-front-side', label: 'E — Lambert + FrontSide', implementation: 'Experimento adicional: Lambert com culling frontal; não é uma promoção permanente.' },
  { value: 'candidate-lambert-emissive', label: 'F — Lambert + preenchimento emissivo', implementation: 'Calibração visual: preserva Lambert e aplica somente o preenchimento emissivo já usado pelo material Standard do perfil ativo.' },
  { value: 'candidate-lambert-color', label: 'G — Lambert + resposta de cor ajustada', implementation: 'Calibração visual: preserva Lambert sem emissão e aplica somente um multiplicador RGB discreto ao material.' },
  { value: 'candidate-calibrated-combined', label: 'H — Lambert calibrado + Premium otimizado', implementation: 'Combina o preenchimento emissivo de F com as fitas premium emissivas sem PointLight; não altera os demais efeitos.' },
  { value: 'candidate-lambert-normal-ambient', label: 'I — Lambert + ambiente por normal', implementation: 'Experimento: acrescenta ao Lambert um preenchimento hemisférico barato orientado pela normal mundial, preservando contraste entre topo e base.' },
  { value: 'candidate-lambert-environment', label: 'J — Lambert + ambiente difuso aproximado', implementation: 'Experimento: aproxima o ambiente procedural com uma base difusa pré-calibrada de baixa ordem, sem amostrar cubemap nem executar PBR.' },
  { value: 'candidate-environment-combined', label: 'K — Otimizada (ambiente difuso + Premium sem PointLight)', implementation: 'Configuração promovida nos perfis Equilibrado e Econômico: aproximação ambiental de J com fitas premium emissivas sem PointLight.' },
  { value: 'economy-foliage-0', label: 'ECO-0 — K atual', implementation: 'Referência Econômica promovida: distribuição, formato, variação e 5.000 instâncias atuais.' },
  { value: 'economy-foliage-1', label: 'ECO-1 — Distribuição estratificada', implementation: 'Mantém 5.000 instâncias e a mesma geometria; distribui altura e ângulo por sequência determinística de baixa discrepância.' },
  { value: 'economy-foliage-2', label: 'ECO-2 — Formato e orientação de galhos', implementation: 'Mantém 5.000 instâncias e dez triângulos por folha; usa silhueta ligeiramente mais larga e orientação pré-calculada por camada.' },
  { value: 'economy-foliage-3', label: 'ECO-3 — Variação visual em camadas', implementation: 'Mantém o orçamento geométrico e aplica variações pré-calculadas de cor, escala e orientação.' },
  { value: 'economy-foliage-4-10', label: 'ECO-4A — Densidade +10%', implementation: 'Referência K com 5.500 instâncias; mesma geometria e material compartilhados.' },
  { value: 'economy-foliage-4-20', label: 'ECO-4B — Densidade +20%', implementation: 'Limite experimental com 6.000 instâncias; mesma geometria e material compartilhados.' },
  { value: 'hollow-shell-0', label: 'CASCA-0 — Referência ECO-0', implementation: 'Referência K atual com 5.000 instâncias e distribuição volumétrica original, sem alterações.' },
  { value: 'hollow-shell-1', label: 'CASCA-1 — Casca completa', implementation: '5.000 instâncias em duas camadas externas determinísticas; o centro permanece vazio.' },
  { value: 'hollow-shell-2', label: 'CASCA-2 — Casca otimizada', implementation: '4.250 instâncias (-15%) nas mesmas duas camadas externas.' },
  { value: 'hollow-shell-3', label: 'CASCA-3 — Casca econômica', implementation: '3.500 instâncias (-30%) nas mesmas duas camadas externas.' },
  { value: 'hollow-shell-4', label: 'CASCA-4 — Cobertura refinada (padrão Econômico)', implementation: 'Padrão Econômico promovido: 4.250 instâncias, miolo oco, cobertura refinada e geometria plana de dez triângulos.' },
  { value: 'balanced-shell-0', label: 'BAL-CASCA-0 — Referência Equilibrada', implementation: 'Referência K atual com 8.000 instâncias, geometria reduced e distribuição volumétrica original.' },
  { value: 'balanced-shell-1', label: 'BAL-CASCA-1 — Casca completa', implementation: '8.000 instâncias reduced em duas camadas externas próprias do Equilibrado; o centro permanece vazio.' },
  { value: 'balanced-shell-2', label: 'BAL-CASCA-2 — Casca otimizada', implementation: '6.800 instâncias reduced (-15%) nas duas camadas externas.' },
  { value: 'balanced-shell-3', label: 'BAL-CASCA-3 — Casca econômica', implementation: '5.600 instâncias reduced (-30%) nas duas camadas externas.' },
  { value: 'balanced-shell-4', label: 'BAL-CASCA-4 — Cobertura refinada', implementation: '6.800 instâncias reduced com sobreposição e orientação pré-calculadas; exclusivamente diagnóstica.' },
  { value: 'balanced-geo-0', label: 'BAL-GEO-0 — Referência original', implementation: 'Referência BAL-CASCA-0: 8.000 instâncias, distribuição volumétrica e folha externa original de 124 triângulos.' },
  { value: 'balanced-geo-1', label: 'BAL-GEO-1 — CASCA-3 / GEO-124', implementation: 'Distribuição BAL-CASCA-3 com 5.600 instâncias e folha externa original de 124 triângulos.' },
  { value: 'balanced-geo-2', label: 'BAL-GEO-2 — CASCA-3 / GEO-96', implementation: 'Mesma distribuição e 5.600 instâncias de BAL-GEO-1; folha conservadora com 92 triângulos efetivos.' },
  { value: 'balanced-geo-3', label: 'BAL-GEO-3 — CASCA-3 / GEO-80', implementation: 'Mesma distribuição e 5.600 instâncias de BAL-GEO-1; folha intermediária com 76 triângulos efetivos.' },
  { value: 'balanced-geo-4', label: 'BAL-GEO-4 — CASCA-3 / GEO-64', implementation: 'Mesma distribuição e 5.600 instâncias de BAL-GEO-1; folha agressiva com 60 triângulos efetivos.' },
  { value: 'balanced-geo-5', label: 'BAL-GEO-5 — CASCA-2 / GEO-80 (padrão Equilibrado)', implementation: 'Padrão Equilibrado promovido: BAL-CASCA-2 com 6.800 instâncias e folha intermediária de 76 triângulos efetivos.' },
  { value: 'no-stars', label: 'Sem céu estrelado', implementation: 'Desmonta Stars; renderização e atualização são suspensas.' },
  { value: 'no-ambient', label: 'Sem partículas/ambiente', implementation: 'Desmonta neve, trenó, estrela cadente e Sparkles; renderização e useFrame são suspensos.' },
  { value: 'no-premium-gifts', label: 'Sem presentes premium', implementation: 'Desmonta somente presentes publicados; caixas decorativas permanecem.' },
  { value: 'premium-box-only', label: 'Presentes: somente geometria', implementation: 'Mantém posição e geometria principal das caixas premium; não baixa textura e remove fitas, luzes, halos e efeitos.' },
  { value: 'premium-no-effects', label: 'Presentes: sem efeitos auxiliares', implementation: 'Mantém caixa, textura e laço; remove luz, disco, halo e partículas mágicas.' },
  { value: 'no-photos', label: 'Sem Polaroids', implementation: 'Desmonta Polaroids, suspende useFrame e libera as referências de textura.' },
  { value: 'no-social', label: 'Sem enfeites sociais', implementation: 'Desmonta somente enfeites persistidos; decorações automáticas permanecem.' },
  { value: 'no-foliage', label: 'Sem folhagem', implementation: 'Desmonta TreeMesh e suspende sua atualização por quadro.' },
  { value: 'tree-only', label: 'Somente árvore essencial', implementation: 'Mantém somente TreeMesh e a iluminação necessária; desmonta cenário, decorações e itens sociais.' },
  { value: 'opaque-foliage', label: 'Folhagem opaca simplificada', implementation: 'Mantém a geometria e troca apenas o material externo por MeshBasicMaterial opaco, sem textura.' },
  { value: 'foliage-unlit-textured', label: 'Folhagem: textura sem iluminação', implementation: 'Mantém textura, cores, geometria, faces e profundidade; troca somente MeshStandardMaterial por MeshBasicMaterial.' },
  { value: 'foliage-lambert', label: 'Folhagem: iluminação Lambert', implementation: 'Mantém textura, cores, geometria, faces e profundidade; troca somente o shader PBR por MeshLambertMaterial.' },
  { value: 'foliage-no-texture', label: 'Folhagem: material original sem textura', implementation: 'Mantém MeshStandardMaterial, iluminação, cores, faces e profundidade; remove somente o mapa procedural de nervuras.' },
  { value: 'foliage-front-side', label: 'Folhagem: somente face frontal', implementation: 'Mantém o material original e altera somente DoubleSide para FrontSide nos perfis Equilibrado e Econômico.' },
  { value: 'foliage-no-depth-write', label: 'Folhagem: sem escrita de profundidade', implementation: 'Mantém o material original e desliga somente depthWrite; variante diagnóstica sujeita a falhas de ordenação.' },
  { value: 'premium-no-light', label: 'Premium: sem luz pontual', implementation: 'Mantém caixas, texturas, laços, disco, halo e partículas; remove somente a point light de cada presente premium.' },
  { value: 'premium-no-ground-glow', label: 'Premium: sem disco no chão', implementation: 'Mantém caixas, texturas, laços, luzes, halo e partículas; remove somente o anel transparente no chão.' },
  { value: 'premium-no-halo', label: 'Premium: sem halo de seleção', implementation: 'Mantém todos os recursos premium, exceto o halo do presente selecionado.' },
  { value: 'premium-no-magic', label: 'Premium: sem partículas mágicas', implementation: 'Mantém caixas, texturas, laços, luzes, disco e halo; remove somente as partículas do Presente Mágico.' },
] as const;

export type DiagnosticIsolation = (typeof DIAGNOSTIC_ISOLATIONS)[number]['value'];
export type LeafBenchmarkMode = 'original' | 'opaque' | 'unlit-textured' | 'lambert' | 'lambert-front-side' | 'lambert-emissive' | 'lambert-color' | 'lambert-normal-ambient' | 'lambert-environment-diffuse' | 'no-texture' | 'front-side' | 'no-depth-write';
export type PremiumBenchmarkMode = 'full' | 'box-only' | 'no-effects' | 'no-light' | 'emissive-lighting' | 'no-ground-glow' | 'no-halo' | 'no-magic';

export interface DiagnosticIsolationVisibility {
  stars: boolean;
  ambientEffects: boolean;
  treeDecorations: boolean;
  decorativePresents: boolean;
  premiumGifts: boolean;
  photos: boolean;
  socialOrnaments: boolean;
  foliage: boolean;
  leafBenchmarkMode: LeafBenchmarkMode;
  premiumBenchmarkMode: PremiumBenchmarkMode;
  economyFoliageExperiment: EconomyFoliageExperiment;
  leafGeometryExperiment: BalancedLeafGeometryExperiment;
}

const ECONOMY_FOLIAGE_ISOLATIONS = new Set<DiagnosticIsolation>([
  'economy-foliage-0',
  'economy-foliage-1',
  'economy-foliage-2',
  'economy-foliage-3',
  'economy-foliage-4-10',
  'economy-foliage-4-20',
  'hollow-shell-0',
  'hollow-shell-1',
  'hollow-shell-2',
  'hollow-shell-3',
  'hollow-shell-4',
]);

export const isEconomyFoliageIsolation = (isolation: DiagnosticIsolation): boolean => (
  ECONOMY_FOLIAGE_ISOLATIONS.has(isolation)
);

const BALANCED_FOLIAGE_ISOLATIONS = new Set<DiagnosticIsolation>([
  'balanced-shell-0',
  'balanced-shell-1',
  'balanced-shell-2',
  'balanced-shell-3',
  'balanced-shell-4',
  'balanced-geo-0',
  'balanced-geo-1',
  'balanced-geo-2',
  'balanced-geo-3',
  'balanced-geo-4',
  'balanced-geo-5',
]);

export const isBalancedFoliageIsolation = (isolation: DiagnosticIsolation): boolean => (
  BALANCED_FOLIAGE_ISOLATIONS.has(isolation)
);

export const getDiagnosticIsolationVisibility = (isolation: DiagnosticIsolation): DiagnosticIsolationVisibility => {
  const full: DiagnosticIsolationVisibility = {
    stars: true,
    ambientEffects: true,
    treeDecorations: true,
    decorativePresents: true,
    premiumGifts: true,
    photos: true,
    socialOrnaments: true,
    foliage: true,
    leafBenchmarkMode: 'original',
    premiumBenchmarkMode: 'full',
    economyFoliageExperiment: 'eco-0',
    leafGeometryExperiment: 'geo-124',
  };
  if (isolation === 'no-stars') return { ...full, stars: false };
  if (isolation === 'candidate-lambert') return { ...full, leafBenchmarkMode: 'lambert' };
  if (isolation === 'candidate-premium-emissive') return { ...full, premiumBenchmarkMode: 'emissive-lighting' };
  if (isolation === 'candidate-combined') return { ...full, leafBenchmarkMode: 'lambert', premiumBenchmarkMode: 'emissive-lighting' };
  if (isolation === 'candidate-lambert-front-side') return { ...full, leafBenchmarkMode: 'lambert-front-side' };
  if (isolation === 'candidate-lambert-emissive') return { ...full, leafBenchmarkMode: 'lambert-emissive' };
  if (isolation === 'candidate-lambert-color') return { ...full, leafBenchmarkMode: 'lambert-color' };
  if (isolation === 'candidate-calibrated-combined') return { ...full, leafBenchmarkMode: 'lambert-emissive', premiumBenchmarkMode: 'emissive-lighting' };
  if (isolation === 'candidate-lambert-normal-ambient') return { ...full, leafBenchmarkMode: 'lambert-normal-ambient' };
  if (isolation === 'candidate-lambert-environment') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse' };
  if (isolation === 'candidate-environment-combined') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting' };
  if (isolation === 'economy-foliage-0') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-0' };
  if (isolation === 'economy-foliage-1') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-1' };
  if (isolation === 'economy-foliage-2') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-2' };
  if (isolation === 'economy-foliage-3') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-3' };
  if (isolation === 'economy-foliage-4-10') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-4-10' };
  if (isolation === 'economy-foliage-4-20') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-4-20' };
  if (isolation === 'hollow-shell-0') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-0' };
  if (isolation === 'hollow-shell-1') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'shell-1' };
  if (isolation === 'hollow-shell-2') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'shell-2' };
  if (isolation === 'hollow-shell-3') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'shell-3' };
  if (isolation === 'hollow-shell-4') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'shell-4' };
  if (isolation === 'balanced-shell-0') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'eco-0' };
  if (isolation === 'balanced-shell-1') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-1' };
  if (isolation === 'balanced-shell-2') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-2' };
  if (isolation === 'balanced-shell-3') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-3' };
  if (isolation === 'balanced-shell-4') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-4' };
  if (isolation === 'balanced-geo-0') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting' };
  if (isolation === 'balanced-geo-1') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-3' };
  if (isolation === 'balanced-geo-2') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-3', leafGeometryExperiment: 'geo-96' };
  if (isolation === 'balanced-geo-3') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-3', leafGeometryExperiment: 'geo-80' };
  if (isolation === 'balanced-geo-4') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-3', leafGeometryExperiment: 'geo-64' };
  if (isolation === 'balanced-geo-5') return { ...full, leafBenchmarkMode: 'lambert-environment-diffuse', premiumBenchmarkMode: 'emissive-lighting', economyFoliageExperiment: 'balanced-shell-2', leafGeometryExperiment: 'geo-80' };
  if (isolation === 'no-ambient') return { ...full, ambientEffects: false };
  if (isolation === 'no-premium-gifts') return { ...full, premiumGifts: false };
  if (isolation === 'premium-box-only') return { ...full, premiumBenchmarkMode: 'box-only' };
  if (isolation === 'premium-no-effects') return { ...full, premiumBenchmarkMode: 'no-effects' };
  if (isolation === 'no-photos') return { ...full, photos: false };
  if (isolation === 'no-social') return { ...full, socialOrnaments: false };
  if (isolation === 'no-foliage') return { ...full, foliage: false };
  if (isolation === 'opaque-foliage') return { ...full, leafBenchmarkMode: 'opaque' };
  if (isolation === 'foliage-unlit-textured') return { ...full, leafBenchmarkMode: 'unlit-textured' };
  if (isolation === 'foliage-lambert') return { ...full, leafBenchmarkMode: 'lambert' };
  if (isolation === 'foliage-no-texture') return { ...full, leafBenchmarkMode: 'no-texture' };
  if (isolation === 'foliage-front-side') return { ...full, leafBenchmarkMode: 'front-side' };
  if (isolation === 'foliage-no-depth-write') return { ...full, leafBenchmarkMode: 'no-depth-write' };
  if (isolation === 'premium-no-light') return { ...full, premiumBenchmarkMode: 'no-light' };
  if (isolation === 'premium-no-ground-glow') return { ...full, premiumBenchmarkMode: 'no-ground-glow' };
  if (isolation === 'premium-no-halo') return { ...full, premiumBenchmarkMode: 'no-halo' };
  if (isolation === 'premium-no-magic') return { ...full, premiumBenchmarkMode: 'no-magic' };
  if (isolation === 'tree-only') {
    return {
      ...full,
      stars: false,
      ambientEffects: false,
      treeDecorations: false,
      decorativePresents: false,
      premiumGifts: false,
      photos: false,
      socialOrnaments: false,
    };
  }
  return full;
};

export interface PerformanceMetrics {
  averageFps: number;
  smoothedFps: number;
  onePercentLowFps: number;
  averageFrameMs: number;
  p95FrameMs: number;
  p99FrameMs: number;
  drawCalls: number | null;
  triangles: number | null;
  textures: number;
  geometries: number;
  dpr: number;
  framebufferWidth: number;
  framebufferHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  jsHeapMb: number | null;
  timeToInteractiveMs: number | null;
  contextLosses: number;
  rendererInfoAutoReset: boolean;
  gpuTimeMs: null;
  cpuFrameTimeMs: null;
}

export interface DiagnosticSampleSession {
  id: number;
  scenario: DiagnosticScenario;
  startedAt: string;
  durationMs: number;
  active: boolean;
  isolation: DiagnosticIsolation;
}

export interface DiagnosticSampleResult {
  session: DiagnosticSampleSession;
  completedAt: string;
  measuredDurationMs: number;
  metrics: PerformanceMetrics;
  report: string;
}

export class FrameTimeBuffer {
  private readonly buffer: Float64Array;
  private writeIndex = 0;
  private count = 0;

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('Frame buffer capacity must be positive.');
    this.buffer = new Float64Array(capacity);
  }

  get length(): number {
    return this.count;
  }

  get capacity(): number {
    return this.buffer.length;
  }

  push(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    this.buffer[this.writeIndex] = frameMs;
    this.writeIndex = (this.writeIndex + 1) % this.buffer.length;
    this.count = Math.min(this.count + 1, this.buffer.length);
  }

  clear(): void {
    this.writeIndex = 0;
    this.count = 0;
  }

  values(): number[] {
    const result = new Array<number>(this.count);
    const start = this.count === this.buffer.length ? this.writeIndex : 0;
    for (let index = 0; index < this.count; index++) {
      result[index] = this.buffer[(start + index) % this.buffer.length];
    }
    return result;
  }
}

export const isPerformanceDiagnosticsEnabled = (search: string): boolean => {
  try {
    return new URLSearchParams(search).get('perf') === '1';
  } catch {
    return false;
  }
};

export const summarizeDiagnosticFrames = (frameTimes: readonly number[]) => {
  const summary = summarizeFrameTimes(frameTimes);
  const smoothingWindow = frameTimes.slice(Math.max(0, frameTimes.length - 30));
  const smoothed = summarizeFrameTimes(smoothingWindow);
  return {
    ...summary,
    smoothedFps: smoothed.averageFps,
    onePercentLowFps: summary.p99FrameMs > 0 ? 1_000 / summary.p99FrameMs : 0,
  };
};

interface BrowserIdentityInput {
  userAgent?: string;
  platform?: string;
  userAgentData?: { brands?: ReadonlyArray<{ brand: string; version: string }>; platform?: string };
}

export const getLimitedBrowserIdentity = (input: BrowserIdentityInput): string => {
  const brand = input.userAgentData?.brands?.find((item) => !/not.a.brand/i.test(item.brand));
  if (brand) return `${brand.brand} ${brand.version.split('.')[0]} / ${input.userAgentData?.platform || 'plataforma não informada'}`;

  const userAgent = input.userAgent ?? '';
  const match = userAgent.match(/(Edg|Firefox|Chrome|Version)\/(\d+)/);
  const browser = match ? `${match[1] === 'Version' ? 'Safari' : match[1]} ${match[2]}` : 'navegador não identificado';
  const platform = /Android/i.test(userAgent) ? 'Android' : /iPhone|iPad/i.test(userAgent) ? 'iOS' : input.platform || 'plataforma não informada';
  return `${browser} / ${platform}`;
};

const decimal = (value: number, digits = 1): string => value.toFixed(digits);

export const createDiagnosticReport = ({
  capturedAt,
  scenario,
  quality,
  measuredDurationMs,
  metrics,
  browser,
  isolation,
}: {
  capturedAt: string;
  scenario: DiagnosticScenario;
  quality: PerformanceQuality;
  measuredDurationMs: number;
  metrics: PerformanceMetrics;
  browser: string;
  isolation: DiagnosticIsolation;
}): string => {
  const scenarioLabel = DIAGNOSTIC_SCENARIOS.find((item) => item.value === scenario)?.label ?? 'Cenário não informado';
  const isolationInfo = DIAGNOSTIC_ISOLATIONS.find((item) => item.value === isolation) ?? DIAGNOSTIC_ISOLATIONS[0];
  return [
    'CHRISTMAS TREE — DIAGNÓSTICO WEBGL',
    `data: ${capturedAt}`,
    `cenário: ${scenarioLabel}`,
    `isolamento: ${isolationInfo.label}`,
    `técnica_isolamento: ${isolationInfo.implementation}`,
    `perfil: ${quality}`,
    `duração: ${decimal(measuredDurationMs / 1_000, 1)} s`,
    `fps_médio: ${decimal(metrics.averageFps)}`,
    `fps_suavizado: ${decimal(metrics.smoothedFps)}`,
    `fps_1%_low: ${decimal(metrics.onePercentLowFps)}`,
    `frame_médio_ms: ${decimal(metrics.averageFrameMs, 2)}`,
    `frame_p95_ms: ${decimal(metrics.p95FrameMs, 2)}`,
    `frame_p99_ms: ${decimal(metrics.p99FrameMs, 2)}`,
    `draw_calls: ${metrics.drawCalls ?? 'indisponível'}`,
    `triângulos: ${metrics.triangles ?? 'indisponível'}`,
    `geometrias: ${metrics.geometries}`,
    `texturas: ${metrics.textures}`,
    `dpr_efetivo: ${decimal(metrics.dpr, 2)}`,
    `framebuffer: ${metrics.framebufferWidth}x${metrics.framebufferHeight}`,
    `viewport: ${metrics.viewportWidth}x${metrics.viewportHeight}`,
    `device_pixel_ratio: ${decimal(metrics.devicePixelRatio, 2)}`,
    `hardware_concurrency: ${metrics.hardwareConcurrency ?? 'indisponível'}`,
    `device_memory_gb: ${metrics.deviceMemoryGb ?? 'indisponível'}`,
    `navegador: ${browser.replace(/[\r\n]+/g, ' ').slice(0, 120)}`,
    'tempo_gpu_ms: indisponível (sem timer query confiável)',
    'tempo_cpu_render_ms: indisponível (frame inclui CPU, GPU e agendamento do navegador)',
    'fps_vídeo_exportado: não medido',
    `three_info_auto_reset_original: ${metrics.rendererInfoAutoReset}`,
    'contadores_render: acumulados entre todos os passes do frame anterior',
  ].join('\n');
};

export const copyDiagnosticText = async (
  text: string,
  clipboard?: { writeText(value: string): Promise<void> },
): Promise<boolean> => {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
