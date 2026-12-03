import React, { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PerformanceQuality } from '../utils/performance';
import {
  copyDiagnosticText,
  createDiagnosticReport,
  DIAGNOSTIC_ISOLATIONS,
  DIAGNOSTIC_ROLLING_CAPACITY,
  DIAGNOSTIC_SAMPLE_CAPACITY,
  DIAGNOSTIC_SAMPLE_DURATION_MS,
  DIAGNOSTIC_SCENARIOS,
  FrameTimeBuffer,
  getLimitedBrowserIdentity,
  isBalancedFoliageIsolation,
  isEconomyFoliageIsolation,
  summarizeDiagnosticFrames,
} from '../utils/performanceDiagnostics';
import type {
  DiagnosticSampleResult,
  DiagnosticSampleSession,
  DiagnosticIsolation,
  DiagnosticScenario,
  PerformanceMetrics,
} from '../utils/performanceDiagnostics';

export type { DiagnosticSampleResult, DiagnosticSampleSession, PerformanceMetrics } from '../utils/performanceDiagnostics';

const metric = (value: number, digits = 1) => value.toFixed(digits);

export const PerformanceProbe: React.FC<{
  quality: PerformanceQuality;
  sample: DiagnosticSampleSession | null;
  onMetrics: (metrics: PerformanceMetrics) => void;
  onSampleComplete: (result: DiagnosticSampleResult) => void;
  isolation: DiagnosticIsolation;
}> = ({ quality, sample, onMetrics, onSampleComplete, isolation }) => {
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const rollingFrames = useRef(new FrameTimeBuffer(DIAGNOSTIC_ROLLING_CAPACITY));
  const sampledFrames = useRef(new FrameTimeBuffer(DIAGNOSTIC_SAMPLE_CAPACITY));
  const lastReportAt = useRef(0);
  const contextLosses = useRef(0);
  const framebufferSize = useRef(new THREE.Vector2());
  const activeSample = useRef<{ session: DiagnosticSampleSession; startedAt: number } | null>(null);
  const completedSampleId = useRef<number | null>(null);
  const previousInfoAutoReset = useRef(gl.info.autoReset);
  const hasCompletedRender = useRef(false);
  const renderCounters = useRef<{ calls: number | null; triangles: number | null }>({ calls: null, triangles: null });

  const collectMetrics = (frames: readonly number[]): PerformanceMetrics => {
    const summary = summarizeDiagnosticFrames(frames);
    gl.getDrawingBufferSize(framebufferSize.current);
    const heap = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize;
    const interactive = performance.getEntriesByName('christmas-tree:time-to-interactive').at(-1) as PerformanceMeasure | undefined;
    return {
      ...summary,
      drawCalls: renderCounters.current.calls,
      triangles: renderCounters.current.triangles,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
      dpr: gl.getPixelRatio(),
      framebufferWidth: Math.round(framebufferSize.current.x),
      framebufferHeight: Math.round(framebufferSize.current.y),
      viewportWidth: Math.round(size.width),
      viewportHeight: Math.round(size.height),
      devicePixelRatio: window.devicePixelRatio,
      hardwareConcurrency: Number.isFinite(navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : null,
      deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
      jsHeapMb: typeof heap === 'number' ? heap / 1024 / 1024 : null,
      timeToInteractiveMs: interactive?.duration ?? null,
      contextLosses: contextLosses.current,
      rendererInfoAutoReset: previousInfoAutoReset.current,
      gpuTimeMs: null,
      cpuFrameTimeMs: null,
    };
  };

  const finishSample = (now: number) => {
    const active = activeSample.current;
    if (!active || completedSampleId.current === active.session.id || sampledFrames.current.length === 0) return;
    completedSampleId.current = active.session.id;
    const measuredDurationMs = Math.max(0, now - active.startedAt);
    const metrics = collectMetrics(sampledFrames.current.values());
    const completedAt = new Date().toISOString();
    const browser = getLimitedBrowserIdentity(navigator as Navigator & {
      userAgentData?: { brands?: ReadonlyArray<{ brand: string; version: string }>; platform?: string };
    });
    onSampleComplete({
      session: active.session,
      completedAt,
      measuredDurationMs,
      metrics,
      report: createDiagnosticReport({
        capturedAt: completedAt,
        scenario: active.session.scenario,
        quality,
        measuredDurationMs,
        metrics,
        browser,
        isolation: active.session.isolation,
      }),
    });
    activeSample.current = null;
  };

  useEffect(() => {
    rollingFrames.current.clear();
    sampledFrames.current.clear();
    activeSample.current = null;
    completedSampleId.current = null;
    lastReportAt.current = performance.now();
    hasCompletedRender.current = false;
    renderCounters.current = { calls: null, triangles: null };
    gl.info.reset();
  }, [isolation]);

  useEffect(() => {
    previousInfoAutoReset.current = gl.info.autoReset;
    gl.info.autoReset = false;
    gl.info.reset();
    return () => {
      gl.info.reset();
      gl.info.autoReset = previousInfoAutoReset.current;
    };
  }, [gl]);

  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => { contextLosses.current += 1; };
    canvas.addEventListener('webglcontextlost', lost);
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [gl]);

  useEffect(() => {
    if (sample?.active && activeSample.current?.session.id !== sample.id) {
      sampledFrames.current.clear();
      completedSampleId.current = null;
      activeSample.current = { session: sample, startedAt: performance.now() };
      return;
    }
    if (sample && !sample.active && activeSample.current?.session.id === sample.id) {
      finishSample(performance.now());
    }
  }, [sample]);

  useFrame((_, delta) => {
    if (hasCompletedRender.current) {
      renderCounters.current = {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      };
    }
    gl.info.reset();
    hasCompletedRender.current = true;

    const frameMs = Math.min(1_000, delta * 1_000);
    rollingFrames.current.push(frameMs);
    if (activeSample.current) sampledFrames.current.push(frameMs);

    const now = performance.now();
    if (activeSample.current && now - activeSample.current.startedAt >= activeSample.current.session.durationMs) {
      finishSample(now);
    }
    if (now - lastReportAt.current < 1_000 || rollingFrames.current.length < 10) return;
    lastReportAt.current = now;
    const metrics = collectMetrics(rollingFrames.current.values());
    onMetrics(metrics);
  }, -1_000);

  return null;
};

