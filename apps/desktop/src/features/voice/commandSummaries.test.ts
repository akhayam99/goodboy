import { describe, expect, it } from 'vitest';
import { COMMAND_MAP } from '../commands/map/commandMap';
import { COMMAND_SUMMARIES } from './commandSummaries';

const MAX_SUMMARY_LENGTH = 110;

describe('the one line the model reads for each command', () => {
  const ids = COMMAND_MAP.filter((command) => command.control === undefined).map(
    (command) => command.id,
  );

  it('exists for every command the model can plan', () => {
    const missing = ids.filter((id) => (COMMAND_SUMMARIES[id] ?? '') === '');
    expect(missing).toEqual([]);
  });

  it('names no command that is not in the map', () => {
    const known = new Set(ids);
    expect(Object.keys(COMMAND_SUMMARIES).filter((id) => !known.has(id))).toEqual([]);
  });

  it('is different for every command and stays one short line', () => {
    const lines = Object.values(COMMAND_SUMMARIES);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.filter((line) => line.length > MAX_SUMMARY_LENGTH)).toEqual([]);
  });
});
