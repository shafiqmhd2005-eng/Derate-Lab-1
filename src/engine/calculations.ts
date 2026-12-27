import {
  ApplyToSameOptions,
  ComponentItem,
  DeratingCurvePoint,
  DeratingThresholds,
  ILLUSTRATIVE_DEFAULT_THRESHOLDS,
  MetricEvaluation,
  StatusLevel,
  StressMetric,
} from '../types/derating';

export const KELVIN_OFFSET = 273.15;

const SI_PREFIX_FACTORS: Record<string, number> = {
  M: 1e6,
  k: 1e3,
  '': 1,
  m: 1e-3,
  µ: 1e-6,
  u: 1e-6,
  n: 1e-9,
  p: 1e-12,
};

export function parseSiUnit(unit: string): { prefix: string; base: string; factor: number } | null {
  const trimmed = unit.trim();
  if (!trimmed) return null;
  for (const base of ['V', 'W', 'A']) {
    if (trimmed === base) {
      return { prefix: '', base, factor: 1 };
    }
    if (trimmed.endsWith(base) && trimmed.length === base.length + 1) {
      const prefix = trimmed.slice(0, 1);
      if (prefix in SI_PREFIX_FACTORS) {
        return { prefix, base, factor: SI_PREFIX_FACTORS[prefix] };
      }
    }
  }
  return null;
}