export const PerformanceDiagnosticsPanel: React.FC<{
  metrics: PerformanceMetrics | null;
  activeQuality: PerformanceQuality;
  sample: DiagnosticSampleSession | null;
  result: DiagnosticSampleResult | null;
  onStartSample: (scenario: DiagnosticScenario) => void;
  onStopSample: () => void;
  isolation: DiagnosticIsolation;
  onIsolationChange: (isolation: DiagnosticIsolation) => void;
}> = ({ metrics, activeQuality, sample, result, onStartSample, onStopSample, isolation, onIsolationChange }) => {
  const [expanded, setExpanded] = useState(false);
  const [scenario, setScenario] = useState<DiagnosticScenario>('stationary');
  const [copyStatus, setCopyStatus] = useState('');
  const reportRef = useRef<HTMLTextAreaElement>(null);
  const active = sample?.active === true;
  const isolationLocked = activeQuality === 'high';
  const isolationInfo = DIAGNOSTIC_ISOLATIONS.find((item) => item.value === isolation) ?? DIAGNOSTIC_ISOLATIONS[0];

  const copy = async () => {
    if (!result) return;
    const copied = await copyDiagnosticText(result.report, navigator.clipboard);
    setCopyStatus(copied ? 'Diagnóstico copiado.' : 'Selecione o texto abaixo e copie manualmente.');
    if (!copied) reportRef.current?.select();
  };

  const buttonStyle: React.CSSProperties = {
    minHeight: 44,
    borderRadius: 9,
    border: '1px solid rgba(255,241,161,.32)',
    background: 'rgba(255,255,255,.05)',
    color: '#fff1a1',
    padding: '7px 9px',
  };

  return (
    <aside aria-label="Diagnóstico de desempenho WebGL" style={{ position: 'fixed', zIndex: 140, top: 'max(8px, env(safe-area-inset-top))', right: 'max(8px, env(safe-area-inset-right))', width: expanded ? 'min(92vw, 340px)' : 'min(78vw, 230px)', maxHeight: 'calc(100dvh - 16px - env(safe-area-inset-top))', overflow: 'auto', border: '1px solid rgba(255,241,161,.35)', borderRadius: 14, background: 'rgba(2,10,8,.93)', color: '#fff', padding: 10, font: '12px/1.4 ui-monospace, monospace', pointerEvents: 'auto', boxShadow: '0 10px 32px rgba(0,0,0,.4)' }}>
      <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} style={{ width: '100%', minHeight: 44, border: 0, background: 'transparent', color: '#fff', padding: 0, textAlign: 'left' }}>
        <strong style={{ color: '#fff1a1' }}>WebGL · {activeQuality}</strong>
        <span style={{ display: 'block', marginTop: 3 }}>
          FPS {metrics ? metric(metrics.smoothedFps) : '—'} · P95 {metrics ? metric(metrics.p95FrameMs) : '—'} ms<br />
          calls {metrics?.drawCalls ?? '—'} · tri {metrics?.triangles?.toLocaleString('pt-BR') ?? '—'} · DPR {metrics ? metric(metrics.dpr, 2) : '—'}
        </span>
        <span style={{ display: 'block', marginTop: 3, color: '#fff9' }}>{expanded ? 'Recolher detalhes' : 'Expandir detalhes'}</span>
      </button>

      {expanded && <div style={{ borderTop: '1px solid rgba(255,255,255,.1)', marginTop: 7, paddingTop: 8 }}>
        <div>
          FPS médio {metrics ? metric(metrics.averageFps) : '—'} · 1% low {metrics ? metric(metrics.onePercentLowFps) : '—'}<br />
          frame médio {metrics ? metric(metrics.averageFrameMs, 2) : '—'} ms · P99 {metrics ? metric(metrics.p99FrameMs, 2) : '—'} ms<br />
          geometrias {metrics?.geometries ?? '—'} · texturas {metrics?.textures ?? '—'}<br />
          framebuffer {metrics ? `${metrics.framebufferWidth}×${metrics.framebufferHeight}` : '—'}<br />
          viewport {metrics ? `${metrics.viewportWidth}×${metrics.viewportHeight}` : '—'} · device DPR {metrics ? metric(metrics.devicePixelRatio, 2) : '—'}<br />
          CPU lógico {metrics?.hardwareConcurrency ?? 'n/d'} · memória {metrics?.deviceMemoryGb != null ? `${metrics.deviceMemoryGb} GB` : 'n/d'}<br />
          GPU time: indisponível · frame exportado: não medido
        </div>

        <label style={{ display: 'block', marginTop: 9 }}>
          Cenário
          <select value={scenario} disabled={active} onChange={(event) => setScenario(event.target.value as DiagnosticScenario)} style={{ ...buttonStyle, display: 'block', width: '100%', marginTop: 4, background: '#07120d' }}>
            {DIAGNOSTIC_SCENARIOS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <fieldset style={{ margin: '9px 0 0', padding: 7, border: '1px solid rgba(255,241,161,.18)', borderRadius: 9 }}>
          <legend style={{ color: '#fff1a1', padding: '0 4px' }}>Isolamento de renderização</legend>
          <select
            aria-label="Isolamento de renderização"
            value={isolation}
            disabled={active || isolationLocked}
            onChange={(event) => onIsolationChange(event.target.value as DiagnosticIsolation)}
            style={{ ...buttonStyle, display: 'block', width: '100%', background: '#07120d' }}
          >
            {DIAGNOSTIC_ISOLATIONS
              .filter((item) => (
                (activeQuality === 'economy' || !isEconomyFoliageIsolation(item.value))
                && (activeQuality === 'balanced' || !isBalancedFoliageIsolation(item.value))
              ))
              .map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <p style={{ margin: '6px 0 0', color: '#fff9' }}>{isolationInfo.implementation}</p>
          {isolationLocked
            ? <p role="status" style={{ margin: '5px 0 0', color: '#ffd7a1' }}>Perfil Alto bloqueado na cena completa.</p>
            : isolation !== 'full' && <p role="status" style={{ margin: '5px 0 0', color: '#bfffd5' }}>Aguarde a cena estabilizar antes de iniciar a amostra.</p>}
        </fieldset>
        {active
          ? <button type="button" onClick={onStopSample} style={{ ...buttonStyle, width: '100%', marginTop: 7 }}>Finalizar amostra agora</button>
          : <button type="button" onClick={() => onStartSample(scenario)} style={{ ...buttonStyle, width: '100%', marginTop: 7 }}>Iniciar amostra de {DIAGNOSTIC_SAMPLE_DURATION_MS / 1_000}s</button>}
        {active && <p role="status" style={{ margin: '6px 0 0', color: '#bfffd5' }}>Amostrando sem alterar câmera ou qualidade…</p>}

        {result && <div style={{ marginTop: 9 }}>
          <button type="button" onClick={copy} style={{ ...buttonStyle, width: '100%' }}>Copiar diagnóstico</button>
          {copyStatus && <p role="status" style={{ margin: '5px 0', color: '#fff9' }}>{copyStatus}</p>}
          <textarea ref={reportRef} readOnly value={result.report} aria-label="Relatório de diagnóstico para cópia manual" onFocus={(event) => event.currentTarget.select()} style={{ width: '100%', minHeight: 110, resize: 'vertical', borderRadius: 8, border: '1px solid rgba(255,255,255,.15)', background: '#020806', color: '#dfeee5', padding: 7, font: '10px/1.35 ui-monospace, monospace' }} />
        </div>}
      </div>}
    </aside>
  );
};
