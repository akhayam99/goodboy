// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import type { ShortcutEntry, ShortcutId } from '../../../../shared/keyboard/registry';
import { SHORTCUT_DOMAINS } from './shortcutDomains';
import {
  SHORTCUT_COLUMNS,
  shortcutDomainRows,
  shortcutRows,
  shortcutRowsMatching,
} from './shortcutRows';

type IdParams = {
  readonly id: ShortcutId;
};

const familyOf = ({ id }: IdParams): string | undefined => {
  const entry: ShortcutEntry = SHORTCUTS[id];
  return entry.family;
};

const familyIdsOf = ({ id }: IdParams): ReadonlyArray<string> =>
  Object.entries(SHORTCUTS)
    .filter(([, entry]: [string, ShortcutEntry]) => entry.family === familyOf({ id }))
    .map(([key]) => key);

type QueryParams = {
  readonly query: string;
};

describe('shortcutRows', () => {
  it('folds the nine workspace digits into one row', () => {
    const rows = shortcutDomainRows({ domain: 'everywhere' });
    const row = rows.find((entry) => entry.key === 'workspace-digit');

    expect(row?.first).toBe('workspace.1');
    expect(row?.last).toBe('workspace.9');
    expect(row?.label).toBe('Go to workspace 1 to 9');
  });

  it('lists the nine places one by one under Go to a page', () => {
    expect(shortcutDomainRows({ domain: 'pages' }).map((row) => row.first)).toEqual(
      Object.keys(SHORTCUTS).filter((id) => id.startsWith('place.')),
    );
  });

  it('keeps the list keys with the selection and calendar keys', () => {
    const ids = shortcutDomainRows({ domain: 'lists' }).map((row) => row.first);

    expect(ids).toEqual(expect.arrayContaining(['list.next', 'selection.all', 'calendar.today']));
  });

  it('puts the diff keys with the review keys', () => {
    const ids = shortcutDomainRows({ domain: 'review' }).map((row) => row.first);

    expect(ids).toEqual(expect.arrayContaining(['review.next', 'diff.fileDown']));
  });

  it('says once on a row what else its combo does', () => {
    const row = shortcutDomainRows({ domain: 'sessions' }).find(
      (entry) => entry.first === 'session.new' || entry.first === 'overview.newHere',
    );

    expect(row?.also).toContain(SHORTCUTS['chat.newHere'].label);
    expect(row?.also).not.toContain(row?.label);
  });

  it('says on the terminal tab digits that the same keys go to a place', () => {
    const row = shortcutDomainRows({ domain: 'terminal' }).find(
      (entry) => entry.key === 'terminal-tab-digit',
    );

    expect(row?.also).toContain(SHORTCUTS['place.1'].label);
  });

  it('leaves a combo nobody else uses without an also line', () => {
    const row = shortcutDomainRows({ domain: 'everywhere' }).find(
      (entry) => entry.first === 'palette.open',
    );

    expect(row?.also).toEqual([]);
  });

  it('narrows a domain to the rows whose label or keys match the query', () => {
    const idsOf = ({ query }: QueryParams): ReadonlyArray<string> =>
      shortcutRowsMatching({ domain: 'sessions', query }).map((row) => row.first);

    expect(idsOf({ query: 'archive' })).toEqual(['session.archive']);
    expect(idsOf({ query: '  ' })).toEqual(
      shortcutDomainRows({ domain: 'sessions' }).map((row) => row.first),
    );
    expect(idsOf({ query: 'nothing like this' })).toEqual([]);
  });

  it('lays every domain out exactly once across the columns', () => {
    const domains = SHORTCUT_COLUMNS.flat();

    expect(new Set(domains).size).toBe(domains.length);
    expect(new Set(domains)).toEqual(new Set(SHORTCUT_DOMAINS.map((entry) => entry.domain)));
  });

  it('shows every registry action exactly once', () => {
    const shown = SHORTCUT_DOMAINS.flatMap(({ domain }) => shortcutDomainRows({ domain })).flatMap(
      (row) => (row.first === row.last ? [row.first] : familyIdsOf({ id: row.first })),
    );

    expect([...shown].sort()).toEqual([...Object.keys(SHORTCUTS)].sort());
  });

  it('still lists a group by its own keys for the guide', () => {
    expect(shortcutRows({ group: 'lists' }).map((row) => row.first)).toContain('list.next');
  });
});
