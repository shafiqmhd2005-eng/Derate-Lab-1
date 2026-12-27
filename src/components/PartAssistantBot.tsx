import React, { useState } from 'react';
import {
  Bot,
  ExternalLink,
  Plus,
  Send,
  Settings,
  X,
} from 'lucide-react';
import {
  buildComponentFromLookup,
  buildDatasheetLinks,
  parsePartNumberLocally,
  PartLookupResult,
  queryFreePublicAiPartLookup,
  queryGeminiPartLookup,
} from '../assistant/partLookup';
import { ComponentItem } from '../types/derating';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text?: string;
  result?: PartLookupResult;
  datasheetOnly?: Array<{ label: string; url: string }>;
}

interface PartAssistantBotProps {
  hasActiveProject: boolean;
  existingRefs: string[];
  onAddComponentToProject: (component: ComponentItem) => void;
}

const API_KEY_STORAGE = 'deratelab_gemini_api_key';

export const PartAssistantBot: React.FC<PartAssistantBotProps> = ({
  hasActiveProject,
  existingRefs,
  onAddComponentToProject,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(() => {
    try {
      return localStorage.getItem(API_KEY_STORAGE) ?? '';
    } catch {
      return '';
    }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addRefMap, setAddRefMap] = useState<Record<string, string>>({});
  const [addedFeedback, setAddedFeedback] = useState<Record<string, string>>({});

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Enter any component part number (e.g., 1N4148, LM7805, IRF540N, or CDR33 0.1uF 50V) to identify its component type, operating range, and maximum ratings.',
    },
  ]);

  const handleSaveApiKey = (val: string) => {
    setApiKey(val);
    try {
      if (val.trim()) {
        localStorage.setItem(API_KEY_STORAGE, val.trim());
      } else {
        localStorage.removeItem(API_KEY_STORAGE);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = input.trim();
    if (!query || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      let result: PartLookupResult | null = null;
      if (apiKey.trim()) {
        try {
          result = await queryGeminiPartLookup(query, apiKey);
        } catch {
          result = parsePartNumberLocally(query);
        }
      } else {
        result = parsePartNumberLocally(query);
        if (!result) {
          try {
            result = await queryFreePublicAiPartLookup(query);
          } catch {
            result = null;
          }
        }
      }

      if (result) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b_${Date.now()}`,
            sender: 'bot',
            result,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `b_${Date.now()}`,
            sender: 'bot',
            text: `No exact local match was found for "${query}". You can add a Gemini API key in Settings (gear icon) for AI lookup of any MPN, or search its datasheet directly:`,
            datasheetOnly: buildDatasheetLinks(query),
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const suggestNextRef = (componentType: string): string => {
    const prefixMap: Record<string, string> = {
      Resistor: 'R',
      Capacitor: 'C',
      Diode: 'D',
      MOSFET: 'Q',
      Transistor: 'Q',
      Inductor: 'L',
      IC: 'U',
      Connector: 'J',
      Transformer: 'T',
    };
    const prefix = prefixMap[componentType] ?? 'X';
    const existingSet = new Set(existingRefs.map((r) => r.trim().toUpperCase()));
    let n = 1;
    while (existingSet.has(`${prefix}${n}`)) {
      n++;
    }
    return `${prefix}${n}`;
  };

  const handleAddToProject = (msgId: string, result: PartLookupResult) => {
    const chosenRef = (
      addRefMap[msgId] ?? suggestNextRef(result.componentType)
    ).trim();
    if (!chosenRef) return;

    const duplicate = existingRefs.some(
      (r) => r.trim().toUpperCase() === chosenRef.toUpperCase()
    );
    if (duplicate) {
      setAddedFeedback((prev) => ({
        ...prev,
        [msgId]: `Reference "${chosenRef}" already exists.`,
      }));
      return;
    }

    const comp = buildComponentFromLookup(result, chosenRef);
    onAddComponentToProject(comp);
    setAddedFeedback((prev) => ({
      ...prev,
      [msgId]: `Added ${chosenRef} (${result.componentType}) to project.`,
    }));
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: '20px',
        bottom: '20px',
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '10px',
      }}
    >
      {isOpen && (
        <div
          role="dialog"
          aria-label="Part Number AI Assistant"
          style={{
            width: '380px',
            maxWidth: 'calc(100vw - 32px)',
            height: '500px',
            maxHeight: '75vh',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-md)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'var(--teal-700)',
              color: '#ffffff',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bot size={18} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem', lineHeight: 1.2 }}>
                  Part Rating Assistant
                </div>
                <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                  {apiKey.trim()
                    ? 'Gemini AI + Local Decoder'
                    : 'Free AI (Pollinations) + Local Decoder'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                aria-label="Assistant Settings"
                onClick={() => setShowSettings((s) => !s)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <Settings size={16} />
              </button>
              <button
                type="button"
                aria-label="Close Assistant"
                onClick={() => setIsOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Optional API Key Settings */}
          {showSettings && (
            <div
              style={{
                padding: '10px 14px',
                background: 'var(--bg-muted)',
                borderBottom: '1px solid var(--border)',
                fontSize: '0.8rem',
              }}
            >
              <label
                htmlFor="bot-gemini-key"
                style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
              >
                Optional Gemini API Key (saved locally)
              </label>
              <input
                id="bot-gemini-key"
                type="password"
                className="input"
                style={{ fontSize: '0.8rem', padding: '6px 8px' }}
                value={apiKey}
                onChange={(e) => handleSaveApiKey(e.target.value)}
                placeholder="Paste Gemini API key for live AI lookup"
              />
            </div>
          )}

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              background: 'var(--bg-page)',
            }}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '92%',
                  background: msg.sender === 'user' ? 'var(--teal-600)' : 'var(--bg-card)',
                  color: msg.sender === 'user' ? '#ffffff' : 'var(--text-primary)',
                  border: msg.sender === 'user' ? 'none' : '1px solid var(--border)',
                  borderRadius: '10px',
                  padding: '9px 12px',
                  fontSize: '0.84rem',
                }}
              >
                {msg.text && <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>}

                {msg.datasheetOnly && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {msg.datasheetOnly.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: 'var(--teal-700)',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                        }}
                      >
                        {link.label} <ExternalLink size={12} />
                      </a>
                    ))}
                  </div>
                )}

                {msg.result && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--teal-700)' }}>
                        {msg.result.componentType} — {msg.result.partNumber}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {msg.result.summary}
                      </div>
                    </div>

                    {msg.result.ratings.length > 0 && (
                      <div
                        style={{
                          background: 'var(--bg-muted)',
                          borderRadius: '6px',
                          padding: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '5px',
                        }}
                      >
                        {msg.result.ratings.map((r, idx) => (
                          <div key={idx} style={{ fontSize: '0.78rem' }}>
                            <strong>{r.parameterName}:</strong>{' '}
                            {r.maxRating !== undefined ? `${r.maxRating} ${r.unit} max` : '—'}
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                              {r.operatingNote}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {msg.result.sourceLabel}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {msg.result.datasheetSearchUrls.map((link) => (
                        <a
                          key={link.label}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            color: 'var(--teal-700)',
                            fontWeight: 600,
                            fontSize: '0.76rem',
                          }}
                        >
                          {link.label} <ExternalLink size={11} />
                        </a>
                      ))}
                    </div>

                    {hasActiveProject && (
                      <div
                        style={{
                          paddingTop: '8px',
                          borderTop: '1px solid var(--border)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input
                            aria-label="Circuit ref to add"
                            className="input"
                            style={{ width: '90px', padding: '4px 7px', fontSize: '0.78rem' }}
                            value={
                              addRefMap[msg.id] ??
                              suggestNextRef(msg.result.componentType)
                            }
                            onChange={(e) =>
                              setAddRefMap((prev) => ({
                                ...prev,
                                [msg.id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ padding: '4px 9px', fontSize: '0.76rem' }}
                            onClick={() => handleAddToProject(msg.id, msg.result!)}
                          >
                            <Plus size={12} /> Add to Project
                          </button>
                        </div>
                        {addedFeedback[msg.id] && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--teal-700)', fontWeight: 600 }}>
                            {addedFeedback[msg.id]}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Looking up part ratings…
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            style={{
              padding: '10px',
              borderTop: '1px solid var(--border)',
              background: 'var(--bg-card)',
              display: 'flex',
              gap: '8px',
            }}
          >
            <input
              aria-label="Enter part number"
              className="input"
              style={{ fontSize: '0.84rem', padding: '7px 10px' }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter part number (e.g., IRF540N)"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              aria-label="Send part number"
              disabled={!input.trim() || loading}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      {/* Small Floating Button */}
      <button
        type="button"
        aria-label="Open Part Rating AI Assistant"
        onClick={() => setIsOpen((o) => !o)}
        className="btn btn-primary"
        style={{
          borderRadius: '999px',
          padding: '10px 16px',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <Bot size={18} />
        Part AI
      </button>
    </div>
  );
};
