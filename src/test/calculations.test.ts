import { describe, expect, it } from 'vitest';
import {
  applyMetricsToMatchingComponents,
  computeLinearDeratedLimit,
  evaluateMetric,
  generateCircuitReferences,
  getOverallComponentStatus,
  validateCircuitReferences,
} from '../engine/calculations';
import {
  ComponentItem,
  ILLUSTRATIVE_DEFAULT_THRESHOLDS,
  StressMetric,
} from '../types/derating';

function makeMetric(overrides: Partial<StressMetric> = {}): StressMetric {
  return {
    id: 'm1',
    metricType: 'Power',
    parameterName: 'Power',
    unit: 'W',
    maxRating: 0.125,
    actualStress: 0.0625,
    guidelines: '',
    remarks: '',
    tempDerating: { enabled: false },
    ...overrides,
  };
}

describe('Stress Ratio & Validation Calculations', () => {
  it('computes basic stress ratio and PASS status', () => {
    const ev = evaluateMetric(makeMetric(), ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    expect(ev.status).toBe('PASS');
    expect(ev.stressRatioPercent).toBeCloseTo(50, 4);
    expect(ev.allowableStress).toBeCloseTo(0.125, 4);
    expect(ev.remainingMargin).toBeCloseTo(0.0625, 4);
    expect(ev.formulaLines.length).toBeGreaterThan(0);
  });

  it('classifies CAUTION (80% to 100%) and FAIL (> 100%)', () => {
    const caution = evaluateMetric(
      makeMetric({ actualStress: 0.1, maxRating: 0.125 }),
      ILLUSTRATIVE_DEFAULT_THRESHOLDS
    );
    expect(caution.status).toBe('CAUTION');
    expect(caution.stressRatioPercent).toBeCloseTo(80, 4);

    const fail = evaluateMetric(
      makeMetric({ actualStress: 0.15, maxRating: 0.125 }),
      ILLUSTRATIVE_DEFAULT_THRESHOLDS
    );
    expect(fail.status).toBe('FAIL');
    expect(fail.stressRatioPercent).toBeCloseTo(120, 4);
  });

  it('marks INCOMPLETE when required values are missing', () => {
    const ev = evaluateMetric(makeMetric({ actualStress: undefined }));
    expect(ev.status).toBe('INCOMPLETE');
    expect(ev.missingFields).toContain('Actual operating stress');
  });

  it('marks INVALID on division by zero, negative electrical stress, or missing custom unit', () => {
    const divZero = evaluateMetric(makeMetric({ maxRating: 0 }));
    expect(divZero.status).toBe('INVALID');

    const negStress = evaluateMetric(makeMetric({ actualStress: -0.5 }));
    expect(negStress.status).toBe('INVALID');

    const missingUnit = evaluateMetric(
      makeMetric({ metricType: 'Custom', parameterName: 'Ripple', unit: '' })
    );
    expect(missingUnit.status).toBe('INVALID');
  });

  it('converts Celsius to Kelvin for absolute-temperature ratios', () => {
    const tempMetric = makeMetric({
      metricType: 'Temperature',
      parameterName: 'Junction Temperature',
      unit: '°C',
      actualStress: 100,
      maxRating: 150,
    });
    const ev = evaluateMetric(tempMetric, ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    // (100 + 273.15) / (150 + 273.15) * 100 = 88.18386...% -> CAUTION
    expect(ev.kelvinActual).toBeCloseTo(373.15, 2);
    expect(ev.kelvinMax).toBeCloseTo(423.15, 2);
    expect(ev.stressRatioPercent).toBeCloseTo((373.15 / 423.15) * 100, 4);
    expect(ev.status).toBe('CAUTION');
    expect(ev.remainingMargin).toBeCloseTo(50, 4);
  });

  it('converts milli, micro, nano, and pico units accurately when actualUnit differs from rating unit', () => {
    const milliPower = makeMetric({
      metricType: 'Power',
      unit: 'W',
      maxRating: 0.125,
      actualUnit: 'mW',
      actualStress: 62.5,
    });
    const evMilli = evaluateMetric(milliPower, ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    expect(evMilli.stressRatioPercent).toBeCloseTo(50, 4);
    expect(evMilli.remainingMargin).toBeCloseTo(0.0625, 4);
    expect(evMilli.status).toBe('PASS');

    const nanoCurrent = makeMetric({
      metricType: 'Current',
      parameterName: 'Current',
      unit: 'µA',
      maxRating: 10,
      actualUnit: 'nA',
      actualStress: 5000,
    });
    const evNano = evaluateMetric(nanoCurrent, ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    expect(evNano.stressRatioPercent).toBeCloseTo(50, 4);
    expect(evNano.remainingMargin).toBeCloseTo(5, 4);

    const picoVoltage = makeMetric({
      metricType: 'Voltage',
      parameterName: 'Voltage',
      unit: 'nV',
      maxRating: 1,
      actualUnit: 'pV',
      actualStress: 900,
    });
    const evPico = evaluateMetric(picoVoltage, ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    expect(evPico.stressRatioPercent).toBeCloseTo(90, 4);
    expect(evPico.status).toBe('CAUTION');
  });
});

describe('Temperature Derating & Thermal Estimation', () => {
  it('computes linear temperature derating and clamps to [0, maxRating]', () => {
    expect(computeLinearDeratedLimit(10, 25, 70, 155)).toBe(10);
    expect(computeLinearDeratedLimit(10, 112.5, 70, 155)).toBeCloseTo(5, 4);
    expect(computeLinearDeratedLimit(10, 180, 70, 155)).toBe(0);
  });

  it('evaluates linear temperature derating with thermal resistance junction estimation', () => {
    const metric = makeMetric({
      maxRating: 1.0,
      actualStress: 0.4,
      tempDerating: {
        enabled: true,
        startTempC: 70,
        zeroStressTempC: 150,
        operatingTempC: 70,
        thermalResistanceCPerW: 10,
        powerLossW: 2, // T_j = 70 + 2*10 = 90 °C -> allowable = 1 * (150-90)/(150-70) = 0.75 W
      },
    });

    const ev = evaluateMetric(metric, ILLUSTRATIVE_DEFAULT_THRESHOLDS);
    expect(ev.junctionTempC).toBeCloseTo(90, 4);
    expect(ev.allowableStress).toBeCloseTo(0.75, 4);
    expect(ev.allowableUtilizationPercent).toBeCloseTo((0.4 / 0.75) * 100, 4);
    expect(ev.remainingMargin).toBeCloseTo(0.35, 4);
    expect(ev.status).toBe('PASS');
  });

  it('rejects invalid temperature limits where zeroStressTempC <= startTempC', () => {
    const metric = makeMetric({
      tempDerating: {
        enabled: true,
        startTempC: 125,
        zeroStressTempC: 100,
        operatingTempC: 85,
      },
    });
    const ev = evaluateMetric(metric);
    expect(ev.status).toBe('INVALID');
  });
});

describe('Bulk Component Creation & Apply to Same Components', () => {
  it('generates sequential circuit references and validates duplicates', () => {
    const refs = generateCircuitReferences('R101', 5);
    expect(refs).toEqual(['R101', 'R102', 'R103', 'R104', 'R105']);

    const dupErrors = validateCircuitReferences(['R101', 'R101', 'R103'], ['R103']);
    expect(dupErrors[0]).toBeTruthy();
    expect(dupErrors[1]).toBeTruthy();
    expect(dupErrors[2]).toBeTruthy();
  });

  it('evaluates overall status across multiple metrics', () => {
    const comp: ComponentItem = {
      id: 'c1',
      circuitRef: 'R101',
      genericPartName: 'Resistor',
      partStyle: '0805',
      analysisCategory: 'Electrical',
      metrics: [
        makeMetric({ id: 'm1', actualStress: 0.05, maxRating: 0.125 }), // PASS
        makeMetric({
          id: 'm2',
          metricType: 'Voltage',
          parameterName: 'Voltage',
          unit: 'V',
          actualStress: 24,
          maxRating: 25,
        }), // CAUTION (96%)
      ],
    };
    expect(getOverallComponentStatus(comp)).toBe('CAUTION');
  });

  it('applies metrics to matching genericPartName components while preserving actualStress', () => {
    const r101: ComponentItem = {
      id: 'c1',
      circuitRef: 'R101',
      genericPartName: 'Resistor',
      partStyle: '0805',
      analysisCategory: 'Electrical',
      metrics: [
        makeMetric({
          id: 'm1',
          metricType: 'Power',
          parameterName: 'Power',
          unit: 'W',
          maxRating: 0.125,
          actualStress: 0.0625,
          tempDerating: { enabled: true, startTempC: 70, zeroStressTempC: 155, operatingTempC: 85 },
        }),
        makeMetric({
          id: 'm2',
          metricType: 'Voltage',
          parameterName: 'Voltage',
          unit: 'V',
          maxRating: 150,
          actualStress: 20,
        }),
      ],
    };

    const r102: ComponentItem = {
      id: 'c2',
      circuitRef: 'R102',
      genericPartName: 'Resistor',
      partStyle: '0805',
      analysisCategory: 'Electrical',
      metrics: [
        makeMetric({
          id: 'm_existing',
          metricType: 'Power',
          parameterName: 'Power',
          unit: 'W',
          maxRating: 0.1,
          actualStress: 0.04, // Should be preserved!
        }),
      ],
    };

    const c1: ComponentItem = {
      id: 'c3',
      circuitRef: 'C1',
      genericPartName: 'Capacitor',
      partStyle: '1206',
      analysisCategory: 'Electrical',
      metrics: [],
    };

    const { updatedComponents, affectedCount } = applyMetricsToMatchingComponents(
      r101,
      [r101, r102, c1],
      { copyDefinitions: true, copyMaxRatings: true, copyTempDerating: true }
    );

    expect(affectedCount).toBe(1);
    const updatedR102 = updatedComponents.find((c) => c.id === 'c2')!;
    expect(updatedR102.metrics).toHaveLength(2); // No duplicate Power metric
    const powerMetric = updatedR102.metrics.find((m) => m.parameterName === 'Power')!;
    expect(powerMetric.actualStress).toBe(0.04); // Preserved
    expect(powerMetric.maxRating).toBe(0.125); // Copied
    expect(powerMetric.tempDerating.enabled).toBe(true); // Copied

    const voltMetric = updatedR102.metrics.find((m) => m.parameterName === 'Voltage')!;
    expect(voltMetric.actualStress).toBeUndefined();
    expect(evaluateMetric(voltMetric).status).toBe('INCOMPLETE');

    // Non-matching capacitor untouched
    expect(updatedComponents.find((c) => c.id === 'c3')!.metrics).toHaveLength(0);
  });
});
