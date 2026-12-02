import type { PerformanceQuality } from './performance.ts';
import { summarizeFrameTimes } from './performance.ts';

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

export interface PerformanceMetrics {
  averageFps: number;
  smoothedFps: number;
  onePercentLowFps: number;
  averageFrameMs: number;
  p95FrameMs: number;
  p99FrameMs: number;
  drawCalls: number;
  triangles: number;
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
}: {
  capturedAt: string;
  scenario: DiagnosticScenario;
  quality: PerformanceQuality;
  measuredDurationMs: number;
  metrics: PerformanceMetrics;
  browser: string;
}): string => {
  const scenarioLabel = DIAGNOSTIC_SCENARIOS.find((item) => item.value === scenario)?.label ?? 'Cenário não informado';
  return [
    'CHRISTMAS TREE — DIAGNÓSTICO WEBGL',
    `data: ${capturedAt}`,
    `cenário: ${scenarioLabel}`,
    `perfil: ${quality}`,
    `duração: ${decimal(measuredDurationMs / 1_000, 1)} s`,
    `fps_médio: ${decimal(metrics.averageFps)}`,
    `fps_suavizado: ${decimal(metrics.smoothedFps)}`,
    `fps_1%_low: ${decimal(metrics.onePercentLowFps)}`,
    `frame_médio_ms: ${decimal(metrics.averageFrameMs, 2)}`,
    `frame_p95_ms: ${decimal(metrics.p95FrameMs, 2)}`,
    `frame_p99_ms: ${decimal(metrics.p99FrameMs, 2)}`,
    `draw_calls: ${metrics.drawCalls}`,
    `triângulos: ${metrics.triangles}`,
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
    `three_info_auto_reset: ${metrics.rendererInfoAutoReset}`,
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