export function convertUnitValue(value: number, fromUnit: string, toUnit: string): number {
  if (fromUnit === toUnit || !fromUnit || !toUnit) return value;
  const from = parseSiUnit(fromUnit);
  const to = parseSiUnit(toUnit);
  if (from && to && from.base === to.base) {
    return value * (from.factor / to.factor);
  }
  return value;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatNumber(value: number | null | undefined, maxDecimals = 4): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  if (!Number.isFinite(value)) {
    return '∞';
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return rounded.toString();
}

export function celsiusToKelvin(tempC: number): number {
  return tempC + KELVIN_OFFSET;
}

export function estimateJunctionTempC(
  ambientTempC: number,
  powerLossW: number,
  thermalResistanceCPerW: number
): number {
  return ambientTempC + powerLossW * thermalResistanceCPerW;
}

export function computeLinearDeratedLimit(
  maxRating: number,
  effectiveTempC: number,
  startTempC: number,
  zeroStressTempC: number
): number {
  if (effectiveTempC <= startTempC) {
    return maxRating;
  }
  if (effectiveTempC >= zeroStressTempC) {
    return 0;
  }
  const ratio = (zeroStressTempC - effectiveTempC) / (zeroStressTempC - startTempC);
  const raw = maxRating * ratio;
  return Math.max(0, Math.min(maxRating, raw));
}

export function classifyStatus(
  utilizationPercent: number,
  thresholds: DeratingThresholds = ILLUSTRATIVE_DEFAULT_THRESHOLDS
): StatusLevel {
  if (!Number.isFinite(utilizationPercent)) {
    return 'FAIL';
  }
  if (utilizationPercent < thresholds.passMaxPercent) {
    return 'PASS';
  }
  if (utilizationPercent <= thresholds.cautionMaxPercent) {
    return 'CAUTION';
  }
  return 'FAIL';
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

export function evaluateMetric(
  metric: StressMetric,
  thresholds: DeratingThresholds = ILLUSTRATIVE_DEFAULT_THRESHOLDS
): MetricEvaluation {
  const errors: string[] = [];
  const missingFields: string[] = [];
  const assumptions: string[] = [];
  const formulaLines: string[] = [];

  if (!metric.parameterName.trim()) {
    errors.push('Electrical derating parameter name is required.');
  }

  if (!metric.unit.trim()) {
    errors.push(
      metric.metricType === 'Custom'
        ? 'Unit is required for custom metrics.'
        : 'Metric unit is required.'
    );
  }

  if (
    !isFiniteNumber(thresholds.passMaxPercent) ||
    !isFiniteNumber(thresholds.cautionMaxPercent) ||
    thresholds.passMaxPercent <= 0 ||
    thresholds.cautionMaxPercent < thresholds.passMaxPercent
  ) {
    errors.push('Invalid status thresholds: Pass limit must be > 0 and <= Caution limit.');
  }

  const isElectrical =
    metric.metricType === 'Voltage' ||
    metric.metricType === 'Power' ||
    metric.metricType === 'Current';

  if (isElectrical) {
    if (isFiniteNumber(metric.actualStress) && metric.actualStress < 0) {
      errors.push('Actual operating stress cannot be negative for electrical metrics.');
    }
    if (isFiniteNumber(metric.maxRating) && metric.maxRating < 0) {
      errors.push('Maximum stress rating cannot be negative for electrical metrics.');
    }
  }

  if (isFiniteNumber(metric.maxRating) && metric.metricType !== 'Temperature' && metric.maxRating === 0) {
    errors.push('Maximum stress rating cannot be zero (division by zero).');
  }

  if (
    metric.metricType === 'Temperature' &&
    isFiniteNumber(metric.maxRating) &&
    celsiusToKelvin(metric.maxRating) <= 0
  ) {
    errors.push('Maximum temperature rating must be above absolute zero (-273.15 °C).');
  }

  if (
    metric.metricType === 'Temperature' &&
    isFiniteNumber(metric.actualStress) &&
    celsiusToKelvin(metric.actualStress) <= 0
  ) {
    errors.push('Actual operating temperature must be above absolute zero (-273.15 °C).');
  }

  const td = metric.tempDerating;
  if (isFiniteNumber(td.thermalResistanceCPerW) && td.thermalResistanceCPerW < 0) {
    errors.push('Thermal resistance (°C/W) cannot be negative.');
  }
  if (isFiniteNumber(td.powerLossW) && td.powerLossW < 0) {
    errors.push('Power loss (W) cannot be negative.');
  }

  if (td.enabled && metric.metricType !== 'Temperature') {
    if (
      isFiniteNumber(td.startTempC) &&
      isFiniteNumber(td.zeroStressTempC) &&
      td.zeroStressTempC <= td.startTempC
    ) {
      errors.push('Zero allowable stress temperature must be greater than derating start temperature.');
    }
  }

  if (errors.length > 0) {
    return {
      status: 'INVALID',
      errors,
      missingFields,
      stressRatioPercent: null,
      allowableStress: null,
      allowableUtilizationPercent: null,
      remainingMargin: null,
      effectiveTempC: null,
      junctionTempC: null,
      kelvinActual: null,
      kelvinMax: null,
      assumptions,
      formulaLines,
    };
  }

  // Check missing fields
  if (!isFiniteNumber(metric.maxRating)) {
    missingFields.push('Maximum stress rating');
  }
  if (!isFiniteNumber(metric.actualStress)) {
    missingFields.push('Actual operating stress');
  }
  if (td.enabled && metric.metricType !== 'Temperature') {
    if (!isFiniteNumber(td.startTempC)) {
      missingFields.push('Derating start temperature');
    }
    if (!isFiniteNumber(td.zeroStressTempC)) {
      missingFields.push('Zero allowable stress temperature');
    }
    if (!isFiniteNumber(td.operatingTempC)) {
      missingFields.push('Operating / ambient temperature');
    }
  }

  if (missingFields.length > 0) {
    return {
      status: 'INCOMPLETE',
      errors: [],
      missingFields,
      stressRatioPercent: null,
      allowableStress: null,
      allowableUtilizationPercent: null,
      remainingMargin: null,
      effectiveTempC: null,
      junctionTempC: null,
      kelvinActual: null,
      kelvinMax: null,
      assumptions,
      formulaLines,
    };
  }

  const maxRating = metric.maxRating as number;
  const rawActualStress = metric.actualStress as number;
  const unit = metric.unit;
  const actualUnit = metric.actualUnit?.trim() || unit;
  const actualStress = convertUnitValue(rawActualStress, actualUnit, unit);
  const hasUnitConversion = actualUnit !== unit && actualStress !== rawActualStress;

  // Thermal estimation if thermal resistance and power loss are provided
  let junctionTempC: number | null = null;
  if (
    isFiniteNumber(td.operatingTempC) &&
    isFiniteNumber(td.thermalResistanceCPerW) &&
    isFiniteNumber(td.powerLossW)
  ) {
    junctionTempC = estimateJunctionTempC(
      td.operatingTempC,
      td.powerLossW,
      td.thermalResistanceCPerW
    );
    assumptions.push(
      `Junction temperature estimated as T_j = T_amb + P_loss × R_th = ${formatNumber(td.operatingTempC)} + ${formatNumber(td.powerLossW)} × ${formatNumber(td.thermalResistanceCPerW)} = ${formatNumber(junctionTempC)} °C.`
    );
  }

  // Temperature metric branch (absolute Kelvin ratio)
  if (metric.metricType === 'Temperature') {
    const kelvinActual = celsiusToKelvin(actualStress);
    const kelvinMax = celsiusToKelvin(maxRating);
    const stressRatioPercent = (kelvinActual / kelvinMax) * 100;
    const remainingMargin = maxRating - actualStress;
    const status = classifyStatus(stressRatioPercent, thresholds);

    assumptions.push(
      `Absolute-temperature ratio converts Celsius to Kelvin first (K = °C + ${KELVIN_OFFSET}).`
    );
    assumptions.push(
      `Status thresholds (illustrative defaults): PASS < ${thresholds.passMaxPercent}%, CAUTION ${thresholds.passMaxPercent}%–${thresholds.cautionMaxPercent}%, FAIL > ${thresholds.cautionMaxPercent}%.`
    );

    formulaLines.push(`T_actual (K) = ${formatNumber(actualStress)} °C + ${KELVIN_OFFSET} = ${formatNumber(kelvinActual)} K`);
    formulaLines.push(`T_max (K) = ${formatNumber(maxRating)} °C + ${KELVIN_OFFSET} = ${formatNumber(kelvinMax)} K`);
    formulaLines.push(`Stress Ratio = T_actual (K) / T_max (K) × 100`);
    formulaLines.push(`Stress Ratio = ${formatNumber(kelvinActual)} / ${formatNumber(kelvinMax)} × 100 = ${formatNumber(stressRatioPercent, 2)}%`);
    formulaLines.push(`Remaining Margin = ${formatNumber(maxRating)} °C − ${formatNumber(actualStress)} °C = ${formatNumber(remainingMargin)} °C`);

    if (junctionTempC !== null) {
      formulaLines.push(
        `Estimated Junction Temp = ${formatNumber(td.operatingTempC)} + ${formatNumber(td.powerLossW)} × ${formatNumber(td.thermalResistanceCPerW)} = ${formatNumber(junctionTempC)} °C`
      );
    }

    return {
      status,
      errors: [],
      missingFields: [],
      stressRatioPercent,
      allowableStress: maxRating,
      allowableUtilizationPercent: stressRatioPercent,
      remainingMargin,
      effectiveTempC: actualStress,
      junctionTempC,
      kelvinActual,
      kelvinMax,
      assumptions,
      formulaLines,
    };
  }

  // Standard / Linear temperature derating branch
  const stressRatioPercent = (actualStress / maxRating) * 100;
  let allowableStress = maxRating;
  let effectiveTempC: number | null = isFiniteNumber(td.operatingTempC) ? td.operatingTempC : null;

  if (hasUnitConversion) {
    assumptions.push(
      `Converted Actual Operating Stress from ${formatNumber(rawActualStress, 6)} ${actualUnit} to ${formatNumber(actualStress, 6)} ${unit}.`
    );
    formulaLines.push(
      `Unit Conversion: ${formatNumber(rawActualStress, 6)} ${actualUnit} = ${formatNumber(actualStress, 6)} ${unit}`
    );
  }

  formulaLines.push(`Stress Ratio = Actual Stress / Rated Limit × 100`);
  formulaLines.push(
    `Stress Ratio = ${formatNumber(actualStress)} / ${formatNumber(maxRating)} × 100 = ${formatNumber(stressRatioPercent, 2)}%`
  );

  if (td.enabled) {
    const startTempC = td.startTempC as number;
    const zeroStressTempC = td.zeroStressTempC as number;
    effectiveTempC = junctionTempC !== null ? junctionTempC : (td.operatingTempC as number);

    if (junctionTempC !== null) {
      formulaLines.push(
        `Effective Temp (T_j) = ${formatNumber(td.operatingTempC)} + ${formatNumber(td.powerLossW)} × ${formatNumber(td.thermalResistanceCPerW)} = ${formatNumber(junctionTempC)} °C`
      );
    }

    allowableStress = computeLinearDeratedLimit(
      maxRating,
      effectiveTempC,
      startTempC,
      zeroStressTempC
    );

    assumptions.push(
      `Linear temperature derating: full rated limit (${formatNumber(maxRating)} ${unit}) below ${formatNumber(startTempC)} °C, linearly reduced to 0 ${unit} at ${formatNumber(zeroStressTempC)} °C, clamped to [0, ${formatNumber(maxRating)}].`
    );

    if (effectiveTempC <= startTempC) {
      formulaLines.push(
        `Since T_eff (${formatNumber(effectiveTempC)} °C) ≤ T_start (${formatNumber(startTempC)} °C), Allowable Stress = ${formatNumber(allowableStress)} ${unit}`
      );
    } else if (effectiveTempC >= zeroStressTempC) {
      formulaLines.push(
        `Since T_eff (${formatNumber(effectiveTempC)} °C) ≥ T_zero (${formatNumber(zeroStressTempC)} °C), Allowable Stress = 0 ${unit}`
      );
    } else {
      formulaLines.push(
        `Allowable Stress = ${formatNumber(maxRating)} × (${formatNumber(zeroStressTempC)} − ${formatNumber(effectiveTempC)}) / (${formatNumber(zeroStressTempC)} − ${formatNumber(startTempC)}) = ${formatNumber(allowableStress)} ${unit}`
      );
    }
  } else {
    assumptions.push('No temperature derating curve applied; allowable stress equals maximum stress rating.');
  }

  let allowableUtilizationPercent: number;
  if (allowableStress <= 0) {
    allowableUtilizationPercent = actualStress > 0 ? Infinity : 0;
  } else {
    allowableUtilizationPercent = (actualStress / allowableStress) * 100;
  }

  const remainingMargin = allowableStress - actualStress;
  const status = classifyStatus(allowableUtilizationPercent, thresholds);

  assumptions.push(
    `Status thresholds (illustrative defaults): PASS < ${thresholds.passMaxPercent}%, CAUTION ${thresholds.passMaxPercent}%–${thresholds.cautionMaxPercent}%, FAIL > ${thresholds.cautionMaxPercent}%.`
  );

  if (td.enabled) {
    formulaLines.push(
      `Allowable Utilization = ${formatNumber(actualStress)} / ${formatNumber(allowableStress)} × 100 = ${formatNumber(allowableUtilizationPercent, 2)}%`
    );
  }
  formulaLines.push(
    `Remaining Margin = ${formatNumber(allowableStress)} − ${formatNumber(actualStress)} = ${formatNumber(remainingMargin)} ${unit}`
  );

  return {
    status,
    errors: [],
    missingFields: [],
    stressRatioPercent,
    allowableStress,
    allowableUtilizationPercent,
    remainingMargin,
    effectiveTempC,
    junctionTempC,
    kelvinActual: null,
    kelvinMax: null,
    assumptions,
    formulaLines,
  };
}

export function generateDeratingCurveData(
  metric: StressMetric,
  evaluation: MetricEvaluation
): DeratingCurvePoint[] {
  if (!isFiniteNumber(metric.maxRating) || metric.maxRating <= 0) {
    return [];
  }

  const maxRating = metric.maxRating;
  const rawApplied = isFiniteNumber(metric.actualStress) ? metric.actualStress : null;
  const appliedStress =
    rawApplied !== null
      ? convertUnitValue(rawApplied, metric.actualUnit?.trim() || metric.unit, metric.unit)
      : null;

  if (metric.metricType === 'Temperature') {
    const temps = [-40, -20, 0, 25, 50, 75, 100, 125, 150, Math.round(maxRating + 25)];
    const uniqueTemps = Array.from(new Set(temps)).sort((a, b) => a - b);
    return uniqueTemps.map((t) => ({
      tempC: t,
      allowableStress: maxRating,
      appliedStress,
    }));
  }

  const td = metric.tempDerating;
  if (
    td.enabled &&
    isFiniteNumber(td.startTempC) &&
    isFiniteNumber(td.zeroStressTempC) &&
    td.zeroStressTempC > td.startTempC
  ) {
    const minT = Math.min(-40, td.startTempC - 25, evaluation.effectiveTempC ?? td.startTempC);
    const maxT = Math.max(td.zeroStressTempC + 15, evaluation.effectiveTempC ?? td.zeroStressTempC);
    const points = new Set<number>([
      Math.round(minT),
      0,
      25,
      td.startTempC,
      (td.startTempC + td.zeroStressTempC) / 2,
      td.zeroStressTempC,
      Math.round(maxT),
    ]);
    if (evaluation.effectiveTempC !== null) {
      points.add(evaluation.effectiveTempC);
    }
    return Array.from(points)
      .sort((a, b) => a - b)
      .map((tempC) => ({
        tempC,
        allowableStress: computeLinearDeratedLimit(
          maxRating,
          tempC,
          td.startTempC as number,
          td.zeroStressTempC as number
        ),
        appliedStress,
      }));
  }

  // Flat rating curve when temp derating is disabled
  const temps = [-40, 0, 25, 55, 85, 125, 150];
  return temps.map((tempC) => ({
    tempC,
    allowableStress: maxRating,
    appliedStress,
  }));
}

export function generateCircuitReferences(startRef: string, quantity: number): string[] {
  const trimmed = startRef.trim();
  if (!trimmed || quantity <= 0 || !Number.isInteger(quantity)) {
    return [];
  }

  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) {
    return Array.from({ length: quantity }, (_, i) => `${trimmed}${i + 1}`);
  }

  const prefix = match[1];
  const numStr = match[2];
  const startNum = parseInt(numStr, 10);
  const padLength = numStr.length;

  return Array.from({ length: quantity }, (_, i) => {
    const nextNum = startNum + i;
    const formattedNum =
      numStr.startsWith('0') && String(nextNum).length < padLength
        ? String(nextNum).padStart(padLength, '0')
        : String(nextNum);
    return `${prefix}${formattedNum}`;
  });
}

export function validateCircuitReferences(
  refs: string[],
  existingRefs: string[]
): Record<number, string> {
  const errors: Record<number, string> = {};
  const existingSet = new Set(existingRefs.map((r) => r.trim().toUpperCase()));
  const seen = new Map<string, number>();

  refs.forEach((ref, idx) => {
    const normalized = ref.trim().toUpperCase();
    if (!normalized) {
      errors[idx] = 'Circuit reference cannot be empty.';
      return;
    }
    if (existingSet.has(normalized)) {
      errors[idx] = `Reference "${ref.trim()}" already exists in this project.`;
      return;
    }
    if (seen.has(normalized)) {
      const firstIdx = seen.get(normalized)!;
      errors[firstIdx] = `Duplicate reference "${ref.trim()}".`;
      errors[idx] = `Duplicate reference "${ref.trim()}".`;
    } else {
      seen.set(normalized, idx);
    }
  });

  return errors;
}

export function applyMetricsToMatchingComponents(
  sourceComponent: ComponentItem,
  allComponents: ComponentItem[],
  options: ApplyToSameOptions
): { updatedComponents: ComponentItem[]; affectedCount: number } {
  const sourceKey = sourceComponent.genericPartName.trim().toLowerCase();
  if (!sourceKey) {
    return { updatedComponents: allComponents, affectedCount: 0 };
  }

  let affectedCount = 0;

  const updatedComponents = allComponents.map((comp) => {
    if (comp.id === sourceComponent.id) {
      return comp;
    }
    if (comp.genericPartName.trim().toLowerCase() !== sourceKey) {
      return comp;
    }

    affectedCount += 1;
    const nextMetrics = [...comp.metrics];

    for (const srcMetric of sourceComponent.metrics) {
      const matchIdx = nextMetrics.findIndex(
        (m) =>
          m.metricType === srcMetric.metricType &&
          m.parameterName.trim().toLowerCase() === srcMetric.parameterName.trim().toLowerCase()
      );

      if (matchIdx === -1) {
        if (!options.copyDefinitions) {
          continue;
        }
        // Add new metric without copying actualStress so it remains Incomplete
        nextMetrics.push({
          id: createId('metric'),
          metricType: srcMetric.metricType,
          parameterName: srcMetric.parameterName,
          unit: srcMetric.unit,
          maxRating: options.copyMaxRatings ? srcMetric.maxRating : undefined,
          actualStress: undefined,
          guidelines: srcMetric.guidelines,
          remarks: '',
          tempDerating: options.copyTempDerating
            ? { ...srcMetric.tempDerating }
            : { enabled: false },
        });
      } else {
        const existing = nextMetrics[matchIdx];
        nextMetrics[matchIdx] = {
          ...existing,
          ...(options.copyDefinitions
            ? {
                unit: srcMetric.unit,
                guidelines: srcMetric.guidelines,
              }
            : {}),
          ...(options.copyMaxRatings
            ? {
                maxRating: srcMetric.maxRating,
              }
            : {}),
          ...(options.copyTempDerating
            ? {
                tempDerating: {
                  ...srcMetric.tempDerating,
                },
              }
            : {}),
          // Always preserve individual operating stress value
          actualStress: existing.actualStress,
        };
      }
    }

    return {
      ...comp,
      metrics: nextMetrics,
    };
  });

  return { updatedComponents, affectedCount };
}

export function getOverallComponentStatus(
  component: ComponentItem,
  thresholds: DeratingThresholds = ILLUSTRATIVE_DEFAULT_THRESHOLDS
): StatusLevel {
  if (component.metrics.length === 0) {
    return 'INCOMPLETE';
  }
  const statuses = component.metrics.map((m) => evaluateMetric(m, thresholds).status);
  if (statuses.includes('INVALID')) return 'INVALID';
  if (statuses.includes('FAIL')) return 'FAIL';
  if (statuses.includes('CAUTION')) return 'CAUTION';
  if (statuses.includes('INCOMPLETE')) return 'INCOMPLETE';
  return 'PASS';
}
