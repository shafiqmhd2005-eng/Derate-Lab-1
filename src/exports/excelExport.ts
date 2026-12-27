import ExcelJS from 'exceljs';
import { evaluateMetric, formatNumber } from '../engine/calculations';
import { ComponentItem, Project, StressMetric } from '../types/derating';

export const REGISTER_HEADERS = [
  'CIRCUIT REF.',
  'GENERIC PART NAME',
  'PART STYLE',
  'ELECTRICAL DERATING PARAMETER',
  'ACTUAL OPERATING STRESS',
  'MAX. STRESS RATING',
  'STRESS RATIO',
  'DERATING GUIDELINES',
  'REMARKS',
] as const;

export function sanitizeFilename(name: string): string {
  const cleaned = name.trim().replace(/[\\/:*?"<>|]/g, '_');
  return cleaned || 'Derating_Report';
}

function formatStressValue(value: number | undefined, unit: string): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return unit ? `${formatNumber(value, 6)} ${unit}` : formatNumber(value, 6);
}

function formatRatioValue(metric: StressMetric, project: Project): string {
  const ev = evaluateMetric(metric, project.thresholds);
  if (ev.status === 'INVALID') return 'INVALID';
  if (ev.status === 'INCOMPLETE' || ev.stressRatioPercent === null) return 'INCOMPLETE';
  return `${formatNumber(ev.stressRatioPercent, 2)}%`;
}

function combineMetricText(metrics: StressMetric[], field: 'guidelines' | 'remarks'): string {
  const values = metrics
    .map((m) => m[field].trim())
    .filter((v) => v.length > 0);
  const unique = Array.from(new Set(values));
  return unique.join('\n');
}

function estimateRowHeight(texts: string[], colWidths: number[]): number {
  let maxLines = 1;
  texts.forEach((text, i) => {
    const width = Math.max(10, (colWidths[i] ?? 18) - 2);
    const paragraphs = text.split('\n');
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / width));
    }
    if (lines > maxLines) maxLines = lines;
  });
  return Math.max(22, maxLines * 15 + 8);
}

export async function buildExcelWorkbook(project: Project): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'DerateLab';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Derating Analysis', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const colWidths = [14, 18, 26, 26, 20, 20, 15, 30, 26];
  sheet.columns = colWidths.map((width) => ({ width }));

  // Row 1: Title
  sheet.mergeCells('A1:I1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'DERATING ANALYSIS';
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE6F4F1' },
  };
  sheet.getRow(1).height = 30;

  // Header fields (Rows 3 to 5, 2 pairs per row)
  const rd = project.reportDetails;
  const headerRows: Array<[string, string, string, string]> = [
    ['PROJECT:', rd.project, 'PACKAGE:', rd.package],
    ['PACKAGE CODE:', rd.packageCode, 'SUBSYSTEM:', rd.subsystem],
    ['FUNCTIONAL UNIT:', rd.functionalUnit, 'CARD NO:', rd.cardNo],
  ];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  headerRows.forEach((pair, idx) => {
    const r = 3 + idx;
    sheet.mergeCells(`B${r}:D${r}`);
    sheet.mergeCells(`F${r}:I${r}`);

    const label1 = sheet.getCell(`A${r}`);
    label1.value = pair[0];
    label1.font = { bold: true, size: 10, color: { argb: 'FF334155' } };
    label1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

    const val1 = sheet.getCell(`B${r}`);
    val1.value = pair[1];
    val1.font = { size: 10, color: { argb: 'FF0F172A' } };

    const label2 = sheet.getCell(`E${r}`);
    label2.value = pair[2];
    label2.font = { bold: true, size: 10, color: { argb: 'FF334155' } };
    label2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };

    const val2 = sheet.getCell(`F${r}`);
    val2.value = pair[3];
    val2.font = { size: 10, color: { argb: 'FF0F172A' } };

    for (let c = 1; c <= 9; c++) {
      const cell = sheet.getRow(r).getCell(c);
      cell.border = thinBorder;
      cell.alignment = { vertical: 'middle', wrapText: true };
    }
    sheet.getRow(r).height = 20;
  });

  // Table header at Row 7
  const tableHeaderRowIdx = 7;
  const headerRow = sheet.getRow(tableHeaderRowIdx);
  REGISTER_HEADERS.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0F766E' } },
      left: { style: 'thin', color: { argb: 'FF14B8A6' } },
      bottom: { style: 'thin', color: { argb: 'FF0F766E' } },
      right: { style: 'thin', color: { argb: 'FF14B8A6' } },
    };
  });
  headerRow.height = 30;

  let currentRowIdx = tableHeaderRowIdx + 1;

  const addComponentRows = (comp: ComponentItem) => {
    const metrics = comp.metrics;
    const guidelinesText = combineMetricText(metrics, 'guidelines');
    const remarksText = combineMetricText(metrics, 'remarks');

    if (metrics.length === 0) {
      const row = sheet.getRow(currentRowIdx);
      const values = [
        comp.circuitRef,
        comp.genericPartName,
        comp.partStyle,
        '—',
        '—',
        '—',
        'INCOMPLETE',
        '',
        '',
      ];
      values.forEach((v, i) => {
        const cell = row.getCell(i + 1);
        cell.value = v;
        cell.font = { size: 10, color: { argb: 'FF0F172A' } };
        cell.alignment = { vertical: 'middle', wrapText: true, horizontal: i >= 4 && i <= 6 ? 'center' : 'left' };
        cell.border = thinBorder;
      });
      row.height = estimateRowHeight(values, colWidths);
      currentRowIdx += 1;
      return;
    }

    const startRow = currentRowIdx;
    const endRow = currentRowIdx + metrics.length - 1;

    metrics.forEach((metric, mIdx) => {
      const rIdx = startRow + mIdx;
      const row = sheet.getRow(rIdx);
      const rowValues = [
        mIdx === 0 ? comp.circuitRef : '',
        mIdx === 0 ? comp.genericPartName : '',
        mIdx === 0 ? comp.partStyle : '',
        metric.parameterName,
        formatStressValue(metric.actualStress, metric.actualUnit || metric.unit),
        formatStressValue(metric.maxRating, metric.unit),
        formatRatioValue(metric, project),
        mIdx === 0 ? guidelinesText : '',
        mIdx === 0 ? remarksText : '',
      ];

      rowValues.forEach((v, i) => {
        const cell = row.getCell(i + 1);
        cell.value = v;
        cell.font = { size: 10, color: { argb: 'FF0F172A' } };
        cell.alignment = {
          vertical: 'middle',
          wrapText: true,
          horizontal: i >= 4 && i <= 6 ? 'center' : 'left',
        };
        cell.border = thinBorder;
      });

      row.height = estimateRowHeight(rowValues, colWidths);
    });

    if (metrics.length > 1) {
      // Merge Circuit Ref (1), Generic Part Name (2), Part Style (3), Guidelines (8), Remarks (9)
      const mergeCols = [1, 2, 3, 8, 9];
      for (const colIdx of mergeCols) {
        sheet.mergeCells(startRow, colIdx, endRow, colIdx);
      }
    }

    currentRowIdx = endRow + 1;
  };

  project.components.forEach(addComponentRows);

  return workbook;
}

export async function downloadExcelReport(project: Project): Promise<void> {
  const workbook = await buildExcelWorkbook(project);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFilename(project.name)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
