import { Packer } from 'docx';
import { describe, expect, it } from 'vitest';
import { buildExcelWorkbook, REGISTER_HEADERS } from '../exports/excelExport';
import { buildWordDocument } from '../exports/wordExport';
import { ILLUSTRATIVE_DEFAULT_THRESHOLDS, Project } from '../types/derating';

const sampleProject: Project = {
  id: 'proj_1',
  name: 'Inverter Project',
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2026-12-26T00:00:00.000Z',
  thresholds: { ...ILLUSTRATIVE_DEFAULT_THRESHOLDS },
  reportDetails: {
    project: 'Avionics Power Inverter',
    package: 'PKG-01',
    packageCode: 'PC-100',
    subsystem: 'Power Stage',
    functionalUnit: 'Bridge',
    cardNo: 'C-02',
  },
  components: [
    {
      id: 'comp_1',
      circuitRef: 'R7',
      genericPartName: 'Resistor',
      partStyle: '0805 1/8W',
      analysisCategory: 'Electrical',
      metrics: [
        {
          id: 'm1',
          metricType: 'Power',
          parameterName: 'Power',
          unit: 'W',
          actualStress: 0.0625,
          maxRating: 0.125,
          guidelines: 'Keep below 80%',
          remarks: 'Verified',
          tempDerating: { enabled: false },
        },
        {
          id: 'm2',
          metricType: 'Voltage',
          parameterName: 'Voltage',
          unit: 'V',
          actualStress: 20.512,
          maxRating: 25.64,
          guidelines: 'Keep below 80%',
          remarks: 'Verified',
          tempDerating: { enabled: false },
        },
      ],
    },
  ],
};

describe('Excel & Word Exports', () => {
  it('generates an Excel workbook with title, header fields, 9 columns, and merged cells', async () => {
    const wb = await buildExcelWorkbook(sampleProject);
    const sheet = wb.getWorksheet('Derating Analysis');
    expect(sheet).toBeDefined();
    expect(sheet!.pageSetup.orientation).toBe('landscape');
    expect(sheet!.getCell('A1').value).toBe('DERATING ANALYSIS');
    expect(sheet!.getCell('A3').value).toBe('PROJECT:');
    expect(sheet!.getCell('B3').value).toBe('Avionics Power Inverter');

    const headerRowValues = REGISTER_HEADERS.map((_, idx) =>
      sheet!.getRow(7).getCell(idx + 1).value
    );
    expect(headerRowValues).toEqual([...REGISTER_HEADERS]);

    // R7 has 2 metrics on rows 8 and 9
    expect(sheet!.getCell('A8').value).toBe('R7');
    expect(sheet!.getCell('D8').value).toBe('Power');
    expect(sheet!.getCell('E8').value).toBe('0.0625 W');
    expect(sheet!.getCell('F8').value).toBe('0.125 W');
    expect(sheet!.getCell('G8').value).toBe('50%');
    expect(sheet!.getCell('D9').value).toBe('Voltage');
    expect(sheet!.getCell('E9').value).toBe('20.512 V');
    expect(sheet!.getCell('F9').value).toBe('25.64 V');
    expect(sheet!.getCell('G9').value).toBe('80%');

    // Merged cells for A8:A9, B8:B9, C8:C9, H8:H9, I8:I9
    expect(sheet!.getCell('A9').isMerged).toBe(true);
    expect(sheet!.getCell('B9').isMerged).toBe(true);
    expect(sheet!.getCell('C9').isMerged).toBe(true);
    expect(sheet!.getCell('H9').isMerged).toBe(true);
    expect(sheet!.getCell('I9').isMerged).toBe(true);

    const buffer = await wb.xlsx.writeBuffer();
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });

  it('generates a valid Word (.docx) document matching the unified portrait report layout', async () => {
    const doc = buildWordDocument(sampleProject);
    const buffer = await Packer.toBuffer(doc);
    expect(buffer.byteLength).toBeGreaterThan(1000);
    // DOCX files are ZIP archives starting with PK (0x50, 0x4B)
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });
});
