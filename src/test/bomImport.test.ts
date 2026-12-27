import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  autoDetectBomMapping,
  buildComponentsFromBom,
  inferGenericPartName,
  parseBomWorkbook,
} from '../imports/bomImport';

describe('BOM Excel Import', () => {
  it('parses an Excel BOM, auto-detects columns, expands comma-separated refs, and skips duplicates', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('BOM');
    sheet.addRow(['Designator', 'Part Type', 'Part Style']);
    sheet.addRow(['R101, R102', 'Resistor', 'RES 5.26K 0805']);
    sheet.addRow(['C10', '', 'CDR33 0.1uF 50V']);
    sheet.addRow(['R101', 'Resistor', 'Duplicate should be skipped']);

    const arrayBuf = await wb.xlsx.writeBuffer();
    const sheets = await parseBomWorkbook(arrayBuf as ArrayBuffer);

    expect(sheets).toHaveLength(1);
    expect(sheets[0].headers).toEqual(['Designator', 'Part Type', 'Part Style']);

    const mapping = autoDetectBomMapping(sheets[0].headers);
    expect(mapping.circuitRefCol).toBe(0);
    expect(mapping.genericPartCol).toBe(1);
    expect(mapping.partStyleCol).toBe(2);

    const { components, skippedDuplicates } = buildComponentsFromBom(
      sheets[0],
      mapping,
      {
        splitMultipleRefs: true,
        defaultCategory: 'Electrical',
        existingRefs: ['C99'],
      }
    );

    expect(components).toHaveLength(3);
    expect(components.map((c) => c.circuitRef)).toEqual(['R101', 'R102', 'C10']);
    expect(components[0].partStyle).toBe('RES 5.26K 0805');
    expect(components[2].genericPartName).toBe('Capacitor'); // auto-inferred from C10
    expect(skippedDuplicates).toEqual(['R101']);
  });

  it('infers generic part names from standard circuit designators', () => {
    expect(inferGenericPartName('R5')).toBe('Resistor');
    expect(inferGenericPartName('C12')).toBe('Capacitor');
    expect(inferGenericPartName('Q1')).toBe('MOSFET');
    expect(inferGenericPartName('U3')).toBe('IC');
    expect(inferGenericPartName('D2')).toBe('Diode');
    expect(inferGenericPartName('L1')).toBe('Inductor');
  });
});
