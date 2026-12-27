import { createId } from '../engine/calculations';
import { ComponentItem, MetricType, StressMetric } from '../types/derating';

export interface SuggestedRating {
  metricType: MetricType;
  parameterName: string;
  unit: string;
  maxRating?: number;
  operatingNote: string;
}

export interface PartLookupResult {
  partNumber: string;
  componentType: string;
  partStyle: string;
  ratings: SuggestedRating[];
  summary: string;
  sourceLabel: string;
  datasheetSearchUrls: Array<{ label: string; url: string }>;
}

const KNOWN_PARTS: Array<{
  pattern: RegExp;
  componentType: string;
  partStyle: string;
  summary: string;
  ratings: SuggestedRating[];
}> = [
  {
    pattern: /\b1N4148\b/i,
    componentType: 'Diode',
    partStyle: '1N4148 Fast Switching Diode (DO-35 / SOD-123)',
    summary: 'Small-signal fast switching silicon diode.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Reverse Voltage (VRRM)', unit: 'V', maxRating: 100, operatingNote: 'Typical working reverse voltage <= 75 V' },
      { metricType: 'Current', parameterName: 'Forward Current (IF)', unit: 'mA', maxRating: 200, operatingNote: 'Average rectified forward current 150–200 mA' },
      { metricType: 'Power', parameterName: 'Power Dissipation', unit: 'mW', maxRating: 500, operatingNote: 'Derate above 25 °C per datasheet' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 175, operatingNote: 'Operating range -65 °C to +175 °C' },
    ],
  },
  {
    pattern: /\b1N4007\b/i,
    componentType: 'Diode',
    partStyle: '1N4007 Rectifier Diode 1000V 1A',
    summary: 'General-purpose silicon rectifier diode.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Reverse Voltage (VRRM)', unit: 'V', maxRating: 1000, operatingNote: 'RMS reverse voltage up to 700 V' },
      { metricType: 'Current', parameterName: 'Forward Current (IF)', unit: 'A', maxRating: 1, operatingNote: 'Average rectified current 1 A at 75 °C' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 150, operatingNote: 'Operating range -55 °C to +150 °C' },
    ],
  },
  {
    pattern: /\bIRF540N?\b/i,
    componentType: 'MOSFET',
    partStyle: 'IRF540N N-Channel Power MOSFET TO-220',
    summary: 'N-Channel enhancement mode power MOSFET.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Drain-Source Voltage (VDS)', unit: 'V', maxRating: 100, operatingNote: 'Gate-Source VGS max ±20 V' },
      { metricType: 'Current', parameterName: 'Drain Current (ID)', unit: 'A', maxRating: 33, operatingNote: 'Continuous ID at Tc = 25 °C (check Tc = 100 °C curve)' },
      { metricType: 'Power', parameterName: 'Power Dissipation (PD)', unit: 'W', maxRating: 130, operatingNote: 'Tc = 25 °C; RthJC ≈ 1.15 °C/W' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 175, operatingNote: 'Operating Tj -55 °C to +175 °C' },
    ],
  },
  {
    pattern: /\bLM7805\b/i,
    componentType: 'IC',
    partStyle: 'LM7805 5V Linear Voltage Regulator',
    summary: 'Fixed +5 V linear voltage regulator.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Input Voltage (Vin)', unit: 'V', maxRating: 35, operatingNote: 'Recommended operating Vin: 7 V to 25 V (Vout = 5 V)' },
      { metricType: 'Current', parameterName: 'Output Current (Iout)', unit: 'A', maxRating: 1.5, operatingNote: 'Typical continuous load <= 1 A with heatsink' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 125, operatingNote: 'Operating Tj 0 °C to +125 °C' },
    ],
  },
  {
    pattern: /\bLM317\b/i,
    componentType: 'IC',
    partStyle: 'LM317 Adjustable Linear Regulator',
    summary: 'Adjustable 3-terminal positive voltage regulator (1.25 V to 37 V).',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Input-Output Differential (Vin - Vout)', unit: 'V', maxRating: 40, operatingNote: 'Recommended differential 3 V to 40 V' },
      { metricType: 'Current', parameterName: 'Output Current (Iout)', unit: 'A', maxRating: 1.5, operatingNote: 'Thermal/current limited internally' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 125, operatingNote: 'Operating Tj 0 °C to +125 °C (commercial)' },
    ],
  },
  {
    pattern: /\bLM358\b/i,
    componentType: 'IC',
    partStyle: 'LM358 Dual Operational Amplifier',
    summary: 'Dual low-power operational amplifier.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Supply Voltage (VCC)', unit: 'V', maxRating: 32, operatingNote: 'Single supply 3 V to 32 V (or ±1.5 V to ±16 V)' },
      { metricType: 'Temperature', parameterName: 'Operating Temperature', unit: '°C', maxRating: 70, operatingNote: 'Commercial 0–70 °C; LM358A/I variants up to 85–125 °C' },
    ],
  },
  {
    pattern: /\b2N2222A?\b/i,
    componentType: 'Transistor',
    partStyle: '2N2222A NPN Bipolar Transistor',
    summary: 'General-purpose NPN switching transistor.',
    ratings: [
      { metricType: 'Voltage', parameterName: 'Collector-Emitter Voltage (VCEO)', unit: 'V', maxRating: 40, operatingNote: 'VCBO = 75 V, VEBO = 6 V' },
      { metricType: 'Current', parameterName: 'Collector Current (IC)', unit: 'mA', maxRating: 800, operatingNote: 'Continuous collector current' },
      { metricType: 'Power', parameterName: 'Total Power Dissipation', unit: 'mW', maxRating: 500, operatingNote: 'At Tamb = 25 °C (TO-18/TO-92)' },
      { metricType: 'Temperature', parameterName: 'Junction Temperature', unit: '°C', maxRating: 150, operatingNote: 'Operating Tj -55 °C to +150 °C' },
    ],
  },
];

