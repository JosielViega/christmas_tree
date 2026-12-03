import type { PerformanceQuality } from './performance.ts';
import {
  getDiagnosticIsolationVisibility,
  isBalancedFoliageIsolation,
  isEconomyFoliageIsolation,
  type DiagnosticIsolation,
  type DiagnosticIsolationVisibility,
} from './performanceDiagnostics.ts';

export const OPTIMIZED_LOWER_QUALITY_ISOLATION: DiagnosticIsolation = 'candidate-environment-combined';

export const resolveSceneRenderingVisibility = (
  quality: PerformanceQuality,
  diagnosticsEnabled: boolean,
  diagnosticIsolation: DiagnosticIsolation,
): DiagnosticIsolationVisibility => {
  if (quality === 'high') return getDiagnosticIsolationVisibility('full');
  if (diagnosticsEnabled) {
    if (quality !== 'economy' && isEconomyFoliageIsolation(diagnosticIsolation)) {
      return getDiagnosticIsolationVisibility('full');
    }
    if (quality !== 'balanced' && isBalancedFoliageIsolation(diagnosticIsolation)) {
      return getDiagnosticIsolationVisibility('full');
    }
    return getDiagnosticIsolationVisibility(diagnosticIsolation);
  }
  return getDiagnosticIsolationVisibility(OPTIMIZED_LOWER_QUALITY_ISOLATION);
};
