import { convertUnitValue, formatNumber } from './calculations';
import { MetricType } from '../types/derating';

export type CalculatorMode =
  | 'v_diff'
  | 'v_divider'
  | 'v_rms_peak'
  | 'i_ohm'
  | 'i_power_v'
  | 'i_dcdc_in'
  | 'p_vi'
  | 'p_i2r'
  | 'p_v2r'
  | 'p_dcdc_loss'
  | 't_junction';

export interface CalculatorModeDef {
  id: CalculatorMode;
  metricTypes: MetricType[];
  label: string;
  fields: Array<{
    key: keyof CalculatorInputs;
    label: string;
    placeholder: string;
  }>;
}

export interface CalculatorInputs {
  vIn?: number;
  vOut?: number;
  vDrop?: number;
  vRms?: number;
  iLoad?: number;
  iOut?: number;
  resistance?: number;
  rTop?: number;
  rBottom?: number;
  power?: number;
  efficiencyPct?: number;
  tAmb?: number;
  pLoss?: number;
  rTh?: number;
}

export interface CalculatorResult {
  valid: boolean;
  error?: string;
  baseValue?: number;
  baseUnit: string;
  convertedValue?: number;
  targetUnit: string;
  formulaText?: string;
}

export const CALCULATOR_MODES: CalculatorModeDef[] = [
  {
    id: 'v_diff',
    metricTypes: ['Voltage', 'Custom'],
    label: 'Voltage Difference: |Vin − Vout|',
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 28' },
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 5' },
    ],
  },
  {
    id: 'v_divider',
    metricTypes: ['Voltage', 'Custom'],
    label: 'Voltage Divider: Vin × R2 / (R1 + R2)',
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 24' },
      { key: 'rTop', label: 'Top Resistor R1 (Ω)', placeholder: 'e.g., 10000' },
      { key: 'rBottom', label: 'Bottom Resistor R2 (Ω)', placeholder: 'e.g., 2200' },
    ],
  },
  {
    id: 'v_rms_peak',
    metricTypes: ['Voltage', 'Custom'],
    label: 'AC Peak Voltage: Vrms × √2',
    fields: [
      { key: 'vRms', label: 'RMS Voltage Vrms (V)', placeholder: 'e.g., 115' },
    ],
  },
  {
    id: 'i_ohm',
    metricTypes: ['Current', 'Custom'],
    label: "Ohm's Law: |Vin − Vout| / R",
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 12' },
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 0' },
      { key: 'resistance', label: 'Resistance R (Ω)', placeholder: 'e.g., 1000' },
    ],
  },
  {
    id: 'i_power_v',
    metricTypes: ['Current', 'Custom'],
    label: 'From Power & Voltage: P / V',
    fields: [
      { key: 'power', label: 'Power P (W)', placeholder: 'e.g., 2.5' },
      { key: 'vDrop', label: 'Voltage V (V)', placeholder: 'e.g., 5' },
    ],
  },
  {
    id: 'i_dcdc_in',
    metricTypes: ['Current', 'Custom'],
    label: 'Converter Input Current: (Vout × Iout) / (η × Vin)',
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 28' },
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 5' },
      { key: 'iOut', label: 'Output Current Iout (A)', placeholder: 'e.g., 2' },
      { key: 'efficiencyPct', label: 'Efficiency η (%)', placeholder: 'e.g., 85' },
    ],
  },
  {
    id: 'p_vi',
    metricTypes: ['Power', 'Custom'],
    label: 'Power from V & I: |Vin − Vout| × I',
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 12' },
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 5' },
      { key: 'iLoad', label: 'Current I (A)', placeholder: 'e.g., 0.1' },
    ],
  },
  {
    id: 'p_i2r',
    metricTypes: ['Power', 'Custom'],
    label: 'Conduction Power: I² × R',
    fields: [
      { key: 'iLoad', label: 'Current I (A)', placeholder: 'e.g., 0.05' },
      { key: 'resistance', label: 'Resistance R (Ω)', placeholder: 'e.g., 100' },
    ],
  },
  {
    id: 'p_v2r',
    metricTypes: ['Power', 'Custom'],
    label: 'Resistive Power: (Vin − Vout)² / R',
    fields: [
      { key: 'vIn', label: 'Input Voltage Vin (V)', placeholder: 'e.g., 5' },
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 0' },
      { key: 'resistance', label: 'Resistance R (Ω)', placeholder: 'e.g., 400' },
    ],
  },
  {
    id: 'p_dcdc_loss',
    metricTypes: ['Power', 'Custom'],
    label: 'Converter Power Loss: Vout × Iout × (1/η − 1)',
    fields: [
      { key: 'vOut', label: 'Output Voltage Vout (V)', placeholder: 'e.g., 5' },
      { key: 'iOut', label: 'Output Current Iout (A)', placeholder: 'e.g., 3' },
      { key: 'efficiencyPct', label: 'Efficiency η (%)', placeholder: 'e.g., 85' },
    ],
  },
  {
    id: 't_junction',
    metricTypes: ['Temperature', 'Custom'],
    label: 'Junction Temperature: Tamb + Ploss × Rth',
    fields: [
      { key: 'tAmb', label: 'Ambient Temp Tamb (°C)', placeholder: 'e.g., 75' },
      { key: 'pLoss', label: 'Power Loss Ploss (W)', placeholder: 'e.g., 1.5' },
      { key: 'rTh', label: 'Thermal Resistance Rth (°C/W)', placeholder: 'e.g., 15' },
    ],
  },
];