export function buildDatasheetLinks(partNumber: string): Array<{ label: string; url: string }> {
  const q = encodeURIComponent(partNumber.trim());
  return [
    { label: 'AllDatasheet', url: `https://www.alldatasheet.com/view.jsp?Searchword=${q}` },
    { label: 'DigiKey', url: `https://www.digikey.com/en/products/result?keywords=${q}` },
    { label: 'Octopart', url: `https://octopart.com/search?q=${q}` },
  ];
}

export function parsePartNumberLocally(rawInput: string): PartLookupResult | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const datasheetSearchUrls = buildDatasheetLinks(trimmed);

  // 1. Check known reference parts
  for (const entry of KNOWN_PARTS) {
    if (entry.pattern.test(trimmed)) {
      return {
        partNumber: trimmed,
        componentType: entry.componentType,
        partStyle: entry.partStyle,
        ratings: entry.ratings,
        summary: entry.summary,
        sourceLabel: 'Built-in reference (verify with manufacturer datasheet)',
        datasheetSearchUrls,
      };
    }
  }

  // 2. Pattern-based decoding from part number / part style tokens
  const ratings: SuggestedRating[] = [];
  let componentType = 'Custom component';

  if (/\b(CDR|CWR|GRM|CL\d|CC\d|CAP)\b/i.test(trimmed) || /\b\d+(\.\d+)?\s*(uF|µF|nF|pF|PF|UF)\b/i.test(trimmed)) {
    componentType = 'Capacitor';
  } else if (/\b(RES|RC\d|CRCW|ERJ|RN\d|RNC)\b/i.test(trimmed) || /\b\d+(\.\d+)?\s*(OHM|K|M)\b/i.test(trimmed)) {
    componentType = 'Resistor';
  } else if (/\b(1N\d|BAV|BAT|SS\d|MBR|DIODE)\b/i.test(trimmed)) {
    componentType = 'Diode';
  } else if (/\b(IRF|BSC|STL|SI\d|MOSFET|FQP)\b/i.test(trimmed)) {
    componentType = 'MOSFET';
  }

  // Extract voltage token e.g. 50V, 100V, 6.3V
  const voltMatch = trimmed.match(/\b(\d+(?:\.\d+)?)\s*(kV|V|mV)\b/i);
  if (voltMatch) {
    const val = parseFloat(voltMatch[1]);
    const unit = voltMatch[2].toUpperCase() === 'KV' ? 'kV' : voltMatch[2].toLowerCase() === 'mv' ? 'mV' : 'V';
    if (Number.isFinite(val)) {
      ratings.push({
        metricType: 'Voltage',
        parameterName: 'Voltage',
        unit,
        maxRating: val,
        operatingNote: `Rated ${val} ${unit} parsed from part string; apply project derating factor.`,
      });
    }
  }

  // Extract power token e.g. 1/8W, 0.25W, 250mW
  const fracWattMatch = trimmed.match(/\b(\d+)\s*\/\s*(\d+)\s*W\b/i);
  const decWattMatch = trimmed.match(/\b(\d+(?:\.\d+)?)\s*(W|mW)\b/i);
  if (fracWattMatch) {
    const num = parseFloat(fracWattMatch[1]);
    const den = parseFloat(fracWattMatch[2]);
    if (den > 0) {
      const w = num / den;
      ratings.push({
        metricType: 'Power',
        parameterName: 'Power',
        unit: 'W',
        maxRating: w,
        operatingNote: `Rated ${fracWattMatch[1]}/${fracWattMatch[2]} W (${w} W) parsed from part string.`,
      });
    }
  } else if (decWattMatch) {
    const val = parseFloat(decWattMatch[1]);
    const unit = decWattMatch[2].toLowerCase() === 'mw' ? 'mW' : 'W';
    if (Number.isFinite(val)) {
      ratings.push({
        metricType: 'Power',
        parameterName: 'Power',
        unit,
        maxRating: val,
        operatingNote: `Rated ${val} ${unit} parsed from part string.`,
      });
    }
  } else if (componentType === 'Resistor') {
    // Infer common SMD resistor package power rating if package code is present
    const pkgPower: Record<string, number> = {
      '0402': 0.0625,
      '0603': 0.1,
      '0805': 0.125,
      '1206': 0.25,
      '2512': 1.0,
    };
    for (const [pkg, pwr] of Object.entries(pkgPower)) {
      if (trimmed.includes(pkg)) {
        ratings.push({
          metricType: 'Power',
          parameterName: 'Power',
          unit: 'W',
          maxRating: pwr,
          operatingNote: `Typical ${pkg} resistor power rating (~${pwr} W); verify exact series datasheet.`,
        });
        break;
      }
    }
  }

  // Extract current token e.g. 2A, 500mA
  const currMatch = trimmed.match(/\b(\d+(?:\.\d+)?)\s*(A|mA|µA|uA)\b/i);
  if (currMatch) {
    const val = parseFloat(currMatch[1]);
    const rawU = currMatch[2].toLowerCase();
    const unit = rawU === 'ma' ? 'mA' : rawU === 'ua' || rawU === 'µa' ? 'µA' : 'A';
    if (Number.isFinite(val)) {
      ratings.push({
        metricType: 'Current',
        parameterName: 'Current',
        unit,
        maxRating: val,
        operatingNote: `Rated ${val} ${unit} parsed from part string.`,
      });
    }
  }

  if (ratings.length === 0 && componentType === 'Custom component') {
    return null;
  }

  return {
    partNumber: trimmed,
    componentType,
    partStyle: trimmed,
    ratings,
    summary: `Identified as ${componentType} from part number pattern.`,
    sourceLabel: 'Decoded from part number (verify with manufacturer datasheet)',
    datasheetSearchUrls,
  };
}

