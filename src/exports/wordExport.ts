import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  VerticalMergeType,
  WidthType,
} from 'docx';
import {
  evaluateMetric,
  formatNumber,
  getOverallComponentStatus,
} from '../engine/calculations';
import {
  ComponentItem,
  Project,
  StatusLevel,
  StressMetric,
} from '../types/derating';
import { REGISTER_HEADERS, sanitizeFilename } from './excelExport';

const COL_WIDTHS = [13, 11, 15, 12, 9, 8, 8, 12, 12];

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
};

const CELL_MARGINS = {
  top: 60,
  bottom: 60,
  left: 80,
  right: 80,
};

function formatStressValue(value: number | undefined, unit: string): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return unit ? `${formatNumber(value, 6)}${unit}` : formatNumber(value, 6);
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
  return Array.from(new Set(values)).join('\n');
}

function getStatusFill(status: StatusLevel): { fill?: string; textColor: string } {
  switch (status) {
    case 'PASS':
      return { fill: '138808', textColor: 'FFFFFF' };
    case 'CAUTION':
      return { fill: 'D97706', textColor: 'FFFFFF' };
    case 'FAIL':
      return { fill: 'DC2626', textColor: 'FFFFFF' };
    case 'INVALID':
      return { fill: '9333EA', textColor: 'FFFFFF' };
    case 'INCOMPLETE':
    default:
      return { textColor: '000000' };
  }
}

function makeParagraphs(
  text: string,
  options: {
    bold?: boolean;
    size?: number;
    color?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  } = {}
): Paragraph[] {
  const {
    bold = false,
    size = 18, // 9pt Times New Roman
    color = '000000',
    align = AlignmentType.LEFT,
  } = options;

  const lines = (text || '').split('\n');
  return lines.map(
    (line) =>
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 0, line: 240 },
        children: [
          new TextRun({
            text: line,
            bold,
            size,
            font: 'Times New Roman',
            color,
          }),
        ],
      })
  );
}

function makeLabelValueParagraph(label: string, value: string): Paragraph[] {
  return [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 0, after: 0, line: 240 },
      children: [
        new TextRun({
          text: label,
          bold: true,
          size: 18,
          font: 'Times New Roman',
          color: '000000',
        }),
        new TextRun({
          text: value ? ` ${value}` : '',
          bold: false,
          size: 18,
          font: 'Times New Roman',
          color: '000000',
        }),
      ],
    }),
  ];
}

function buildHeaderRows(project: Project): TableRow[] {
  const rd = project.reportDetails;

  // Row 1: DERATING ANALYSIS spanning all 9 columns
  const titleRow = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        columnSpan: 9,
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeParagraphs('DERATING ANALYSIS', {
          bold: true,
          size: 20, // 10pt
          align: AlignmentType.CENTER,
        }),
      }),
    ],
  });

  // Row 2: PROJECT | PACKAGE | PACKAGE CODE
  const infoRow1 = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        columnSpan: 2,
        width: { size: COL_WIDTHS[0] + COL_WIDTHS[1], type: WidthType.PERCENTAGE },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('PROJECT:', rd.project),
      }),
      new TableCell({
        columnSpan: 3,
        width: {
          size: COL_WIDTHS[2] + COL_WIDTHS[3] + COL_WIDTHS[4],
          type: WidthType.PERCENTAGE,
        },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('PACKAGE:', rd.package),
      }),
      new TableCell({
        columnSpan: 4,
        width: {
          size: COL_WIDTHS[5] + COL_WIDTHS[6] + COL_WIDTHS[7] + COL_WIDTHS[8],
          type: WidthType.PERCENTAGE,
        },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('PACKAGE CODE:', rd.packageCode),
      }),
    ],
  });

  // Row 3: SUBSYSTEM | FUNCTIONAL UNIT | CARD NO
  const infoRow2 = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        columnSpan: 2,
        width: { size: COL_WIDTHS[0] + COL_WIDTHS[1], type: WidthType.PERCENTAGE },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('SUBSYSTEM:', rd.subsystem),
      }),
      new TableCell({
        columnSpan: 3,
        width: {
          size: COL_WIDTHS[2] + COL_WIDTHS[3] + COL_WIDTHS[4],
          type: WidthType.PERCENTAGE,
        },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('FUNCTIONAL UNIT:', rd.functionalUnit),
      }),
      new TableCell({
        columnSpan: 4,
        width: {
          size: COL_WIDTHS[5] + COL_WIDTHS[6] + COL_WIDTHS[7] + COL_WIDTHS[8],
          type: WidthType.PERCENTAGE,
        },
        borders: CELL_BORDERS,
        margins: CELL_MARGINS,
        verticalAlign: VerticalAlign.CENTER,
        children: makeLabelValueParagraph('CARD NO:', rd.cardNo),
      }),
    ],
  });

  // Row 4: 9-column header row
  const colHeaderRow = new TableRow({
    tableHeader: true,
    children: REGISTER_HEADERS.map(
      (h, idx) =>
        new TableCell({
          width: { size: COL_WIDTHS[idx], type: WidthType.PERCENTAGE },
          borders: CELL_BORDERS,
          margins: CELL_MARGINS,
          verticalAlign: VerticalAlign.TOP,
          children: makeParagraphs(h, {
            bold: true,
            size: 18,
            align: AlignmentType.LEFT,
          }),
        })
    ),
  });

  return [titleRow, infoRow1, infoRow2, colHeaderRow];
}

