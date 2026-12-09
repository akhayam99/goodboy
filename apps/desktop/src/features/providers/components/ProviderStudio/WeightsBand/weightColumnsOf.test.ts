import { describe, expect, it } from 'vitest';
import { defaultHiddenModels } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { roomLineOf } from './roomLineOf';
import { weightColumnsOf, type ProviderStanding } from './weightColumnsOf';

const ON: ProviderStanding = { state: 'on', isAtLimit: false };

type ColumnParams = {
  readonly weight: WeightClass;
  readonly providers?: ReadonlyArray<ProviderId>;
  readonly weights?: Readonly<Record<string, WeightClass>> | null;
  readonly standing?: Readonly<Partial<Record<ProviderId, ProviderStanding>>>;
};

const columnOf = ({
  weight,
  providers = ['anthropic', 'codex'],
  weights = null,
  standing = { anthropic: ON, codex: ON },
}: ColumnParams) => {
  const columns = weightColumnsOf({
    providers,
    hidden: defaultHiddenModels(),
    weights,
    standing,
  });
  const column = columns.find((entry) => entry.weight === weight);
  if (column === undefined) {
    throw new Error(`no ${weight} column`);
  }
  return column;
};

type NamesParams = {
  readonly rows: ReadonlyArray<{ readonly name: string; readonly version: string }>;
};

const namesOf = ({ rows }: NamesParams) => rows.map((row) => `${row.name} ${row.version}`);

describe('the weight columns', () => {
  it('lists heavy, standard and light in that order', () => {
    const columns = weightColumnsOf({
      providers: ['anthropic'],
      hidden: {},
      weights: null,
      standing: {},
    });

    expect(columns.map((column) => column.weight)).toEqual(['heavy', 'standard', 'light']);
  });

  it('puts each catalogue model in the column of its own weight, not of its family', () => {
    const heavy = columnOf({ weight: 'heavy', providers: ['anthropic'] });
    const standard = columnOf({ weight: 'standard', providers: ['anthropic'] });
    const light = columnOf({ weight: 'light', providers: ['anthropic'] });

    const claudeNames = ({ column }: { readonly column: typeof heavy }) =>
      namesOf({ rows: column.providers.flatMap((entry) => [...entry.current, ...entry.older]) });
    expect(claudeNames({ column: heavy })).toContain('Opus 5.5');
    expect(claudeNames({ column: standard })).toContain('Sonnet 5.5');
    expect(claudeNames({ column: light })).toContain('Haiku 5.5');
    expect(claudeNames({ column: heavy })).not.toContain('Sonnet 5.5');
  });

  it('keeps only the newest version of a line in view and the rest under older', () => {
    const heavy = columnOf({ weight: 'heavy', providers: ['anthropic'] });
    const claude = heavy.providers[0];

    expect(namesOf({ rows: claude?.current ?? [] })).toContain('Opus 5.5');
    expect(namesOf({ rows: claude?.current ?? [] })).not.toContain('Opus 4.8');
    expect(namesOf({ rows: claude?.older ?? [] })).toContain('Opus 4.8');
  });

  it('turns the newest versions on and every older version off until the user chooses', () => {
    const heavy = columnOf({ weight: 'heavy', providers: ['anthropic'] });
    const claude = heavy.providers[0];

    expect(claude?.current.every((row) => row.isOn)).toBe(true);
    expect(claude?.older.every((row) => !row.isOn)).toBe(true);
  });

  it('keeps a variant as its own model under its family', () => {
    const weights: ReadonlyArray<WeightClass> = ['heavy', 'standard', 'light'];
    const codexRows = weights.flatMap((weight) =>
      columnOf({ weight, providers: ['codex'] }).providers.flatMap((entry) => entry.current),
    );
    const names = namesOf({ rows: codexRows });

    expect(names.some((name) => name.startsWith('GPT Sol'))).toBe(true);
    expect(names.some((name) => name.startsWith('GPT Luna'))).toBe(true);
  });

  it('moves a model to the weight the user chose and marks it as moved', () => {
    const weights = { 'anthropic:opus-5.5': 'light' } as const;
    const heavy = columnOf({ weight: 'heavy', providers: ['anthropic'], weights });
    const light = columnOf({ weight: 'light', providers: ['anthropic'], weights });

    expect(namesOf({ rows: heavy.providers[0]?.current ?? [] })).not.toContain('Opus 5.5');
    const moved = light.providers[0]?.current.find((row) => row.key === 'opus-5.5');
    expect(moved?.isMoved).toBe(true);
    expect(moved?.weight).toBe('light');
  });

  it('flags a model that only thinks so the page can say it', () => {
    const heavy = columnOf({ weight: 'heavy', providers: ['anthropic'] });
    const fable = heavy.providers[0]?.current.find((row) => row.key === 'fable-5.2');

    expect(fable?.isThinker).toBe(true);
  });

  it('shows only the providers it is given', () => {
    const heavy = columnOf({ weight: 'heavy', providers: ['codex'] });

    expect(heavy.providers.map((entry) => entry.provider)).toEqual(['codex']);
  });
});

describe('the room line of a column', () => {
  it('counts models with room on On providers and models on Backup providers', () => {
    const column = columnOf({
      weight: 'heavy',
      standing: {
        anthropic: ON,
        codex: { state: 'backup', isAtLimit: false },
      },
    });

    expect(column.roomCount).toBe(
      column.providers.find((entry) => entry.provider === 'anthropic')?.onCount,
    );
    expect(column.backupCount).toBe(
      column.providers.find((entry) => entry.provider === 'codex')?.onCount,
    );
    expect(roomLineOf({ column })).toBe(
      `${column.roomCount} of ${column.onCount} on have room, ${column.backupCount} backup`,
    );
  });

  it('gives no room to a provider at its limit or turned off', () => {
    const column = columnOf({
      weight: 'heavy',
      standing: {
        anthropic: { state: 'on', isAtLimit: true },
        codex: { state: 'off', isAtLimit: false },
      },
    });

    expect(column.roomCount).toBe(0);
    expect(column.backupCount).toBe(0);
  });

  it('says so when no model is on', () => {
    expect(roomLineOf({ column: { onCount: 0, roomCount: 0, backupCount: 0 } })).toBe(
      'No model is on',
    );
  });

  it('never writes an effort range such as low to max', () => {
    const column = columnOf({ weight: 'standard' });

    expect(roomLineOf({ column })).not.toMatch(/low to/i);
  });
});
