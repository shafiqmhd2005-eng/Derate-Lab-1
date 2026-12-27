import React, { useState } from 'react';
import { FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { evaluateMetric, formatNumber } from '../engine/calculations';
import { ComponentItem, Project, StressMetric } from '../types/derating';
import { AddComponentsModal } from './AddComponentsModal';
import { BomImportSection } from './BomImportSection';
import { StatusBadge } from './StatusBadge';

interface ComponentsSectionProps {
  project: Project;
  onAddComponents: (items: ComponentItem[]) => void;
  onUpdateComponent: (comp: ComponentItem) => void;
  onDeleteComponent: (compId: string) => void;
}

export const ComponentsSection: React.FC<ComponentsSectionProps> = ({
  project,
  onAddComponents,
  onUpdateComponent,
  onDeleteComponent,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBomModal, setShowBomModal] = useState(false);
  const [refError, setRefError] = useState<string>('');

  const handleComponentFieldChange = (
    comp: ComponentItem,
    field: 'circuitRef' | 'genericPartName' | 'partStyle',
    value: string
  ) => {
    if (field === 'circuitRef') {
      const trimmed = value.trim().toUpperCase();
      const duplicate = project.components.some(
        (c) => c.id !== comp.id && c.circuitRef.trim().toUpperCase() === trimmed
      );
      if (!trimmed) {
        setRefError('Circuit reference cannot be empty.');
        return;
      }
      if (duplicate) {
        setRefError(`Duplicate circuit reference "${value.trim()}".`);
        return;
      }
      setRefError('');
    }
    onUpdateComponent({ ...comp, [field]: value });
  };

  const handleMetricFieldChange = (
    comp: ComponentItem,
    metricId: string,
    updater: (m: StressMetric) => StressMetric
  ) => {
    onUpdateComponent({
      ...comp,
      metrics: comp.metrics.map((m) => (m.id === metricId ? updater(m) : m)),
    });
  };

  const parseOptionalNumber = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card">
        <div className="card-header" style={{ marginBottom: '8px' }}>
          <div>
            <h2 className="card-title">Component Register</h2>
            <p className="card-subtitle">
              Add components in bulk or individually. Edit fields directly in the register;
              multiple metrics per component appear on separate rows.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowBomModal(true)}
            >
              <FileSpreadsheet size={16} />
              Import BOM (Excel)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={16} />
              Add Components
            </button>
          </div>
        </div>

        {refError && (
          <div className="alert alert-error" style={{ marginBottom: '12px' }}>
            {refError}
          </div>
        )}

        {project.components.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 16px',
              color: 'var(--text-muted)',
              border: '1px dashed var(--border-strong)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            No components added yet. Click <strong>Add Components</strong> to begin.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>CIRCUIT REF.</th>
                  <th>GENERIC PART NAME</th>
                  <th>PART STYLE</th>
                  <th>ELECTRICAL DERATING PARAMETER</th>
                  <th>ACTUAL OPERATING STRESS</th>
                  <th>MAX. STRESS RATING</th>
                  <th>STRESS RATIO</th>
                  <th>DERATING GUIDELINES</th>
                  <th>REMARKS</th>
                  <th style={{ width: '56px', textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {project.components.map((comp) => {
                  if (comp.metrics.length === 0) {
                    return (
                      <tr key={comp.id}>
                        <td>
                          <input
                            aria-label={`Circuit ref for ${comp.circuitRef}`}
                            className="cell-input"
                            style={{ fontWeight: 600 }}
                            defaultValue={comp.circuitRef}
                            onBlur={(e) =>
                              handleComponentFieldChange(comp, 'circuitRef', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Generic part name for ${comp.circuitRef}`}
                            className="cell-input"
                            value={comp.genericPartName}
                            onChange={(e) =>
                              handleComponentFieldChange(comp, 'genericPartName', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Part style for ${comp.circuitRef}`}
                            className="cell-input"
                            value={comp.partStyle}
                            onChange={(e) =>
                              handleComponentFieldChange(comp, 'partStyle', e.target.value)
                            }
                          />
                        </td>
                        <td colSpan={3} style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          No stress metrics configured (go to Parameters)
                        </td>
                        <td>
                          <StatusBadge status="INCOMPLETE" />
                        </td>
                        <td>—</td>
                        <td>—</td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: '#dc2626' }}
                            title={`Delete ${comp.circuitRef}`}
                            onClick={() => onDeleteComponent(comp.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return comp.metrics.map((metric, mIdx) => {
                    const ev = evaluateMetric(metric, project.thresholds);
                    return (
                      <tr key={metric.id}>
                        <td>
                          {mIdx === 0 ? (
                            <input
                              aria-label={`Circuit ref for ${comp.circuitRef}`}
                              className="cell-input"
                              style={{ fontWeight: 600 }}
                              defaultValue={comp.circuitRef}
                              onBlur={(e) =>
                                handleComponentFieldChange(comp, 'circuitRef', e.target.value)
                              }
                            />
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {comp.circuitRef}
                            </span>
                          )}
                        </td>
                        <td>
                          {mIdx === 0 ? (
                            <input
                              aria-label={`Generic part name for ${comp.circuitRef}`}
                              className="cell-input"
                              value={comp.genericPartName}
                              onChange={(e) =>
                                handleComponentFieldChange(
                                  comp,
                                  'genericPartName',
                                  e.target.value
                                )
                              }
                            />
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {comp.genericPartName}
                            </span>
                          )}
                        </td>
                        <td>
                          {mIdx === 0 ? (
                            <input
                              aria-label={`Part style for ${comp.circuitRef}`}
                              className="cell-input"
                              value={comp.partStyle}
                              onChange={(e) =>
                                handleComponentFieldChange(comp, 'partStyle', e.target.value)
                              }
                            />
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {comp.partStyle}
                            </span>
                          )}
                        </td>
                        <td>
                          <input
                            aria-label={`Parameter for ${comp.circuitRef}`}
                            className="cell-input"
                            value={metric.parameterName}
                            onChange={(e) =>
                              handleMetricFieldChange(comp, metric.id, (m) => ({
                                ...m,
                                parameterName: e.target.value,
                              }))
                            }
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="number"
                              step="any"
                              aria-label={`Actual operating stress for ${comp.circuitRef} ${metric.parameterName}`}
                              className="cell-input"
                              value={metric.actualStress ?? ''}
                              placeholder="—"
                              onChange={(e) =>
                                handleMetricFieldChange(comp, metric.id, (m) => ({
                                  ...m,
                                  actualStress: parseOptionalNumber(e.target.value),
                                }))
                              }
                            />
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {metric.actualUnit || metric.unit}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="number"
                              step="any"
                              aria-label={`Max stress rating for ${comp.circuitRef} ${metric.parameterName}`}
                              className="cell-input"
                              value={metric.maxRating ?? ''}
                              placeholder="—"
                              onChange={(e) =>
                                handleMetricFieldChange(comp, metric.id, (m) => ({
                                  ...m,
                                  maxRating: parseOptionalNumber(e.target.value),
                                }))
                              }
                            />
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {metric.unit}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontWeight: 600 }}>
                              {ev.stressRatioPercent !== null
                                ? `${formatNumber(ev.stressRatioPercent, 2)}%`
                                : '—'}
                            </span>
                            <StatusBadge status={ev.status} />
                          </div>
                        </td>
                        <td>
                          <input
                            aria-label={`Guidelines for ${comp.circuitRef} ${metric.parameterName}`}
                            className="cell-input"
                            value={metric.guidelines}
                            placeholder="Add guidelines"
                            onChange={(e) =>
                              handleMetricFieldChange(comp, metric.id, (m) => ({
                                ...m,
                                guidelines: e.target.value,
                              }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Remarks for ${comp.circuitRef} ${metric.parameterName}`}
                            className="cell-input"
                            value={metric.remarks}
                            placeholder="Add remarks"
                            onChange={(e) =>
                              handleMetricFieldChange(comp, metric.id, (m) => ({
                                ...m,
                                remarks: e.target.value,
                              }))
                            }
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {mIdx === 0 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: '#dc2626' }}
                              title={`Delete ${comp.circuitRef}`}
                              onClick={() => onDeleteComponent(comp.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAddModal && (
        <AddComponentsModal
          existingRefs={project.components.map((c) => c.circuitRef)}
          onClose={() => setShowAddModal(false)}
          onAddComponents={onAddComponents}
        />
      )}

      {showBomModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Import BOM"
        >
          <div className="modal-panel" style={{ maxWidth: '780px', padding: 0 }}>
            <BomImportSection
              existingRefs={project.components.map((c) => c.circuitRef)}
              onImportComponents={onAddComponents}
              onClose={() => setShowBomModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
