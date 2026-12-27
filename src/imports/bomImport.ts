import ExcelJS from 'exceljs';
import { createId } from '../engine/calculations';
import { AnalysisCategory, ComponentItem } from '../types/derating';

export interface ParsedBomSheet {
  sheetName: string;
  headers: string[];
  rows: string[][];
}

export interface BomColumnMapping {
  circuitRefCol: number; // -1 if unmapped
  genericPartCol: number; // -1 if unmapped (auto-inferred from ref)
  partStyleCol: number; // -1 if unmapped
  guidelinesCol: number; // -1 if unmapped
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (val instanceof Date) return val.toISOString().split('T')[0];
  if (typeof val === 'object') {
    if ('text' in val && typeof val.text === 'string') return val.text.trim();
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
    if ('result' in val && val.result !== undefined) {
      return String(val.result).trim();
    }
  }
  return String(val).trim();
}

export async function parseBomWorkbook(buffer: ArrayBuffer): Promise<ParsedBomSheet[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheets: ParsedBomSheet[] = [];

  workbook.eachSheet((worksheet) => {
    const rawRows: string[][] = [];
    let maxCols = 0;

    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      const rowCount = row.cellCount;
      for (let c = 1; c <= rowCount; c++) {
        values.push(cellValueToString(row.getCell(c).value));
      }
      if (values.some((v) => v.length > 0)) {
        maxCols = Math.max(maxCols, values.length);
        rawRows.push(values);
      }
    });

    if (rawRows.length === 0) return;

    // Normalize row lengths
    const normalized = rawRows.map((r) => {
      const padded = [...r];
      while (padded.length < maxCols) padded.push('');
      return padded;
    });

    const headers = normalized[0].map((h, idx) => h || `Column ${idx + 1}`);
    const dataRows = normalized.slice(1);

    sheets.push({
      sheetName: worksheet.name,
      headers,
      rows: dataRows,
    });
  });

  return sheets;
}

export function parseBomCsv(csvText: string): ParsedBomSheet[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const parsed = lines.map(parseLine);
  const maxCols = Math.max(...parsed.map((r) => r.length));
  const normalized = parsed.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });

  return [
    {
      sheetName: 'CSV',
      headers: normalized[0].map((h, idx) => h || `Column ${idx + 1}`),
      rows: normalized.slice(1),
    },
  ];
}

export function autoDetectBomMapping(headers: string[]): BomColumnMapping {
  const lower = headers.map((h) => h.toLowerCase().trim());

  const findCol = (patterns: RegExp[]): number => {
    for (const pat of patterns) {
      const idx = lower.findIndex((h) => pat.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const circuitRefCol = findCol([
    /^circuit\s*ref/,
    /^ref\s*des/,
    /^designator/,
    /^reference/,
    /^ref\.?$/,
  ]);

  const genericPartCol = findCol([
    /generic\s*part/,
    /component\s*type/,
    /part\s*type/,
    /^category$/,
    /^type$/,
  ]);

  const partStyleCol = findCol([
    /part\s*style/,
    /^style$/,
    /^mpn$/,
    /part\s*number/,
    /manufacturer\s*part/,
    /^value$/,
    /^description$/,
    /^spec/,
  ]);

  const guidelinesCol = findCol([/guideline/, /derating\s*rule/, /^note/]);

  return {
    circuitRefCol: circuitRefCol !== -1 ? circuitRefCol : 0,
    genericPartCol,
    partStyleCol,
    guidelinesCol,
  };
}

export function inferGenericPartName(circuitRef: string, rawGeneric?: string): string {
  const trimmed = rawGeneric?.trim();
  if (trimmed) return trimmed;

  const ref = circuitRef.trim().toUpperCase();
  if (/^R\d/.test(ref) || ref === 'R') return 'Resistor';
  if (/^C\d/.test(ref) || ref === 'C') return 'Capacitor';
  if (/^D\d/.test(ref) || /^CR\d/.test(ref) || /^LED\d/.test(ref)) return 'Diode';
  if (/^Q\d/.test(ref)) return 'MOSFET';
  if (/^L\d/.test(ref) || /^FB\d/.test(ref)) return 'Inductor';
  if (/^U\d/.test(ref) || /^IC\d/.test(ref)) return 'IC';
  if (/^J\d/.test(ref) || /^P\d/.test(ref) || /^CON\d/.test(ref)) return 'Connector';
  if (/^T\d/.test(ref) || /^TR\d/.test(ref)) return 'Transformer';
  if (/^HS\d/.test(ref)) return 'Heat sink';
  return 'Custom component';
}

export function expandCircuitRefs(rawRef: string, splitMultiple: boolean): string[] {
  const trimmed = rawRef.trim();
  if (!trimmed) return [];
  if (!splitMultiple) return [trimmed];
  return trimmed
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function buildComponentsFromBom(
  sheet: ParsedBomSheet,
  mapping: BomColumnMapping,
  options: {
    splitMultipleRefs: boolean;
    defaultCategory: AnalysisCategory;
    existingRefs: string[];
  }
): { components: ComponentItem[]; skippedDuplicates: string[] } {
  const seen = new Set(options.existingRefs.map((r) => r.trim().toUpperCase()));
  const components: ComponentItem[] = [];
  const skippedDuplicates: string[] = [];

  if (mapping.circuitRefCol < 0) {
    return { components, skippedDuplicates };
  }

  for (const row of sheet.rows) {
    const rawRef = row[mapping.circuitRefCol] ?? '';
    const refs = expandCircuitRefs(rawRef, options.splitMultipleRefs);
    if (refs.length === 0) continue;

    const rawGeneric =
      mapping.genericPartCol >= 0 ? row[mapping.genericPartCol] ?? '' : '';
    const partStyle =
      mapping.partStyleCol >= 0 ? (row[mapping.partStyleCol] ?? '').trim() : '';

    for (const ref of refs) {
      const normalized = ref.toUpperCase();
      if (seen.has(normalized)) {
        skippedDuplicates.push(ref);
        continue;
      }
      seen.add(normalized);

      components.push({
        id: createId('comp'),
        circuitRef: ref,
        genericPartName: inferGenericPartName(ref, rawGeneric),
        partStyle,
        analysisCategory: options.defaultCategory,
        metrics: [],
      });
    }
  }

  return { components, skippedDuplicates };
}

export async function downloadSampleBomTemplate(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('BOM');
  sheet.columns = [
    { header: 'Circuit Ref', key: 'ref', width: 18 },
    { header: 'Generic Part Name', key: 'generic', width: 20 },
    { header: 'Part Style', key: 'style', width: 34 },
  ];

  sheet.getRow(1).font = { bold: true };
  sheet.addRow({
    ref: 'R101, R102',
    generic: 'Resistor',
    style: 'RES 5.26K OHM 1% 1/8W 0805',
  });
  sheet.addRow({
    ref: 'C101',
    generic: 'Capacitor',
    style: 'CDR33 0.1uF +/-10% 50V',
  });
  sheet.addRow({
    ref: 'Q1',
    generic: 'MOSFET',
    style: 'N-CH 100V 20A TO-220',
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'DerateLab_Sample_BOM.xlsx';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
