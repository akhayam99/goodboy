import { describe, expect, it } from 'vitest';
import { stripControlMarkers } from '../context/marker-parsing';
import { parseAutoBlock } from './autoBlock';

const PLAN =
  '{"action":"plan","title":"Ship ledger export","approach":"Scout then build","steps":[{"id":"1","title":"Map ledger-core","task":"Read the export code"},{"id":"2","title":"Build the export","task":"Write the export"}]}';

describe('a Lead block written without markers', () => {
  it('hides a whole reply that is one JSON object', () => {
    expect(stripControlMarkers(PLAN)).toBe('');
  });

  it('hides a fenced object and keeps the prose before it', () => {
    expect(stripControlMarkers(`Here is the plan.\n\n\`\`\`json\n${PLAN}\n\`\`\``)).toBe(
      'Here is the plan.',
    );
  });

  it('hides an object after prose', () => {
    expect(stripControlMarkers(`Plan below.\n${PLAN}`)).toBe('Plan below.');
  });

  it.each([
    '{',
    '{"act',
    '{"action":"pla',
    '{"action":"plan","title":"Ship led',
    '{"action":"plan","steps":[{"id":"1","title":"a"},',
  ])('hides the partial object %s while it streams', (partial) => {
    expect(stripControlMarkers(`Working.\n${partial}`)).not.toContain('action');
    expect(stripControlMarkers(`Working.\n${partial}`)).not.toContain('{"');
  });

  it('keeps ordinary braces and other objects', () => {
    expect(stripControlMarkers('Use {"name":"x"} here')).toBe('Use {"name":"x"} here');
    expect(stripControlMarkers('The block ends with {')).toContain('{');
  });

  it('parses a trailing object as the block', () => {
    const parsed = parseAutoBlock({ text: `Plan below.\n\`\`\`json\n${PLAN}\n\`\`\`` });
    expect(parsed.kind).toBe('block');
    expect(parsed.kind === 'block' ? parsed.block.action : null).toBe('plan');
  });

  it('does not parse an object that prose follows', () => {
    expect(parseAutoBlock({ text: `${PLAN}\nThat is the plan.` }).kind).toBe('none');
  });
});
