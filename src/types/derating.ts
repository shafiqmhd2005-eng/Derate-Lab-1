export type AnalysisCategory =
  | 'Electrical'
  | 'Thermal'
  | 'Power Electronics'
  | 'Reliability';

export const ANALYSIS_CATEGORIES: AnalysisCategory[] = [
  'Electrical',
  'Thermal',
  'Power Electronics',
  'Reliability',
];

export const COMPONENT_TYPES = [
  'Resistor',
  'Capacitor',
  'Diode',
  'MOSFET',
  'Transistor',
  'Inductor',
  'IC',
  'Connector',
  'Transformer',
  'Heat sink',
  'DC-DC converter',
  'Custom component',
] as const;

export type ComponentType = (typeof COMPONENT_TYPES)[number];

export type MetricType = 'Voltage' | 'Power' | 'Current' | 'Temperature' | 'Custom';

export const METRIC_DEFAULTS: Record<
  Exclude<MetricType, 'Custom'>,
  { parameterName: string; unit: string }
> = {
  Voltage: { parameterName: 'Voltage', unit: 'V' },
  Power: { parameterName: 'Power', unit: 'W' },
  Current: { parameterName: 'Current', unit: 'A' },
  Temperature: { parameterName: 'Temperature', unit: '°C' },
};

export const UNIT_OPTIONS_BY_METRIC: Record<
  Exclude<MetricType, 'Custom' | 'Temperature'>,
  string[]
> = {
  Voltage: ['kV', 'V', 'mV', 'µV', 'nV', 'pV'],
  Power: ['MW', 'kW', 'W', 'mW', 'µW', 'nW', 'pW'],
  Current: ['kA', 'A', 'mA', 'µA', 'nA', 'pA'],
};

export type StatusLevel = 'PASS' | 'CAUTION' | 'FAIL' | 'INCOMPLETE' | 'INVALID';

export interface DeratingThresholds {
  passMaxPercent: number;
  cautionMaxPercent: number;
}

export const ILLUSTRATIVE_DEFAULT_THRESHOLDS: DeratingThresholds = {
  passMaxPercent: 80,
  cautionMaxPercent: 100,
};

export interface TemperatureDeratingConfig {
  enabled: boolean;
  startTempC?: number;
  zeroStressTempC?: number;
  operatingTempC?: number;
  thermalResistanceCPerW?: number;
  powerLossW?: number;
}

export interface StressMetric {
  id: string;
  metricType: MetricType;
  parameterName: string;
  unit: string;
  actualUnit?: string;
  maxRating?: number;
  actualStress?: number;
  guidelines: string;
  remarks: string;
  tempDerating: TemperatureDeratingConfig;
}

export interface ComponentItem {
  id: string;
  circuitRef: string;
  genericPartName: string;
  partStyle: string;
  analysisCategory: AnalysisCategory;
  metrics: StressMetric[];
}

export interface ReportDetails {
  project: string;
  package: string;
  packageCode: string;
  subsystem: string;
  functionalUnit: string;
  cardNo: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  thresholds: DeratingThresholds;
  reportDetails: ReportDetails;
  components: ComponentItem[];
}

export interface MetricEvaluation {
  status: StatusLevel;
  errors: string[];
  missingFields: string[];
  stressRatioPercent: number | null;
  allowableStress: number | null;
  allowableUtilizationPercent: number | null;
  remainingMargin: number | null;
  effectiveTempC: number | null;
  junctionTempC: number | null;
  kelvinActual: number | null;
  kelvinMax: number | null;
  assumptions: string[];
  formulaLines: string[];
}

export interface DeratingCurvePoint {
  tempC: number;
  allowableStress: number;
  appliedStress: number | null;
}

export interface ApplyToSameOptions {
  copyDefinitions: boolean;
  copyMaxRatings: boolean;
  copyTempDerating: boolean;
}
