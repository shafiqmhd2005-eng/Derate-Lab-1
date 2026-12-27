import { describe, expect, it, vi } from 'vitest';
import {
  buildComponentFromLookup,
  parsePartNumberLocally,
  queryFreePublicAiPartLookup,
} from '../assistant/partLookup';

describe('Part Number Lookup & Rating Decoder', () => {
  it('identifies known semiconductor part numbers with operating and max ratings', () => {
    const irf = parsePartNumberLocally('IRF540N');
    expect(irf).not.toBeNull();
    expect(irf!.componentType).toBe('MOSFET');
    expect(irf!.ratings.some((r) => r.maxRating === 100 && r.unit === 'V')).toBe(true);

    const diode = parsePartNumberLocally('1N4148');
    expect(diode).not.toBeNull();
    expect(diode!.componentType).toBe('Diode');
    expect(diode!.ratings.some((r) => r.maxRating === 100 && r.unit === 'V')).toBe(true);
  });

  it('decodes passive part styles and builds a project ComponentItem', () => {
    const res = parsePartNumberLocally('RES 5.26K OHM 1% 1/8W 0805');
    expect(res).not.toBeNull();
    expect(res!.componentType).toBe('Resistor');
    expect(res!.ratings[0].maxRating).toBeCloseTo(0.125, 4);
    expect(res!.ratings[0].unit).toBe('W');

    const comp = buildComponentFromLookup(res!, 'R201');
    expect(comp.circuitRef).toBe('R201');
    expect(comp.genericPartName).toBe('Resistor');
    expect(comp.metrics).toHaveLength(1);
    expect(comp.metrics[0].maxRating).toBeCloseTo(0.125, 4);
  });

  it('queries the free keyless AI endpoint and parses markdown-fenced JSON responses', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        '```json\n{"componentType":"IC","partStyle":"NE555 Timer","summary":"Precision timer IC.","ratings":[{"metricType":"Voltage","parameterName":"Supply Voltage (VCC)","unit":"V","maxRating":16,"operatingNote":"4.5 V to 16 V"}]}\n```',
        { status: 200 }
      )
    );

    const res = await queryFreePublicAiPartLookup('NE555');
    expect(res.componentType).toBe('IC');
    expect(res.ratings[0].maxRating).toBe(16);
    expect(res.sourceLabel).toContain('Free AI lookup');
    fetchSpy.mockRestore();
  });
});