export async function queryGeminiPartLookup(
  partNumber: string,
  apiKey: string
): Promise<PartLookupResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const prompt = `You are an electronics component engineering assistant. Given the part number "${partNumber}", identify the component type, part style, typical operating conditions, and absolute maximum ratings.
Return ONLY valid JSON with this exact shape:
{
  "componentType": "Resistor | Capacitor | Diode | MOSFET | Transistor | Inductor | IC | Connector | Transformer | Heat sink | DC-DC converter | Custom component",
  "partStyle": "short description",
  "summary": "1 sentence summary",
  "ratings": [
    {
      "metricType": "Voltage | Power | Current | Temperature",
      "parameterName": "e.g. Drain-Source Voltage (VDS)",
      "unit": "V | mV | W | mW | A | mA | °C",
      "maxRating": 100,
      "operatingNote": "typical operating range / note"
    }
  ]
}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API request failed (${response.status}).`);
  }

  const data = await response.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const parsed = JSON.parse(text);

  return {
    partNumber: partNumber.trim(),
    componentType: parsed.componentType || 'Custom component',
    partStyle: parsed.partStyle || partNumber.trim(),
    summary: parsed.summary || 'AI-assisted component identification.',
    ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
    sourceLabel: 'AI-assisted lookup (verify with manufacturer datasheet)',
    datasheetSearchUrls: buildDatasheetLinks(partNumber),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in AI response.');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function queryFreePublicAiPartLookup(
  partNumber: string
): Promise<PartLookupResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  const systemPrompt =
    'You are an electronics component engineering assistant. Return ONLY valid JSON with keys: componentType (one of Resistor, Capacitor, Diode, MOSFET, Transistor, Inductor, IC, Connector, Transformer, Heat sink, DC-DC converter, Custom component), partStyle (short string), summary (1 sentence), ratings (array of objects with metricType: Voltage|Power|Current|Temperature, parameterName, unit, maxRating number, operatingNote string).';

  const userPrompt = `Identify component operating conditions and absolute maximum ratings for part number "${partNumber.trim()}".`;

  try {
    const response = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        model: 'openai',
        jsonMode: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Free AI endpoint returned ${response.status}`);
    }

    const text = await response.text();
    const parsed = extractJsonObject(text);
    const ratings = Array.isArray(parsed.ratings)
      ? (parsed.ratings as SuggestedRating[])
      : [];

    return {
      partNumber: partNumber.trim(),
      componentType:
        typeof parsed.componentType === 'string'
          ? parsed.componentType
          : 'Custom component',
      partStyle:
        typeof parsed.partStyle === 'string'
          ? parsed.partStyle
          : partNumber.trim(),
      summary:
        typeof parsed.summary === 'string'
          ? parsed.summary
          : 'Free AI-assisted component identification.',
      ratings,
      sourceLabel: 'Free AI lookup (verify with manufacturer datasheet)',
      datasheetSearchUrls: buildDatasheetLinks(partNumber),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildComponentFromLookup(
  lookup: PartLookupResult,
  circuitRef: string
): ComponentItem {
  const metrics: StressMetric[] = lookup.ratings.map((r) => ({
    id: createId('metric'),
    metricType: r.metricType,
    parameterName: r.parameterName,
    unit: r.unit,
    maxRating: r.maxRating,
    actualStress: undefined,
    guidelines: r.operatingNote,
    remarks: lookup.sourceLabel,
    tempDerating: { enabled: false },
  }));

  return {
    id: createId('comp'),
    circuitRef: circuitRef.trim() || 'NEW1',
    genericPartName: lookup.componentType,
    partStyle: lookup.partStyle,
    analysisCategory: 'Electrical',
    metrics,
  };
}
