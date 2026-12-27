import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  createId,
  generateCircuitReferences,
  validateCircuitReferences,
} from '../engine/calculations';
import {
  ANALYSIS_CATEGORIES,
  AnalysisCategory,
  COMPONENT_TYPES,
  ComponentItem,
} from '../types/derating';

interface AddComponentsModalProps {
  existingRefs: string[];
  onClose: () => void;
  onAddComponents: (newComponents: ComponentItem[]) => void;
}

export const AddComponentsModal: React.FC<AddComponentsModalProps> = ({
  existingRefs,
  onClose,
  onAddComponents,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  const [selectedType, setSelectedType] = useState<string>('Resistor');
  const [customGenericName, setCustomGenericName] = useState('');
  const [quantityInput, setQuantityInput] = useState('1');
  const [startRef, setStartRef] = useState('R101');
  const [generatedRefs, setGeneratedRefs] = useState<string[]>(['R101']);

  const [analysisCategory, setAnalysisCategory] = useState<AnalysisCategory>('Electrical');
  const [commonPartStyle, setCommonPartStyle] = useState('');
  const [individualStyles, setIndividualStyles] = useState<string[]>(['']);

  const effectiveGenericName =
    selectedType === 'Custom component' ? customGenericName.trim() : selectedType;

  const quantityNum = Number(quantityInput);
  const quantityValid =
    Number.isInteger(quantityNum) && quantityNum >= 1 && quantityNum <= 200;

  const regenerateRefs = (nextStart: string, nextQtyStr: string) => {
    const qty = Number(nextQtyStr);
    if (!Number.isInteger(qty) || qty < 1 || qty > 200 || !nextStart.trim()) {
      setGeneratedRefs([]);
      return;
    }
    const refs = generateCircuitReferences(nextStart, qty);
    setGeneratedRefs(refs);
    setIndividualStyles((prev) => refs.map((_, idx) => prev[idx] ?? ''));
  };

  const refErrors = useMemo(
    () => validateCircuitReferences(generatedRefs, existingRefs),
    [generatedRefs, existingRefs]
  );

  const step1Valid =
    effectiveGenericName.length > 0 &&
    quantityValid &&
    startRef.trim().length > 0 &&
    generatedRefs.length === quantityNum &&
    Object.keys(refErrors).length === 0;

  const handleApplyToAll = () => {
    setIndividualStyles(generatedRefs.map(() => commonPartStyle));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!step1Valid) return;

    const newComponents: ComponentItem[] = generatedRefs.map((ref, idx) => ({
      id: createId('comp'),
      circuitRef: ref.trim(),
      genericPartName: effectiveGenericName,
      partStyle: (individualStyles[idx] ?? '').trim(),
      analysisCategory,
      metrics: [],
    }));

    onAddComponents(newComponents);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add Components"
    >
      <div className="modal-panel">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Add Components — Step {step} of 2
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {step === 1
                ? 'Quantity and Circuit References'
                : 'Component Details and Part Style'}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {step === 1 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="comp-generic-type">Generic Part Name</label>
                <select
                  id="comp-generic-type"
                  className="select"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                >
                  {COMPONENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {selectedType === 'Custom component' && (
                <div className="field">
                  <label htmlFor="comp-custom-name">Custom Component Name</label>
                  <input
                    id="comp-custom-name"
                    className={`input ${!customGenericName.trim() ? 'input-error' : ''}`}
                    value={customGenericName}
                    onChange={(e) => setCustomGenericName(e.target.value)}
                    placeholder="e.g., Optocoupler"
                  />
                  {!customGenericName.trim() && (
                    <span className="error-text">Component name is required.</span>
                  )}
                </div>
              )}

              <div className="field">
                <label htmlFor="comp-quantity">Number of Identical Components</label>
                <input
                  id="comp-quantity"
                  type="number"
                  min={1}
                  max={200}
                  step={1}
                  className={`input ${!quantityValid ? 'input-error' : ''}`}
                  value={quantityInput}
                  onChange={(e) => {
                    setQuantityInput(e.target.value);
                    regenerateRefs(startRef, e.target.value);
                  }}
                />
                {!quantityValid && (
                  <span className="error-text">Enter a whole number between 1 and 200.</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="comp-start-ref">Starting Circuit Reference</label>
                <input
                  id="comp-start-ref"
                  className={`input ${!startRef.trim() ? 'input-error' : ''}`}
                  value={startRef}
                  onChange={(e) => {
                    setStartRef(e.target.value);
                    regenerateRefs(e.target.value, quantityInput);
                  }}
                  placeholder="e.g., R101"
                />
                {!startRef.trim() && (
                  <span className="error-text">Starting circuit reference is required.</span>
                )}
              </div>
            </div>

            {generatedRefs.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    marginBottom: '8px',
                  }}
                >
                  Generated Circuit References (editable)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                    gap: '8px',
                  }}
                >
                  {generatedRefs.map((ref, idx) => (
                    <div key={idx}>
                      <input
                        aria-label={`Circuit reference ${idx + 1}`}
                        className={`input ${refErrors[idx] ? 'input-error' : ''}`}
                        value={ref}
                        onChange={(e) => {
                          const next = [...generatedRefs];
                          next[idx] = e.target.value;
                          setGeneratedRefs(next);
                        }}
                      />
                      {refErrors[idx] && (
                        <span className="error-text">{refErrors[idx]}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!step1Valid}
                onClick={() => setStep(2)}
              >
                Next: Component Details <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="comp-category">Analysis Category</label>
                <select
                  id="comp-category"
                  className="select"
                  value={analysisCategory}
                  onChange={(e) => setAnalysisCategory(e.target.value as AnalysisCategory)}
                >
                  {ANALYSIS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="common-part-style">Common Part Style</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    id="common-part-style"
                    className="input"
                    value={commonPartStyle}
                    onChange={(e) => setCommonPartStyle(e.target.value)}
                    placeholder="e.g., RES 5.26K OHM 1% 1/8W 0805"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={handleApplyToAll}
                  >
                    Apply to All
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '8px',
                }}
              >
                Individual Part Styles ({generatedRefs.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {generatedRefs.map((ref, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '110px 1fr',
                      gap: '10px',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ref}</span>
                    <input
                      aria-label={`Part style for ${ref}`}
                      className="input"
                      value={individualStyles[idx] ?? ''}
                      onChange={(e) => {
                        const next = [...individualStyles];
                        next[idx] = e.target.value;
                        setIndividualStyles(next);
                      }}
                      placeholder="Part style (e.g., RES 5.26K OHM 1% 1/8W 0805)"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setStep(1)}
              >
                <ArrowLeft size={15} /> Back
              </button>
              <button type="submit" className="btn btn-primary">
                <Check size={15} /> Add {generatedRefs.length} Component(s)
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
