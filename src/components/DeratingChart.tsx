import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  convertUnitValue,
  evaluateMetric,
  formatNumber,
  generateDeratingCurveData,
} from '../engine/calculations';
import { DeratingThresholds, StatusLevel, StressMetric } from '../types/derating';
import { StatusBadge } from './StatusBadge';

interface DeratingChartProps {
  metrics: StressMetric[];
  selectedMetricId: string;
  onSelectMetric: (metricId: string) => void;
  thresholds: DeratingThresholds;
}

const STATUS_COLOR: Record<StatusLevel, string> = {
  PASS: '#16a34a',
  CAUTION: '#d97706',
  FAIL: '#dc2626',
  INCOMPLETE: '#64748b',
  INVALID: '#9333ea',
};

export const DeratingChart: React.FC<DeratingChartProps> = ({
  metrics,
  selectedMetricId,
  onSelectMetric,
  thresholds,
}) => {
  const metric = metrics.find((m) => m.id === selectedMetricId) ?? metrics[0];
  if (!metric) {
    return null;
  }

  const evaluation = evaluateMetric(metric, thresholds);
  const data = generateDeratingCurveData(metric, evaluation);
  const pointColor = STATUS_COLOR[evaluation.status];

  const isTempCheck = metric.metricType === 'Temperature';
  const appliedInRatingUnit =
    typeof metric.actualStress === 'number' && Number.isFinite(metric.actualStress)
      ? convertUnitValue(
          metric.actualStress,
          metric.actualUnit?.trim() || metric.unit,
          metric.unit
        )
      : null;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title" style={{ fontSize: '1rem' }}>
            {isTempCheck ? 'Temperature Limit Comparison' : 'Derating Curve'}
          </h3>
          <p className="card-subtitle">
            {isTempCheck
              ? 'Actual temperature compared against the rated temperature limit'
              : `Allowable ${metric.parameterName} (${metric.unit}) vs. Temperature (°C)`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <StatusBadge status={evaluation.status} />
          <select
            aria-label="Select metric for chart"
            className="select"
            style={{ width: 'auto', minWidth: '170px' }}
            value={metric.id}
            onChange={(e) => onSelectMetric(e.target.value)}
          >
            {metrics.map((m) => (
              <option key={m.id} value={m.id}>
                {m.parameterName} ({m.unit || '—'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {data.length === 0 ? (
        <div
          style={{
            padding: '32px 16px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            background: 'var(--bg-muted)',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          Enter a valid Maximum Stress Rating to render the derating curve.
        </div>
      ) : (
        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 14, right: 24, left: 10, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="tempC"
                type="number"
                domain={['dataMin', 'dataMax']}
                label={{
                  value: 'Temperature (°C)',
                  position: 'insideBottom',
                  offset: -10,
                  style: { fill: '#475569', fontSize: 12 },
                }}
                tick={{ fontSize: 12, fill: '#475569' }}
              />
              <YAxis
                label={{
                  value: `${metric.parameterName} (${metric.unit})`,
                  angle: -90,
                  position: 'insideLeft',
                  style: { fill: '#475569', fontSize: 12 },
                }}
                tick={{ fontSize: 12, fill: '#475569' }}
              />
              <Tooltip
                formatter={(value: unknown, name: string) => [
                  `${formatNumber(Number(value), 4)} ${metric.unit}`,
                  name,
                ]}
                labelFormatter={(label) => `Temperature: ${label} °C`}
              />
              <Legend verticalAlign="top" height={32} />

              <Line
                type="linear"
                dataKey="allowableStress"
                name={isTempCheck ? 'Rated Temp Limit' : 'Allowable Stress'}
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#0d9488' }}
                isAnimationActive={false}
              />

              {appliedInRatingUnit !== null && (
                  <ReferenceLine
                    y={appliedInRatingUnit}
                    stroke={pointColor}
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    label={{
                      value: `Applied: ${formatNumber(appliedInRatingUnit, 4)} ${metric.unit}`,
                      position: 'insideTopRight',
                      fill: pointColor,
                      fontSize: 11,
                    }}
                  />
                )}

              {appliedInRatingUnit !== null &&
                evaluation.effectiveTempC !== null && (
                  <ReferenceDot
                    x={evaluation.effectiveTempC}
                    y={appliedInRatingUnit}
                    r={6}
                    fill={pointColor}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