export function getModesForMetric(metricType: MetricType): CalculatorModeDef[] {
  return CALCULATOR_MODES.filter((m) => m.metricTypes.includes(metricType));
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function calculateActualStressFromIO(
  mode: CalculatorMode,
  inputs: CalculatorInputs,
  targetUnit: string
): CalculatorResult {
  const fail = (error: string, baseUnit = ''): CalculatorResult => ({
    valid: false,
    error,
    baseUnit,
    targetUnit,
  });

  const ok = (baseValue: number, baseUnit: string, formulaText: string): CalculatorResult => {
    const convertedValue = convertUnitValue(baseValue, baseUnit, targetUnit);
    return {
      valid: true,
      baseValue,
      baseUnit,
      convertedValue,
      targetUnit,
      formulaText,
    };
  };

  switch (mode) {
    case 'v_diff': {
      if (!isNum(inputs.vIn) || !isNum(inputs.vOut)) {
        return fail('Enter both Vin and Vout.', 'V');
      }
      const val = Math.abs(inputs.vIn - inputs.vOut);
      return ok(
        val,
        'V',
        `|${formatNumber(inputs.vIn)} − ${formatNumber(inputs.vOut)}| = ${formatNumber(val, 6)} V`
      );
    }

    case 'v_divider': {
      if (!isNum(inputs.vIn) || !isNum(inputs.rTop) || !isNum(inputs.rBottom)) {
        return fail('Enter Vin, R1, and R2.', 'V');
      }
      if (inputs.rTop < 0 || inputs.rBottom < 0 || inputs.rTop + inputs.rBottom <= 0) {
        return fail('R1 + R2 must be greater than 0.', 'V');
      }
      const val = (inputs.vIn * inputs.rBottom) / (inputs.rTop + inputs.rBottom);
      return ok(
        val,
        'V',
        `${formatNumber(inputs.vIn)} × ${formatNumber(inputs.rBottom)} / (${formatNumber(inputs.rTop)} + ${formatNumber(inputs.rBottom)}) = ${formatNumber(val, 6)} V`
      );
    }

    case 'v_rms_peak': {
      if (!isNum(inputs.vRms) || inputs.vRms < 0) {
        return fail('Enter a non-negative Vrms.', 'V');
      }
      const val = inputs.vRms * Math.SQRT2;
      return ok(val, 'V', `${formatNumber(inputs.vRms)} × √2 = ${formatNumber(val, 6)} V`);
    }

    case 'i_ohm': {
      if (!isNum(inputs.vIn) || !isNum(inputs.vOut) || !isNum(inputs.resistance)) {
        return fail('Enter Vin, Vout, and Resistance.', 'A');
      }
      if (inputs.resistance <= 0) {
        return fail('Resistance must be greater than 0 Ω.', 'A');
      }
      const val = Math.abs(inputs.vIn - inputs.vOut) / inputs.resistance;
      return ok(
        val,
        'A',
        `|${formatNumber(inputs.vIn)} − ${formatNumber(inputs.vOut)}| / ${formatNumber(inputs.resistance)} = ${formatNumber(val, 6)} A`
      );
    }

    case 'i_power_v': {
      if (!isNum(inputs.power) || !isNum(inputs.vDrop)) {
        return fail('Enter Power and Voltage.', 'A');
      }
      if (inputs.vDrop <= 0) {
        return fail('Voltage must be greater than 0 V.', 'A');
      }
      const val = Math.abs(inputs.power) / inputs.vDrop;
      return ok(
        val,
        'A',
        `${formatNumber(Math.abs(inputs.power))} / ${formatNumber(inputs.vDrop)} = ${formatNumber(val, 6)} A`
      );
    }

    case 'i_dcdc_in': {
      if (
        !isNum(inputs.vIn) ||
        !isNum(inputs.vOut) ||
        !isNum(inputs.iOut) ||
        !isNum(inputs.efficiencyPct)
      ) {
        return fail('Enter Vin, Vout, Iout, and Efficiency.', 'A');
      }
      if (inputs.vIn <= 0) return fail('Vin must be greater than 0 V.', 'A');
      if (inputs.efficiencyPct <= 0 || inputs.efficiencyPct > 100) {
        return fail('Efficiency must be between 0 and 100%.', 'A');
      }
      const eta = inputs.efficiencyPct / 100;
      const val = (Math.abs(inputs.vOut) * Math.abs(inputs.iOut)) / (eta * inputs.vIn);
      return ok(
        val,
        'A',
        `(${formatNumber(inputs.vOut)} × ${formatNumber(inputs.iOut)}) / (${formatNumber(eta)} × ${formatNumber(inputs.vIn)}) = ${formatNumber(val, 6)} A`
      );
    }

    case 'p_vi': {
      if (!isNum(inputs.vIn) || !isNum(inputs.vOut) || !isNum(inputs.iLoad)) {
        return fail('Enter Vin, Vout, and Current.', 'W');
      }
      const val = Math.abs(inputs.vIn - inputs.vOut) * Math.abs(inputs.iLoad);
      return ok(
        val,
        'W',
        `|${formatNumber(inputs.vIn)} − ${formatNumber(inputs.vOut)}| × ${formatNumber(Math.abs(inputs.iLoad))} = ${formatNumber(val, 6)} W`
      );
    }

    case 'p_i2r': {
      if (!isNum(inputs.iLoad) || !isNum(inputs.resistance)) {
        return fail('Enter Current and Resistance.', 'W');
      }
      if (inputs.resistance < 0) return fail('Resistance cannot be negative.', 'W');
      const val = inputs.iLoad * inputs.iLoad * inputs.resistance;
      return ok(
        val,
        'W',
        `${formatNumber(inputs.iLoad)}² × ${formatNumber(inputs.resistance)} = ${formatNumber(val, 6)} W`
      );
    }

    case 'p_v2r': {
      if (!isNum(inputs.vIn) || !isNum(inputs.vOut) || !isNum(inputs.resistance)) {
        return fail('Enter Vin, Vout, and Resistance.', 'W');
      }
      if (inputs.resistance <= 0) return fail('Resistance must be greater than 0 Ω.', 'W');
      const dv = inputs.vIn - inputs.vOut;
      const val = (dv * dv) / inputs.resistance;
      return ok(
        val,
        'W',
        `(${formatNumber(inputs.vIn)} − ${formatNumber(inputs.vOut)})² / ${formatNumber(inputs.resistance)} = ${formatNumber(val, 6)} W`
      );
    }

    case 'p_dcdc_loss': {
      if (!isNum(inputs.vOut) || !isNum(inputs.iOut) || !isNum(inputs.efficiencyPct)) {
        return fail('Enter Vout, Iout, and Efficiency.', 'W');
      }
      if (inputs.efficiencyPct <= 0 || inputs.efficiencyPct > 100) {
        return fail('Efficiency must be between 0 and 100%.', 'W');
      }
      const eta = inputs.efficiencyPct / 100;
      const pOut = Math.abs(inputs.vOut * inputs.iOut);
      const val = pOut * (1 / eta - 1);
      return ok(
        val,
        'W',
        `${formatNumber(pOut)} × (1 / ${formatNumber(eta)} − 1) = ${formatNumber(val, 6)} W`
      );
    }

    case 't_junction': {
      if (!isNum(inputs.tAmb) || !isNum(inputs.pLoss) || !isNum(inputs.rTh)) {
        return fail('Enter Tamb, Power Loss, and Rth.', '°C');
      }
      if (inputs.pLoss < 0 || inputs.rTh < 0) {
        return fail('Power Loss and Rth cannot be negative.', '°C');
      }
      const val = inputs.tAmb + inputs.pLoss * inputs.rTh;
      return ok(
        val,
        '°C',
        `${formatNumber(inputs.tAmb)} + ${formatNumber(inputs.pLoss)} × ${formatNumber(inputs.rTh)} = ${formatNumber(val, 4)} °C`
      );
    }
  }
}
