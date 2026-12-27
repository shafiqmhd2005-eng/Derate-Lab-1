import React, { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { evaluateMetric, formatNumber } from '../engine/calculations';
import { downloadExcelReport, REGISTER_HEADERS } from '../exports/excelExport';
import { downloadWordReport } from '../exports/wordExport';
import { Project, ReportDetails } from '../types/derating';

interface ReportsSectionProps {
  project: Project;
  onUpdateReportDetails: (details: ReportDetails) => void;
}

export const ReportsSection: React.FC<ReportsSectionProps> = ({
  project,
  onUpdateReportDetails,
}) => {
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exporting, setExporting] = useState(false);

  const rd = project.reportDetails;

  const handleField = (field: keyof ReportDetails, value: string) => {
    onUpdateReportDetails({
      ...rd,
      [field]: value,
    });
  };

  const handleExcelDownload = async () => {
    setExporting(true);
    setExportStatus('');
    try {
      await downloadExcelReport(project);
      setExportStatus(`Downloaded ${project.name}.xlsx`);
    } catch (err) {
      console.error(err);
      setExportStatus('Failed to generate Excel report.');
    } finally {
      setExporting(false);
    }
  };

  const handleWordDownload = async () => {
    setExporting(true);
    setExportStatus('');
    try {
      await downloadWordReport(project);
      setExportStatus(`Downloaded ${project.name}.docx`);
    } catch (err) {
      console.error(err);
      setExportStatus('Failed to generate Word report.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Report Details</h2>
            <p className="card-subtitle">
              These header fields appear at the top of both Excel and Word exports.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={exporting}
              onClick={handleExcelDownload}
            >
              <FileSpreadsheet size={16} />
              Download Excel
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={exporting}
              onClick={handleWordDownload}
            >
              <FileText size={16} />
              Download Word
            </button>
          </div>
        </div>

        {exportStatus && (
          <div className="alert alert-info" style={{ marginBottom: '14px' }}>
            {exportStatus}
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label htmlFor="rd-project">PROJECT:</label>
            <input
              id="rd-project"
              className="input"
              value={rd.project}
              onChange={(e) => handleField('project', e.target.value)}
              placeholder="e.g., Avionics Power Inverter"
            />
          </div>
          <div className="field">
            <label htmlFor="rd-package">PACKAGE:</label>
            <input
              id="rd-package"
              className="input"
              value={rd.package}
              onChange={(e) => handleField('package', e.target.value)}
              placeholder="e.g., PWR-INV-01"
            />
          </div>
          <div className="field">
            <label htmlFor="rd-package-code">PACKAGE CODE:</label>
            <input
              id="rd-package-code"
              className="input"
              value={rd.packageCode}
              onChange={(e) => handleField('packageCode', e.target.value)}
              placeholder="e.g., PI-200"
            />
          </div>
          <div className="field">
            <label htmlFor="rd-subsystem">SUBSYSTEM:</label>
            <input
              id="rd-subsystem"
              className="input"
              value={rd.subsystem}
              onChange={(e) => handleField('subsystem', e.target.value)}
              placeholder="e.g., Power Conditioning"
            />
          </div>
          <div className="field">
            <label htmlFor="rd-functional-unit">FUNCTIONAL UNIT:</label>
            <input
              id="rd-functional-unit"
              className="input"
              value={rd.functionalUnit}
              onChange={(e) => handleField('functionalUnit', e.target.value)}
              placeholder="e.g., DC-AC Stage"
            />
          </div>
          <div className="field">
            <label htmlFor="rd-card-no">CARD NO:</label>
            <input
              id="rd-card-no"
              className="input"
              value={rd.cardNo}
              onChange={(e) => handleField('cardNo', e.target.value)}
              placeholder="e.g., CARD-01"
            />
          </div>
        </div>
      </div>

      {/* Report Preview */}
      <div className="card">
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', letterSpacing: '0.04em' }}>
            DERATING ANALYSIS
          </h3>
        </div>

        <div className="table-wrap" style={{ marginBottom: '16px' }}>
          <table className="data-table">
            <tbody>
              <tr>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)', width: '16%' }}>
                  PROJECT:
                </td>
                <td style={{ width: '34%' }}>{rd.project || '—'}</td>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)', width: '16%' }}>
                  PACKAGE:
                </td>
                <td style={{ width: '34%' }}>{rd.package || '—'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)' }}>
                  PACKAGE CODE:
                </td>
                <td>{rd.packageCode || '—'}</td>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)' }}>
                  SUBSYSTEM:
                </td>
                <td>{rd.subsystem || '—'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)' }}>
                  FUNCTIONAL UNIT:
                </td>
                <td>{rd.functionalUnit || '—'}</td>
                <td style={{ fontWeight: 600, background: 'var(--bg-muted)' }}>
                  CARD NO:
                </td>
                <td>{rd.cardNo || '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {REGISTER_HEADERS.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {project.components.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No components in register.
                  </td>
                </tr>
              ) : (
                project.components.map((comp) => {
                  const metrics = comp.metrics;
                  if (metrics.length === 0) {
                    return (
                      <tr key={comp.id}>
                        <td style={{ fontWeight: 600 }}>{comp.circuitRef}</td>
                        <td>{comp.genericPartName}</td>
                        <td>{comp.partStyle}</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>INCOMPLETE</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    );
                  }

                  const guidelines = Array.from(
                    new Set(metrics.map((m) => m.guidelines.trim()).filter(Boolean))
                  ).join('\n');
                  const remarks = Array.from(
                    new Set(metrics.map((m) => m.remarks.trim()).filter(Boolean))
                  ).join('\n');

                  return metrics.map((metric, mIdx) => {
                    const ev = evaluateMetric(metric, project.thresholds);
                    const ratio =
                      ev.status === 'INVALID'
                        ? 'INVALID'
                        : ev.status === 'INCOMPLETE' || ev.stressRatioPercent === null
                          ? 'INCOMPLETE'
                          : `${formatNumber(ev.stressRatioPercent, 2)}%`;

                    return (
                      <tr key={metric.id}>
                        {mIdx === 0 && (
                          <>
                            <td rowSpan={metrics.length} style={{ fontWeight: 600 }}>
                              {comp.circuitRef}
                            </td>
                            <td rowSpan={metrics.length}>{comp.genericPartName}</td>
                            <td rowSpan={metrics.length}>{comp.partStyle}</td>
                          </>
                        )}
                        <td>{metric.parameterName}</td>
                        <td>
                          {metric.actualStress !== undefined
                            ? `${formatNumber(metric.actualStress, 6)} ${metric.actualUnit || metric.unit}`
                            : '—'}
                        </td>
                        <td>
                          {metric.maxRating !== undefined
                            ? `${formatNumber(metric.maxRating, 6)} ${metric.unit}`
                            : '—'}
                        </td>
                        <td>{ratio}</td>
                        {mIdx === 0 && (
                          <>
                            <td rowSpan={metrics.length} style={{ whiteSpace: 'pre-wrap' }}>
                              {guidelines || '—'}
                            </td>
                            <td rowSpan={metrics.length} style={{ whiteSpace: 'pre-wrap' }}>
                              {remarks || '—'}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
