import React, { useState } from 'react';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react';
import {
  evaluateMetric,
  formatNumber,
  getOverallComponentStatus,
} from '../engine/calculations';
import {
  calculateActualStressFromIO,
  CalculatorInputs,
  CalculatorMode,
  getModesForMetric,
} from '../engine/stressCalculator';
import {
  ComponentItem,
  Project,
  StressMetric,
  UNIT_OPTIONS_BY_METRIC,
} from '../types/derating';
import { DeratingChart } from './DeratingChart';
import { StatusBadge } from './StatusBadge';

interface OperatingStressSectionProps {
  project: Project;
  selectedComponentId: string | null;
  onSelectComponent: (id: string) => void;
  onUpdateComponent: (comp: ComponentItem) => void;
}

export const OperatingStressSection: React.FC<OperatingStressSectionProps> = ({
  project,
  selectedComponentId,
  onSelectComponent,
  onUpdateComponent,
}) => {
  const selectedComp =
    project.components.find((c) => c.id === selectedComponentId) ??
    project.components[0] ??
    null;

  const [expandedCalcs, setExpandedCalcs] = useState<Record<string, boolean>>({});
  const [expandedIoCalc, setExpandedIoCalc] = useState<Record<string, boolean>>({});
  const [ioModes, setIoModes] = useState<Record<string, CalculatorMode>>({});
  const [ioInputs, setIoInputs] = useState<Record<string, CalculatorInputs>>({});
  const [chartMetricId, setChartMetricId] = useState<string>('');

  const parseOptionalNumber = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleMetricChange = (
    metricId: string,
    updater: (m: StressMetric) => StressMetric
  ) => {
    if (!selectedComp) return;
    onUpdateComponent({
      ...selectedComp,
      metrics: selectedComp.metrics.map((m) => (m.id === metricId ? updater(m) : m)),
    });
  };

  const toggleCalc = (metricId: string) => {
    setExpandedCalcs((prev) => ({ ...prev, [metricId]: !prev[metricId] }));
  };

  const toggleIoCalc = (metricId: string) => {
    setExpandedIoCalc((prev) => ({ ...prev, [metricId]: !prev[metricId] }));
  };

  if (project.components.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
        Add components and configure their parameters first to enter operating stress values.
      </div>
    );
  }

  const activeChartMetricId =
    selectedComp?.metrics.some((m) => m.id === chartMetricId)
      ? chartMetricId
      : selectedComp?.metrics[0]?.id ?? '';

  return (
    <div className="split-layout">
      <aside className="card" style={{ padding: '14px' }}>
        <h2 className="card-title" style={{ fontSize: '0.98rem', marginBottom: '10px' }}>
          Components ({project.components.length})
        </h2>
        <div className="component-list">
          {project.components.map((comp) => {
            const status = getOverallComponentStatus(comp, project.thresholds);
            return (
              <button
                key={comp.id}
                type="button"
                className={`component-list-item ${
                  selectedComp?.id === comp.id ? 'selected' : ''
                }`}
                onClick={() => onSelectComponent(comp.id)}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{comp.circuitRef}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {comp.genericPartName} • {comp.metrics.length} metric(s)
                  </div>
                </div>
                <StatusBadge status={status} />
              </button>
            );
          })}
        </div>
      </aside>

      {selectedComp && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card">
            <h2 className="card-title">
              {selectedComp.circuitRef} — {selectedComp.genericPartName}
            </h2>
            <p className="card-subtitle">
              {selectedComp.partStyle || 'No part style specified'} • Enter operating stress
              values to evaluate derating automatically.
            </p>
          </div>

          {selectedComp.metrics.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
              No stress metrics configured for {selectedComp.circuitRef}. Go to{' '}
              <strong>Parameters</strong> to add metrics.
            </div>
          ) : (
            <>
              {selectedComp.metrics.map((metric) => {
                const ev = evaluateMetric(metric, project.thresholds);
                const isExpanded = Boolean(expandedCalcs[metric.id]);

                return (
                  <div key={metric.id} className="card">
                    <div className="card-header">
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1rem' }}>
                          {metric.parameterName} ({metric.unit || '—'})
                        </h3>
                        {metric.guidelines && (
                          <p className="card-subtitle">{metric.guidelines}</p>
                        )}
                      </div>
                      <StatusBadge status={ev.status} />
                    </div>

                    {ev.errors.length > 0 && (
                      <div className="alert alert-error" style={{ marginBottom: '12px' }}>
                        {ev.errors.map((err, i) => (
                          <div key={i}>{err}</div>
                        ))}
                      </div>
                    )}

                    <div className="form-grid" style={{ marginBottom: '16px' }}>
                      <div className="field">
                        <label htmlFor={`actual-${metric.id}`}>
                          Actual Operating Stress ({metric.actualUnit || metric.unit})
                        </label>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input
                            id={`actual-${metric.id}`}
                            type="number"
                            step="any"
                            className="input"
                            value={metric.actualStress ?? ''}
                            placeholder={`Enter ${metric.parameterName.toLowerCase()}`}
                            onChange={(e) =>
                              handleMetricChange(metric.id, (m) => ({
                                ...m,
                                actualStress: parseOptionalNumber(e.target.value),
                              }))
                            }
                          />
                          {(metric.metricType === 'Voltage' ||
                            metric.metricType === 'Power' ||
                            metric.metricType === 'Current') && (
                            <select
                              aria-label={`Actual operating stress unit for ${metric.parameterName}`}
                              className="select"
                              style={{ width: 'auto', minWidth: '78px' }}
                              value={metric.actualUnit || metric.unit}
                              onChange={(e) =>
                                handleMetricChange(metric.id, (m) => ({
                                  ...m,
                                  actualUnit: e.target.value,
                                }))
                              }
                            >
                              {UNIT_OPTIONS_BY_METRIC[metric.metricType].map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      {metric.tempDerating.enabled && metric.metricType !== 'Temperature' && (
                        <div className="field">
                          <label htmlFor={`op-temp-${metric.id}`}>
                            Operating / Ambient Temp (°C)
                          </label>
                          <input
                            id={`op-temp-${metric.id}`}
                            type="number"
                            step="any"
                            className="input"
                            value={metric.tempDerating.operatingTempC ?? ''}
                            placeholder="e.g., 85"
                            onChange={(e) =>
                              handleMetricChange(metric.id, (m) => ({
                                ...m,
                                tempDerating: {
                                  ...m.tempDerating,
                                  operatingTempC: parseOptionalNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </div>
                      )}

                      <div className="field">
                        <label htmlFor={`remarks-${metric.id}`}>Remarks</label>
                        <input
                          id={`remarks-${metric.id}`}
                          className="input"
                          value={metric.remarks}
                          placeholder="Optional engineering remarks"
                          onChange={(e) =>
                            handleMetricChange(metric.id, (m) => ({
                              ...m,
                              remarks: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    {/* Input/Output Stress Calculator (collapsible) */}
                    {(() => {
                      const modes = getModesForMetric(metric.metricType);
                      if (modes.length === 0) return null;
                      const isIoOpen = Boolean(expandedIoCalc[metric.id]);
                      const activeModeId =
                        ioModes[metric.id] && modes.some((m) => m.id === ioModes[metric.id])
                          ? ioModes[metric.id]
                          : modes[0].id;
                      const activeMode = modes.find((m) => m.id === activeModeId) ?? modes[0];
                      const currentInputs = ioInputs[metric.id] ?? {};
                      const targetUnit = metric.actualUnit || metric.unit;
                      const calcResult = calculateActualStressFromIO(
                        activeMode.id,
                        currentInputs,
                        targetUnit
                      );

                      return (
                        <div style={{ marginBottom: '14px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => toggleIoCalc(metric.id)}
                          >
                            <Calculator size={14} />
                            {isIoOpen
                              ? 'Hide Input/Output Calculator'
                              : 'Calculate from Input / Output'}
                          </button>

                          {isIoOpen && (
                            <div
                              style={{
                                marginTop: '10px',
                                padding: '14px',
                                background: 'var(--bg-page)',
                                border: '1px solid var(--border)',
                                borderRadius: 'var(--radius-sm)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                              }}
                            >
                              <div className="field">
                                <label htmlFor={`io-mode-${metric.id}`}>Formula</label>
                                <select
                                  id={`io-mode-${metric.id}`}
                                  className="select"
                                  value={activeMode.id}
                                  onChange={(e) =>
                                    setIoModes((prev) => ({
                                      ...prev,
                                      [metric.id]: e.target.value as CalculatorMode,
                                    }))
                                  }
                                >
                                  {modes.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="form-grid">
                                {activeMode.fields.map((f) => (
                                  <div key={f.key} className="field">
                                    <label htmlFor={`io-${metric.id}-${f.key}`}>{f.label}</label>
                                    <input
                                      id={`io-${metric.id}-${f.key}`}
                                      type="number"
                                      step="any"
                                      className="input"
                                      placeholder={f.placeholder}
                                      value={currentInputs[f.key] ?? ''}
                                      onChange={(e) => {
                                        const val = parseOptionalNumber(e.target.value);
                                        setIoInputs((prev) => ({
                                          ...prev,
                                          [metric.id]: {
                                            ...(prev[metric.id] ?? {}),
                                            [f.key]: val,
                                          },
                                        }));
                                      }}
                                    />
                                  </div>
                                ))}
                              </div>

                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: '10px',
                                }}
                              >
                                <div style={{ fontSize: '0.86rem' }}>
                                  {calcResult.valid && calcResult.convertedValue !== undefined ? (
                                    <span>
                                      <strong>Calculated:</strong>{' '}
                                      {formatNumber(calcResult.convertedValue, 6)} {targetUnit}{' '}
                                      <span style={{ color: 'var(--text-muted)' }}>
                                        ({calcResult.formulaText})
                                      </span>
                                    </span>
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)' }}>
                                      {calcResult.error}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={
                                    !calcResult.valid || calcResult.convertedValue === undefined
                                  }
                                  onClick={() => {
                                    if (calcResult.convertedValue === undefined) return;
                                    const rounded =
                                      Math.round(calcResult.convertedValue * 1e6) / 1e6;
                                    handleMetricChange(metric.id, (m) => ({
                                      ...m,
                                      actualStress: rounded,
                                    }));
                                  }}
                                >
                                  Apply to Actual Stress
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Summary Metrics Grid */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '10px',
                        padding: '12px',
                        background: 'var(--bg-muted)',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Actual Operating Stress
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {metric.actualStress !== undefined
                            ? `${formatNumber(metric.actualStress, 4)} ${metric.actualUnit || metric.unit}`
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Max. Stress Rating
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {metric.maxRating !== undefined
                            ? `${formatNumber(metric.maxRating, 4)} ${metric.unit}`
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Stress Ratio
                        </div>
                        <div style={{ fontWeight: 700 }}>
                          {ev.stressRatioPercent !== null
                            ? `${formatNumber(ev.stressRatioPercent, 2)}%`
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Temp-Adjusted Allowable Stress
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {ev.allowableStress !== null
                            ? `${formatNumber(ev.allowableStress, 4)} ${metric.unit}`
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Remaining Margin
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {ev.remainingMargin !== null
                            ? `${formatNumber(ev.remainingMargin, 4)} ${metric.unit}`
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {ev.assumptions.length > 0 && (
                      <div
                        style={{
                          marginTop: '10px',
                          fontSize: '0.8rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <strong>Assumptions:</strong> {ev.assumptions.join(' ')}
                      </div>
                    )}

                    {/* Show / Hide Calculation Button */}
                    <div style={{ marginTop: '12px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleCalc(metric.id)}
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp size={14} /> Hide calculation
                          </>
                        ) : (
                          <>
                            <ChevronDown size={14} /> Show calculation
                          </>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="calc-box">
                          {ev.formulaLines.length > 0 ? (
                            ev.formulaLines.map((line, i) => <div key={i}>{line}</div>)
                          ) : (
                            <div>
                              Enter all required inputs ({ev.missingFields.join(', ') || 'valid values'})
                              to view step-by-step calculations.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <DeratingChart
                metrics={selectedComp.metrics}
                selectedMetricId={activeChartMetricId}
                onSelectMetric={setChartMetricId}
                thresholds={project.thresholds}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