function buildComponentRows(comp: ComponentItem, project: Project): TableRow[] {
  const metrics = comp.metrics;
  const guidelinesText = combineMetricText(metrics, 'guidelines');
  const remarksText = combineMetricText(metrics, 'remarks');
  const overallStatus = getOverallComponentStatus(comp, project.thresholds);
  const refStyle = getStatusFill(overallStatus);

  if (metrics.length === 0) {
    const vals = [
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
    return [
      new TableRow({
        children: vals.map((val, idx) => {
          const isRefCol = idx === 0;
          return new TableCell({
            width: { size: COL_WIDTHS[idx], type: WidthType.PERCENTAGE },
            borders: CELL_BORDERS,
            margins: CELL_MARGINS,
            verticalAlign: VerticalAlign.TOP,
            shading:
              isRefCol && refStyle.fill
                ? { type: ShadingType.CLEAR, color: 'auto', fill: refStyle.fill }
                : undefined,
            children: makeParagraphs(val, {
              size: 18,
              color: isRefCol ? refStyle.textColor : '000000',
              align: AlignmentType.LEFT,
            }),
          });
        }),
      }),
    ];
  }

  return metrics.map((metric, mIdx) => {
    const isFirst = mIdx === 0;
    const isMerged = metrics.length > 1;
    const mergeState = isMerged
      ? isFirst
        ? VerticalMergeType.RESTART
        : VerticalMergeType.CONTINUE
      : undefined;

    const mergedCols = new Set([0, 1, 2, 7, 8]);
    const rowValues = [
      isFirst ? comp.circuitRef : '',
      isFirst ? comp.genericPartName : '',
      isFirst ? comp.partStyle : '',
      metric.parameterName,
      formatStressValue(metric.actualStress, metric.actualUnit || metric.unit),
      formatStressValue(metric.maxRating, metric.unit),
      formatRatioValue(metric, project),
      isFirst ? guidelinesText : '',
      isFirst ? remarksText : '',
    ];

    return new TableRow({
      children: rowValues.map((val, colIdx) => {
        const shouldMerge = mergedCols.has(colIdx) && mergeState !== undefined;
        const isRefCol = colIdx === 0;
        return new TableCell({
          width: { size: COL_WIDTHS[colIdx], type: WidthType.PERCENTAGE },
          borders: CELL_BORDERS,
          margins: CELL_MARGINS,
          verticalAlign: VerticalAlign.TOP,
          verticalMerge: shouldMerge ? mergeState : undefined,
          shading:
            isRefCol && refStyle.fill
              ? { type: ShadingType.CLEAR, color: 'auto', fill: refStyle.fill }
              : undefined,
          children: makeParagraphs(val, {
            size: 18,
            color: isRefCol ? refStyle.textColor : '000000',
            align: AlignmentType.LEFT,
          }),
        });
      }),
    });
  });
}

export function buildWordDocument(project: Project): Document {
  const headerRows = buildHeaderRows(project);
  const bodyRows = project.components.flatMap((comp) => buildComponentRows(comp, project));

  const unifiedTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [...headerRows, ...bodyRows],
  });

  return new Document({
    creator: 'DerateLab',
    title: 'DERATING ANALYSIS',
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        children: [unifiedTable],
      },
    ],
  });
}

export async function downloadWordReport(project: Project): Promise<void> {
  const doc = buildWordDocument(project);
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFilename(project.name)}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
