// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { CommandEffect } from './commandEffect';
import type { CommandRisk } from './commandRisk';
import type { CommandSource } from './commandSource';
import type { CommandUndo } from './commandUndo';
import { riskOf } from './riskOf';
import type { AnyVoiceCommand } from './voiceCommand';

type Shape = {
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo?: CommandUndo;
  readonly source?: CommandSource;
};

const commandOf = ({
  effect,
  risk = 'read',
  undo = 'none',
  source = { kind: 'store' },
}: Shape): AnyVoiceCommand => ({
  id: 'test.command',
  area: 'test',
  page: 'anywhere',
  args: {},
  effect,
  risk,
  undo,
  phrases: { it: ['prova'], en: ['test'] },
  source,
  pre: () => null,
  describe: () => 'Test',
  run: async () => ({ isOk: true, touched: [] }),
});

describe('riskOf', () => {
  it.each<readonly [CommandEffect, CommandRisk]>([
    ['delete', 'confirm'],
    ['host', 'confirm'],
    ['send', 'confirm'],
    ['permission', 'confirm'],
    ['spend', 'confirm'],
  ])('always confirms an effect of %s, whatever the command declares', (effect, expected) => {
    expect(riskOf({ command: commandOf({ effect, risk: 'read', undo: 'toast' }) })).toBe(expected);
  });

  it('reads a navigation, acts on a plain write and calls a write with undo reversible', () => {
    expect(riskOf({ command: commandOf({ effect: 'navigate' }) })).toBe('read');
    expect(riskOf({ command: commandOf({ effect: 'write' }) })).toBe('act');
    expect(riskOf({ command: commandOf({ effect: 'write', undo: 'toast' }) })).toBe('reversible');
    expect(riskOf({ command: commandOf({ effect: 'write', undo: { inverse: 'x.y' } }) })).toBe(
      'reversible',
    );
  });

  it('never goes below what the command declares', () => {
    expect(
      riskOf({ command: commandOf({ effect: 'write', risk: 'confirm', undo: 'toast' }) }),
    ).toBe('confirm');
    expect(riskOf({ command: commandOf({ effect: 'write', risk: 'act', undo: 'toast' }) })).toBe(
      'act',
    );
  });

  it('puts a registry action with a confirm or in the danger group at confirm unless it has undo', () => {
    const wrapped = ({ group, hasConfirm, isUndoable }: SourceShape): CommandSource => ({
      kind: 'action',
      actionId: 'x.y',
      traits: { group, hasConfirm, isUndoable },
    });
    const risk = ({ source }: SourceParams): CommandRisk =>
      riskOf({ command: commandOf({ effect: 'write', undo: 'toast', source }) });

    expect(
      risk({ source: wrapped({ group: 'danger', hasConfirm: false, isUndoable: false }) }),
    ).toBe('confirm');
    expect(risk({ source: wrapped({ group: 'act', hasConfirm: true, isUndoable: false }) })).toBe(
      'confirm',
    );
    expect(risk({ source: wrapped({ group: 'danger', hasConfirm: true, isUndoable: true }) })).toBe(
      'reversible',
    );
    expect(risk({ source: wrapped({ group: 'act', hasConfirm: false, isUndoable: false }) })).toBe(
      'reversible',
    );
  });
});

type SourceParams = {
  readonly source: CommandSource;
};

type SourceShape = {
  readonly group: string;
  readonly hasConfirm: boolean;
  readonly isUndoable: boolean;
};
