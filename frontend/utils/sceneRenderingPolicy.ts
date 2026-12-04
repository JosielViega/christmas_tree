import type { PerformanceQuality } from './performance.ts';
import {
  getDiagnosticIsolationVisibility,
  isBalancedFoliageIsolation,
  isEconomyFoliageIsolation,
  type DiagnosticIsolation,
  type DiagnosticIsolationVisibility,
} from './performanceDiagnostics.ts';

export const OPTIMIZED_LOWER_QUALITY_ISOLATION: DiagnosticIsolation = 'candidate-environment-combined';

/**
 * Production defaults promoted after the 09H.9 visual validation. These are
 * existing, measured candidates; diagnostic URLs continue to resolve to their
 * historical isolation values and never use this table.
 */
export const PRODUCTION_PROFILE_ISOLATIONS: Record<Exclude<PerformanceQuality, 'high'>, DiagnosticIsolation> = {
  balanced: 'balanced-geo-5',
  economy: 'hollow-shell-4',
};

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
  if (quality === 'balanced') {
    return getDiagnosticIsolationVisibility(PRODUCTION_PROFILE_ISOLATIONS.balanced);
  }
  return getDiagnosticIsolationVisibility(PRODUCTION_PROFILE_ISOLATIONS.economy);
};
