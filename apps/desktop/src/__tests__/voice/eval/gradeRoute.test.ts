import { describe, expect, it } from 'vitest';
import type { VoiceCatalogEntry } from '@goodboy/core/voice';
import type { RawArg } from '../../../features/commands/rawArgs';
import { gradeRoute } from './gradeRoute';

const CATALOG: ReadonlyArray<VoiceCatalogEntry> = [
  {
    id: 'session.open',
    description: 'Open a session.',
    args: [
      {
        name: 'session',
        kind: 'session',
        shape: 'object',
        isOptional: false,
        choices: [],
        choiceLabels: [],
      },
    ],
  },
];

type PassParams = {
  readonly session: RawArg;
};

const isPassOf = ({ session }: PassParams): boolean =>
  gradeRoute({
    expected: [{ cmd: 'session.open', args: { session: { spoken: 'the blocked one' } } }],
    route: { kind: 'steps', steps: [{ commandId: 'session.open', args: { session } }] },
    catalog: CATALOG,
    commands: [],
  }).isPass;

describe('an object the plan points at', () => {
  it('passes by words, by the handle of a look and by an earlier step', () => {
    expect(isPassOf({ session: { spoken: 'webhook retry' } })).toBe(true);
    expect(isPassOf({ session: { handle: 's1' } })).toBe(true);
    expect(isPassOf({ session: { from: 'step1' } })).toBe(true);
  });

  it('fails when it is empty', () => {
    expect(isPassOf({ session: { spoken: ' ' } })).toBe(false);
  });
});
