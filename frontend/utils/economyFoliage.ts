export type EconomyFoliageExperiment =
  | 'eco-0'
  | 'eco-1'
  | 'eco-2'
  | 'eco-3'
  | 'eco-4-10'
  | 'eco-4-20';

export interface EconomyFoliageExperimentConfig {
  densityScale: 1 | 1.1 | 1.2;
  stratifiedDistribution: boolean;
  branchLeafShape: boolean;
  branchOrientation: boolean;
  layeredVariation: boolean;
}

const EXPERIMENT_CONFIGS: Record<EconomyFoliageExperiment, EconomyFoliageExperimentConfig> = {
  'eco-0': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false },
  'eco-1': { densityScale: 1, stratifiedDistribution: true, branchLeafShape: false, branchOrientation: false, layeredVariation: false },
  'eco-2': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: true, branchOrientation: true, layeredVariation: false },
  'eco-3': { densityScale: 1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: true, layeredVariation: true },
  'eco-4-10': { densityScale: 1.1, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false },
  'eco-4-20': { densityScale: 1.2, stratifiedDistribution: false, branchLeafShape: false, branchOrientation: false, layeredVariation: false },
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
