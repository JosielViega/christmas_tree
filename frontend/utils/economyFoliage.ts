export type EconomyFoliageExperiment =
  | 'eco-0'
  | 'eco-1'
  | 'eco-2'
  | 'eco-3'
  | 'eco-4-10'
  | 'eco-4-20'
  | 'shell-1'
  | 'shell-2'
  | 'shell-3'
  | 'shell-4';

export interface EconomyFoliageExperimentConfig {
  densityScale: 0.7 | 0.85 | 1 | 1.1 | 1.2;
  stratifiedDistribution: boolean;
  branchLeafShape: boolean;
  branchOrientation: boolean;
  layeredVariation: boolean;
  hollowShell: boolean;
  coverageRefinement: boolean;
}

const EXPERIMENT_CONFIGS: Record<EconomyFoliageExperiment, EconomyFoliageExperimentConfig> = {
  'eco-0': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: false, coverageRefinement: false },
  'eco-1': { densityScale: 1, stratifiedDistribution: true, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: false, coverageRefinement: false },
  'eco-2': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: true, branchOrientation: true, layeredVariation: false, hollowShell: false, coverageRefinement: false },
  'eco-3': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: true, layeredVariation: true, hollowShell: false, coverageRefinement: false },
  'eco-4-10': { densityScale: 1.1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: false, coverageRefinement: false },
  'eco-4-20': { densityScale: 1.2, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: false, coverageRefinement: false },
  'shell-1': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: true, coverageRefinement: false },
  'shell-2': { densityScale: 0.85, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: true, coverageRefinement: false },
  'shell-3': { densityScale: 0.7, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: true, coverageRefinement: false },
  'shell-4': { densityScale: 0.85, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false, hollowShell: true, coverageRefinement: true },
};

export const getEconomyFoliageExperimentConfig = (
  experiment: EconomyFoliageExperiment,
): EconomyFoliageExperimentConfig => EXPERIMENT_CONFIGS[experiment];

const fraction = (value: number): number => value - Math.floor(value);

export const getStratifiedFoliageSample = (
  index: number,
  attempt: number,
  particleCount: number,
): { heightUnit: number; angle: number } => {
  const sequenceIndex = index + attempt * Math.max(1, particleCount) + 1;
  return {
    heightUnit: fraction(sequenceIndex * 0.6180339887498949),
    angle: fraction(sequenceIndex * 0.7548776662466927) * Math.PI * 2,
  };
};

export interface HollowShellFoliageSample {
  heightUnit: number;
  angle: number;
  radialFraction: number;
  outerLayer: boolean;
}

/**
 * Low-discrepancy, deterministic sampling for a hollow conical shell.
 * Seven of every ten instances form the visible outer layer; the remaining
 * three form a depth layer. The central 68% of each local radius stays empty.
 */
export const getHollowShellFoliageSample = (
  index: number,
  attempt: number,
  particleCount: number,
  refinedCoverage = false,
): HollowShellFoliageSample => {
  const sequenceIndex = index + attempt * Math.max(1, particleCount) + 1;
  const outerLayer = index % 10 < 7;
  const heightUnit = fraction(sequenceIndex * 0.6180339887498949);
  const baseAngle = fraction(sequenceIndex * 0.7548776662466927) * Math.PI * 2;
  const radialUnit = fraction(sequenceIndex * 0.5698402909980532);
  const naturalVariation = (
    Math.sin(baseAngle * 3 + heightUnit * Math.PI * 7) * 0.018
    + Math.sin(baseAngle * 7 - heightUnit * Math.PI * 5) * 0.009
  );

  const layerMin = outerLayer
    ? (refinedCoverage ? 0.87 : 0.84)
    : (refinedCoverage ? 0.72 : 0.68);
  const layerWidth = outerLayer
    ? (refinedCoverage ? 0.13 : 0.16)
    : (refinedCoverage ? 0.14 : 0.14);
  const radialFraction = Math.min(1.025, Math.max(0.68,
    layerMin + radialUnit * layerWidth + naturalVariation,
  ));
  const layerStagger = refinedCoverage && !outerLayer
    ? Math.PI / Math.max(12, Math.sqrt(Math.max(1, particleCount)))
    : 0;

  return {
    heightUnit,
    angle: (baseAngle + layerStagger) % (Math.PI * 2),
    radialFraction,
    outerLayer,
  };
};
