import { createId } from '../engine/calculations';
import {
  ILLUSTRATIVE_DEFAULT_THRESHOLDS,
  Project,
} from '../types/derating';

const STORAGE_KEY = 'deratelab_projects_v1';

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Project[];
  } catch {
    return [];
  }
}

export function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch (err) {
    console.error('Failed to save projects to localStorage:', err);
  }
}

export function createEmptyProject(name: string): Project {
  const now = new Date().toISOString();
  const trimmed = name.trim() || 'Untitled Project';
  return {
    id: createId('proj'),
    name: trimmed,
    createdAt: now,
    updatedAt: now,
    thresholds: { ...ILLUSTRATIVE_DEFAULT_THRESHOLDS },
    reportDetails: {
      project: '',
      package: '',
      packageCode: '',
      subsystem: '',
      functionalUnit: '',
      cardNo: '',
    },
    components: [],
  };
}

export function createSampleProject(): Project {
  const now = new Date().toISOString();
  return {
    id: createId('proj'),
    name: 'Inverter Project (Illustrative Sample)',
    createdAt: now,
    updatedAt: now,
    thresholds: { ...ILLUSTRATIVE_DEFAULT_THRESHOLDS },
    reportDetails: {
      project: 'Avionics Power Inverter',
      package: 'PWR-INV-01',
      packageCode: 'PI-200',
      subsystem: 'Power Conditioning',
      functionalUnit: 'DC-AC Stage',
      cardNo: 'CARD-01',
    },
    components: [
      {
        id: createId('comp'),
        circuitRef: 'R101',
        genericPartName: 'Resistor',
        partStyle: 'RES 5.26K OHM 1% 1/8W 0805',
        analysisCategory: 'Electrical',
        metrics: [
          {
            id: createId('metric'),
            metricType: 'Power',
            parameterName: 'Power',
            unit: 'W',
            maxRating: 0.125,
            actualStress: 0.0625,
            guidelines: 'Illustrative example: maintain <= 80% of derated rating',
            remarks: 'Enter datasheet-verified limits for production use',
            tempDerating: {
              enabled: true,
              startTempC: 70,
              zeroStressTempC: 155,
              operatingTempC: 85,
            },
          },
          {
            id: createId('metric'),
            metricType: 'Voltage',
            parameterName: 'Voltage',
            unit: 'V',
            maxRating: 150,
            actualStress: 28,
            guidelines: 'Illustrative example: verify against resistor working voltage',
            remarks: 'Enter datasheet-verified limits for production use',
            tempDerating: {
              enabled: false,
            },
          },
        ],
      },
      {
        id: createId('comp'),
        circuitRef: 'Q1',
        genericPartName: 'MOSFET',
        partStyle: 'N-CH 100V 20A TO-220',
        analysisCategory: 'Power Electronics',
        metrics: [
          {
            id: createId('metric'),
            metricType: 'Temperature',
            parameterName: 'Junction Temperature',
            unit: '°C',
            maxRating: 150,
            actualStress: 105,
            guidelines: 'Illustrative example: keep junction temp within derated limit',
            remarks: 'R_th = 2.5 °C/W, P_loss = 12 W, T_amb = 75 °C',
            tempDerating: {
              enabled: false,
              operatingTempC: 75,
              thermalResistanceCPerW: 2.5,
              powerLossW: 12,
            },
          },
        ],
      },
    ],
  };
}
