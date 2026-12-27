import React from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { evaluateMetric } from '../engine/calculations';
import {
  ComponentItem,
  DeratingThresholds,
  ILLUSTRATIVE_DEFAULT_THRESHOLDS,
  Project,
} from '../types/derating';
import { BomImportSection } from './BomImportSection';

export type WorkspaceTab =
  | 'overview'
  | 'components'
  | 'parameters'
  | 'stress'
  | 'reports';

interface OverviewSectionProps {
  project: Project;
  onUpdateThresholds: (thresholds: DeratingThresholds) => void;
  onImportComponents: (items: ComponentItem[]) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  project,
  onUpdateThresholds,
  onImportComponents,
  onNavigate,
}) => {
  const allMetrics = project.components.flatMap((c) => c.metrics);
  const counts = {
    PASS: 0,
    CAUTION: 0,
    FAIL: 0,
    INCOMPLETE: 0,
    INVALID: 0,
  };

  for (const metric of allMetrics) {
    const ev = evaluateMetric(metric, project.thresholds);
    counts[ev.status] += 1;
  }

  const thresholdInvalid =
    !Number.isFinite(project.thresholds.passMaxPercent) ||
    !Number.isFinite(project.thresholds.cautionMaxPercent) ||
    project.thresholds.passMaxPercent <= 0 ||
    project.thresholds.cautionMaxPercent < project.thresholds.passMaxPercent;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-label">Components</div>
          <div className="stat-value">{project.components.length}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">Total Metric Checks</div>
          <div className="stat-value">{allMetrics.length}</div>
        </div>
        <div className="stat-box" style={{ borderLeft: '4px solid #16a34a' }}>
          <div className="stat-label">PASS</div>
          <div className="stat-value" style={{ color: '#166534' }}>
            {counts.PASS}
          </div>
        </div>
        <div className="stat-box" style={{ borderLeft: '4px solid #d97706' }}>
          <div className="stat-label">CAUTION</div>
          <div className="stat-value" style={{ color: '#92400e' }}>
            {counts.CAUTION}
          </div>
        </div>
        <div className="stat-box" style={{ borderLeft: '4px solid #dc2626' }}>
          <div className="stat-label">FAIL</div>
          <div className="stat-value" style={{ color: '#991b1b' }}>
            {counts.FAIL}
          </div>
        </div>
        <div className="stat-box" style={{ borderLeft: '4px solid #64748b' }}>
          <div className="stat-label">INCOMPLETE / INVALID</div>
          <div className="stat-value" style={{ color: '#475569' }}>
            {counts.INCOMPLETE + counts.INVALID}
          </div>
        </div>
      </div>

      <BomImportSection
        existingRefs={project.components.map((c) => c.circuitRef)}
        onImportComponents={onImportComponents}
      />

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Status Thresholds</h2>
            <p className="card-subtitle">
              Defaults (PASS &lt; 80%, CAUTION 80%–100%, FAIL &gt; 100%) are{' '}
              <strong>illustrative only</strong>. Configure thresholds according to your
              project-specific derating standard.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onUpdateThresholds({ ...ILLUSTRATIVE_DEFAULT_THRESHOLDS })}
          >
            <RotateCcw size={14} />
            Reset Illustrative Defaults
          </button>
        </div>

        <div className="form-grid" style={{ maxWidth: '520px' }}>
          <div className="field">
            <label htmlFor="pass-threshold">PASS Upper Limit (%)</label>
            <input
              id="pass-threshold"
              type="number"
              step="any"
              className={`input ${thresholdInvalid ? 'input-error' : ''}`}
              value={project.thresholds.passMaxPercent}
              onChange={(e) =>
                onUpdateThresholds({
                  ...project.thresholds,
                  passMaxPercent: parseFloat(e.target.value),
                })
              }
            />
            <span className="help-text">
              Utilization below {project.thresholds.passMaxPercent}% is PASS
            </span>
          </div>
          <div className="field">
            <label htmlFor="caution-threshold">CAUTION Upper Limit (%)</label>
            <input
              id="caution-threshold"
              type="number"
              step="any"
              className={`input ${thresholdInvalid ? 'input-error' : ''}`}
              value={project.thresholds.cautionMaxPercent}
              onChange={(e) =>
                onUpdateThresholds({
                  ...project.thresholds,
                  cautionMaxPercent: parseFloat(e.target.value),
                })
              }
            />
            <span className="help-text">
              Utilization above {project.thresholds.cautionMaxPercent}% is FAIL
            </span>
          </div>
        </div>
        {thresholdInvalid && (
          <p className="error-text" style={{ marginTop: '10px' }}>
            PASS upper limit must be greater than 0 and less than or equal to CAUTION upper limit.
          </p>
        )}
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '12px' }}>
          Workflow Quick Start
        </h2>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('components')}
          >
            1. Add &amp; Manage Components <ArrowRight size={15} />
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('parameters')}
          >
            2. Configure Parameters <ArrowRight size={15} />
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('stress')}
          >
            3. Enter Operating Stress <ArrowRight size={15} />
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('reports')}
          >
            4. Export Excel &amp; Word Reports <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
