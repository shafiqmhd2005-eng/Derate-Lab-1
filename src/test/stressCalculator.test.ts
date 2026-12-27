import { describe, expect, it } from 'vitest';
import { calculateActualStressFromIO } from '../engine/stressCalculator';

describe('Input/Output Stress Calculator', () => {
  it('calculates voltage difference and voltage divider accurately', () => {
    const diff = calculateActualStressFromIO('v_diff', { vIn: 28, vOut: 5 }, 'V');
    expect(diff.valid).toBe(true);
    expect(diff.convertedValue).toBeCloseTo(23, 4);

    const div = calculateActualStressFromIO(
      'v_divider',
      { vIn: 24, rTop: 10000, rBottom: 2000 },
      'V'
    );
    expect(div.valid).toBe(true);
    expect(div.convertedValue).toBeCloseTo(4, 4);
  });

  it('calculates current and converts to target SI prefix unit (mA)', () => {
    const ohm = calculateActualStressFromIO(
      'i_ohm',
      { vIn: 5, vOut: 0, resistance: 1000 },
      'mA'
    );
    expect(ohm.valid).toBe(true);
    expect(ohm.baseValue).toBeCloseTo(0.005, 6);
    expect(ohm.convertedValue).toBeCloseTo(5, 4);

    const dcdcIn = calculateActualStressFromIO(
      'i_dcdc_in',
      { vIn: 20, vOut: 5, iOut: 2, efficiencyPct: 80 },
      'A'
    );
    expect(dcdcIn.valid).toBe(true);
    expect(dcdcIn.convertedValue).toBeCloseTo(0.625, 4);
  });

  it('calculates power loss and converts to mW', () => {
    const pI2r = calculateActualStressFromIO(
      'p_i2r',
      { iLoad: 0.05, resistance: 25 },
      'mW'
    );
    expect(pI2r.valid).toBe(true);
    expect(pI2r.baseValue).toBeCloseTo(0.0625, 6);
    expect(pI2r.convertedValue).toBeCloseTo(62.5, 4);

    const pLoss = calculateActualStressFromIO(
      'p_dcdc_loss',
      { vOut: 5, iOut: 2, efficiencyPct: 80 },
      'W'
    );
    expect(pLoss.valid).toBe(true);
    expect(pLoss.convertedValue).toBeCloseTo(2.5, 4);
  });

  it('calculates junction temperature and validates invalid inputs', () => {
    const tj = calculateActualStressFromIO(
      't_junction',
      { tAmb: 75, pLoss: 1.5, rTh: 20 },
      '°C'
    );
    expect(tj.valid).toBe(true);
    expect(tj.convertedValue).toBeCloseTo(105, 4);

    const invalidR = calculateActualStressFromIO(
      'i_ohm',
      { vIn: 5, vOut: 0, resistance: 0 },
      'A'
    );
    expect(invalidR.valid).toBe(false);
  });
});
