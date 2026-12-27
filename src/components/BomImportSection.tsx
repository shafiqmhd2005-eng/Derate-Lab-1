import React, { useMemo, useRef, useState } from 'react';
import { Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  autoDetectBomMapping,
  BomColumnMapping,
  buildComponentsFromBom,
  downloadSampleBomTemplate,
  ParsedBomSheet,
  parseBomCsv,
  parseBomWorkbook,
} from '../imports/bomImport';
import {
  ANALYSIS_CATEGORIES,
  AnalysisCategory,
  ComponentItem,
} from '../types/derating';

interface BomImportSectionProps {
  existingRefs: string[];
  onImportComponents: (components: ComponentItem[]) => void;
  onClose?: () => void;
}

export const BomImportSection: React.FC<BomImportSectionProps> = ({
  existingRefs,
  onImportComponents,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<ParsedBomSheet[]>([]);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);
  const [mapping, setMapping] = useState<BomColumnMapping>({
    circuitRefCol: 0,
    genericPartCol: -1,
    partStyleCol: -1,
    guidelinesCol: -1,
  });
  const [splitMultipleRefs, setSplitMultipleRefs] = useState(true);
  const [defaultCategory, setDefaultCategory] = useState<AnalysisCategory>('Electrical');
  const [parseError, setParseError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');

  const activeSheet = sheets[selectedSheetIdx] ?? null;

  const handleFile = async (file: File) => {
    setParseError('');
    setImportSuccess('');
    setFileName(file.name);

    try {
      let parsed: ParsedBomSheet[] = [];
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        parsed = parseBomCsv(text);
      } else {
        const buffer = await file.arrayBuffer();
        parsed = await parseBomWorkbook(buffer);
      }

      if (parsed.length === 0) {
        setSheets([]);
        setParseError('No readable rows were found in the uploaded BOM file.');
        return;
      }

      setSheets(parsed);
      setSelectedSheetIdx(0);
      setMapping(autoDetectBomMapping(parsed[0].headers));
    } catch (err) {
      console.error(err);
      setSheets([]);
      setParseError(
        'Could not read this file. Please upload a valid Excel (.xlsx) or CSV BOM file.'
      );
    }
  };

  const preview = useMemo(() => {
    if (!activeSheet) {
      return { components: [], skippedDuplicates: [] };
    }
    return buildComponentsFromBom(activeSheet, mapping, {
      splitMultipleRefs,
      defaultCategory,
      existingRefs,
    });
  }, [activeSheet, mapping, splitMultipleRefs, defaultCategory, existingRefs]);

  const handleGenerate = () => {
    if (preview.components.length === 0) return;
    onImportComponents(preview.components);
    setImportSuccess(
      `Imported ${preview.components.length} component(s) from ${fileName}.${
        preview.skippedDuplicates.length > 0
          ? ` Skipped ${preview.skippedDuplicates.length} duplicate reference(s).`
          : ''
      }`
    );
    setSheets([]);
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onClose) {
      onClose();
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Upload BOM (Excel) to Generate Project</h2>
          <p className="card-subtitle">
            Import an Excel (<code>.xlsx</code>) or <code>.csv</code> Bill of Materials to
            automatically populate your component register.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void downloadSampleBomTemplate()}
          >
            <Download size={14} />
            Sample BOM (.xlsx)
          </button>
          {onClose && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              <X size={14} /> Close
            </button>
          )}
        </div>
      </div>

      {parseError && (
        <div className="alert alert-error" style={{ marginBottom: '14px' }}>
          {parseError}
        </div>
      )}

      {importSuccess && (
        <div className="alert alert-info" style={{ marginBottom: '14px' }}>
          {importSuccess}
        </div>
      )}

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) void handleFile(f);
        }}
        style={{
          border: '2px dashed var(--border-strong)',
          borderRadius: 'var(--radius-md)',
          padding: '22px 16px',
          textAlign: 'center',
          background: 'var(--bg-page)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <FileSpreadsheet size={28} color="#0d9488" />
        <div style={{ fontSize: '0.92rem', fontWeight: 500 }}>
          {fileName ? `Selected: ${fileName}` : 'Drag & drop your BOM Excel file here, or browse'}
        </div>
        <input
          ref={fileInputRef}
          id="bom-file-input"
          type="file"
          accept=".xlsx,.csv"
          aria-label="Upload BOM Excel file"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
          }}
        />
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          Choose BOM File (.xlsx / .csv)
        </button>
      </div>

      {activeSheet && (
        <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-grid">
            {sheets.length > 1 && (
              <div className="field">
                <label htmlFor="bom-sheet-select">Worksheet</label>
                <select
                  id="bom-sheet-select"
                  className="select"
                  value={selectedSheetIdx}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setSelectedSheetIdx(idx);
                    setMapping(autoDetectBomMapping(sheets[idx].headers));
                  }}
                >
                  {sheets.map((s, i) => (
                    <option key={s.sheetName} value={i}>
                      {s.sheetName} ({s.rows.length} rows)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label htmlFor="bom-col-ref">Circuit Reference Column</label>
              <select
                id="bom-col-ref"
                className="select"
                value={mapping.circuitRefCol}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, circuitRefCol: Number(e.target.value) }))
                }
              >
                <option value={-1}>— Select column —</option>
                {activeSheet.headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="bom-col-generic">Generic Part Name Column</label>
              <select
                id="bom-col-generic"
                className="select"
                value={mapping.genericPartCol}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, genericPartCol: Number(e.target.value) }))
                }
              >
                <option value={-1}>Auto-infer from Circuit Ref (R, C, Q, U...)</option>
                {activeSheet.headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="bom-col-style">Part Style / Value / MPN Column</label>
              <select
                id="bom-col-style"
                className="select"
                value={mapping.partStyleCol}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, partStyleCol: Number(e.target.value) }))
                }
              >
                <option value={-1}>— None —</option>
                {activeSheet.headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="bom-default-category">Default Analysis Category</label>
              <select
                id="bom-default-category"
                className="select"
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value as AnalysisCategory)}
              >
                {ANALYSIS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={splitMultipleRefs}
              onChange={(e) => setSplitMultipleRefs(e.target.checked)}
            />
            Split comma-separated references into individual components (e.g., <code>R101, R102</code>)
          </label>

          {preview.skippedDuplicates.length > 0 && (
            <div className="alert alert-info">
              {preview.skippedDuplicates.length} duplicate reference(s) will be skipped:{' '}
              {preview.skippedDuplicates.slice(0, 8).join(', ')}
              {preview.skippedDuplicates.length > 8 ? '…' : ''}
            </div>
          )}

          {preview.components.length > 0 && (
            <div className="table-wrap" style={{ maxHeight: '240px', overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>CIRCUIT REF.</th>
                    <th>GENERIC PART NAME</th>
                    <th>PART STYLE</th>
                    <th>CATEGORY</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.components.slice(0, 50).map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.circuitRef}</td>
                      <td>{c.genericPartName}</td>
                      <td>{c.partStyle || '—'}</td>
                      <td>{c.analysisCategory}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Ready to generate <strong>{preview.components.length}</strong> component(s)
              {preview.components.length > 50 ? ' (showing first 50 in preview)' : ''}.
            </span>
            <button
              type="button"
              className="btn btn-primary"
              disabled={preview.components.length === 0}
              onClick={handleGenerate}
            >
              <Check size={15} />
              Generate {preview.components.length} Component(s)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
