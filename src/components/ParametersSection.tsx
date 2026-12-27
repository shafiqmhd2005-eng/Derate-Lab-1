import React, { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import {
  applyMetricsToMatchingComponents,
  createId,
  evaluateMetric,
  getOverallComponentStatus,
} from '../engine/calculations';
import {
  ApplyToSameOptions,
  ComponentItem,
  METRIC_DEFAULTS,
  MetricType,
  Project,
  StressMetric,
  UNIT_OPTIONS_BY_METRIC,
} from '../types/derating';
import { StatusBadge } from './StatusBadge';

interface ParametersSectionProps {
  project: Project;
  selectedComponentId: string | null;
  onSelectComponent: (id: string) => void;
  onUpdateComponent: (comp: ComponentItem) => void;
  onReplaceComponents: (components: ComponentItem[]) => void;
}

const METRIC_TYPES: MetricType[] = ['Voltage', 'Power', 'Current', 'Temperature', 'Custom'];

export const ParametersSection: React.FC<ParametersSectionProps> = ({
  project,
  selectedComponentId,
  onSelectComponent,
  onUpdateComponent,
  onReplaceComponents,
}) => {
  const selectedComp =
    project.components.find((c) => c.id === selectedComponentId) ??
    project.components[0] ??
    null;

  const [newMetricType, setNewMetricType] = useState<MetricType>('Power');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyOptions, setApplyOptions] = useState<ApplyToSameOptions>({
    copyDefinitions: true,
    copyMaxRatings: true,
    copyTempDerating: true,
  });
  const [applyNotice, setApplyNotice] = useState<string>('');

  const parseOptionalNumber = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleAddMetric = () => {
    if (!selectedComp) return;
    const defaults =
      newMetricType === 'Custom'
        ? { parameterName: 'Custom Stress', unit: '' }
        : METRIC_DEFAULTS[newMetricType];

    // Prevent exact duplicate metricType + parameterName
    const exists = selectedComp.metrics.some(
      (m) =>
        m.metricType === newMetricType &&
        m.parameterName.trim().toLowerCase() === defaults.parameterName.toLowerCase()
    );

    const suffix = exists ? ` (${selectedComp.metrics.length + 1})` : '';

    const metric: StressMetric = {
      id: createId('metric'),
      metricType: newMetricType,
      parameterName: `${defaults.parameterName}${suffix}`,
      unit: defaults.unit,
      maxRating: undefined,
      actualStress: undefined,
      guidelines: '',
      remarks: '',
      tempDerating: {
        enabled: false,
      },
    };

    onUpdateComponent({
      ...selectedComp,
      metrics: [...selectedComp.metrics, metric],
    });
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

  const handleDeleteMetric = (metricId: string) => {
    if (!selectedComp) return;
    onUpdateComponent({
      ...selectedComp,
      metrics: selectedComp.metrics.filter((m) => m.id !== metricId),
    });
  };

  const matchingCount = selectedComp
    ? project.components.filter(
        (c) =>
          c.id !== selectedComp.id &&
          c.genericPartName.trim().toLowerCase() ===
            selectedComp.genericPartName.trim().toLowerCase()
      ).length
    : 0;

  const handleApplyToSame = () => {
    if (!selectedComp) return;
    const { updatedComponents, affectedCount } = applyMetricsToMatchingComponents(
      selectedComp,
      project.components,
      applyOptions
    );
    onReplaceComponents(updatedComponents);
    setShowApplyModal(false);
    setApplyNotice(
      `Applied configuration from ${selectedComp.circuitRef} to ${affectedCount} matching ${selectedComp.genericPartName} component(s). Individual operating stress values were preserved.`
    );
  };

  if (project.components.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
        Add components in the <strong>Components</strong> section first to configure their
        derating parameters.
      </div>
    );
  }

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
                onClick={() => {
                  onSelectComponent(comp.id);
                  setApplyNotice('');
                }}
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
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  {selectedComp.circuitRef} — {selectedComp.genericPartName}
                </h2>
                <p className="card-subtitle">
                  {selectedComp.partStyle || 'No part style specified'} •{' '}
                  {selectedComp.analysisCategory}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={matchingCount === 0 || selectedComp.metrics.length === 0}
                  onClick={() => setShowApplyModal(true)}
                >
                  <Copy size={14} />
                  Apply to Same Components ({matchingCount})
                </button>
              </div>
            </div>

            {applyNotice && (
              <div className="alert alert-info" style={{ marginBottom: '14px' }}>
                {applyNotice}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                padding: '12px',
                background: 'var(--bg-muted)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <div className="field" style={{ minWidth: '200px', flex: '1 1 200px' }}>
                <label htmlFor="add-metric-type">Add Stress Metric</label>
                <select
                  id="add-metric-type"
                  className="select"
                  value={newMetricType}
                  onChange={(e) => setNewMetricType(e.target.value as MetricType)}
                >
                  {METRIC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'Custom'
                        ? 'Custom metric and unit'
                        : `${t} (${METRIC_DEFAULTS[t].unit})`}
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleAddMetric}>
                <Plus size={15} />
                Add Metric
              </button>
            </div>
          </div>

          {selectedComp.metrics.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
              No stress metrics configured for {selectedComp.circuitRef}. Select a metric type
              above and click <strong>Add Metric</strong>.
            </div>
          ) : (
            selectedComp.metrics.map((metric) => {
              const ev = evaluateMetric(metric, project.thresholds);
              return (
                <div key={metric.id} className="card">
                  <div className="card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <h3 style={{ margin: 0, fontSize: '1rem' }}>
                        {metric.parameterName || 'Unnamed Metric'}
                      </h3>
                      <StatusBadge status={ev.status} />
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: '#dc2626' }}
                      onClick={() => handleDeleteMetric(metric.id)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>

                  {ev.errors.length > 0 && (
                    <div className="alert alert-error" style={{ marginBottom: '12px' }}>
                      {ev.errors.map((err, i) => (
                        <div key={i}>{err}</div>
                      ))}
                    </div>
                  )}

                  <div className="form-grid">
                    <div className="field">
                      <label>Electrical Derating Parameter</label>
                      <input
                        className="input"
                        value={metric.parameterName}
                        onChange={(e) =>
                          handleMetricChange(metric.id, (m) => ({
                            ...m,
                            parameterName: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Maximum Stress Rating</label>
                      <input
                        type="number"
                        step="any"
                        className="input"
                        value={metric.maxRating ?? ''}
                        placeholder="Datasheet max rating"
                        onChange={(e) =>
                          handleMetricChange(metric.id, (m) => ({
                            ...m,
                            maxRating: parseOptionalNumber(e.target.value),
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Unit</label>
                      {metric.metricType === 'Voltage' ||
                      metric.metricType === 'Power' ||
                      metric.metricType === 'Current' ? (
                        <select
                          aria-label={`Unit for ${metric.parameterName}`}
                          className="select"
                          value={metric.unit}
                          onChange={(e) =>
                            handleMetricChange(metric.id, (m) => ({
                              ...m,
                              unit: e.target.value,
                            }))
                          }
                        >
                          {UNIT_OPTIONS_BY_METRIC[metric.metricType].map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className={`input ${!metric.unit.trim() ? 'input-error' : ''}`}
                          value={metric.unit}
                          placeholder="e.g., °C, Hz, RPM"
                          onChange={(e) =>
                            handleMetricChange(metric.id, (m) => ({
                              ...m,
                              unit: e.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label>Derating Guidelines</label>
                      <input
                        className="input"
                        value={metric.guidelines}
                        placeholder="Project-specific derating rule or datasheet note"
                        onChange={(e) =>
                          handleMetricChange(metric.id, (m) => ({
                            ...m,
                            guidelines: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  {/* Temperature-dependent & Thermal resistance configuration */}
                  <div
                    style={{
                      marginTop: '16px',
                      paddingTop: '14px',
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    {metric.metricType !== 'Temperature' && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          marginBottom: metric.tempDerating.enabled ? '12px' : '0',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={metric.tempDerating.enabled}
                          onChange={(e) =>
                            handleMetricChange(metric.id, (m) => ({
                              ...m,
                              tempDerating: {
                                ...m.tempDerating,
                                enabled: e.target.checked,
                              },
                            }))
                          }
                        />
                        Enable Linear Temperature Derating
                      </label>
                    )}

                    {(metric.tempDerating.enabled || metric.metricType === 'Temperature') && (
                      <div className="form-grid" style={{ marginTop: '8px' }}>
                        {metric.metricType !== 'Temperature' && (
                          <>
                            <div className="field">
                              <label>Derating Start Temp (°C)</label>
                              <input
                                type="number"
                                step="any"
                                className="input"
                                value={metric.tempDerating.startTempC ?? ''}
                                placeholder="e.g., 70"
                                onChange={(e) =>
                                  handleMetricChange(metric.id, (m) => ({
                                    ...m,
                                    tempDerating: {
                                      ...m.tempDerating,
                                      startTempC: parseOptionalNumber(e.target.value),
                                    },
                                  }))
                                }
                              />
                            </div>
                            <div className="field">
                              <label>Zero Allowable Stress Temp (°C)</label>
                              <input
                                type="number"
                                step="any"
                                className="input"
                                value={metric.tempDerating.zeroStressTempC ?? ''}
                                placeholder="e.g., 155"
                                onChange={(e) =>
                                  handleMetricChange(metric.id, (m) => ({
                                    ...m,
                                    tempDerating: {
                                      ...m.tempDerating,
                                      zeroStressTempC: parseOptionalNumber(e.target.value),
                                    },
                                  }))
                                }
                              />
                            </div>
                          </>
                        )}
                        <div className="field">
                          <label>Operating / Ambient Temp (°C)</label>
                          <input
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
                        <div className="field">
                          <label>Thermal Resistance (°C/W, optional)</label>
                          <input
                            type="number"
                            step="any"
                            className="input"
                            value={metric.tempDerating.thermalResistanceCPerW ?? ''}
                            placeholder="e.g., 2.5"
                            onChange={(e) =>
                              handleMetricChange(metric.id, (m) => ({
                                ...m,
                                tempDerating: {
                                  ...m.tempDerating,
                                  thermalResistanceCPerW: parseOptionalNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Power Loss (W, optional for Tj)</label>
                          <input
                            type="number"
                            step="any"
                            className="input"
                            value={metric.tempDerating.powerLossW ?? ''}
                            placeholder="e.g., 1.2"
                            onChange={(e) =>
                              handleMetricChange(metric.id, (m) => ({
                                ...m,
                                tempDerating: {
                                  ...m.tempDerating,
                                  powerLossW: parseOptionalNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Apply to Same Components Modal */}
      {showApplyModal && selectedComp && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Apply to Same Components"
        >
          <div className="modal-panel" style={{ maxWidth: '480px' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>
              Apply to Same Components
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Apply metrics from <strong>{selectedComp.circuitRef}</strong> to{' '}
              <strong>{matchingCount}</strong> other{' '}
              <strong>{selectedComp.genericPartName}</strong> component(s). Individual
              operating stress values are always preserved, and new checks without operating
              values are marked Incomplete.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={applyOptions.copyDefinitions}
                  onChange={(e) =>
                    setApplyOptions((o) => ({ ...o, copyDefinitions: e.target.checked }))
                  }
                />
                Copy stress metric definitions
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={applyOptions.copyMaxRatings}
                  onChange={(e) =>
                    setApplyOptions((o) => ({ ...o, copyMaxRatings: e.target.checked }))
                  }
                />
                Copy maximum stress ratings
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={applyOptions.copyTempDerating}
                  onChange={(e) =>
                    setApplyOptions((o) => ({ ...o, copyTempDerating: e.target.checked }))
                  }
                />
                Copy temperature derating limits
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowApplyModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleApplyToSame}
              >
                Apply Configuration
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
