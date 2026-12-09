// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { SHORTCUT_COLUMNS, groupWhere, shortcutRows, shortcutRowsMatching } from './shortcutRows';

type QueryParams = {
  readonly query: string;
};

describe('shortcutRows', () => {
  it('folds the nine workspace digits into one row after the switcher', () => {
    expect(shortcutRows({ group: 'workspaces' })).toEqual([
      {
        key: 'workspace.switcher',
        label: 'Switch workspace',
        first: 'workspace.switcher',
        last: 'workspace.switcher',
        where: 'With a workspace open',
      },
      {
        key: 'workspace-digit',
        label: 'Go to workspace 1 to 9',
        first: 'workspace.1',
        last: 'workspace.9',
        where: null,
      },
      {
        key: 'home.newWorkspace',
        label: 'New workspace',
        first: 'home.newWorkspace',
        last: 'home.newWorkspace',
        where: 'On Workspaces, where no workspace is open',
      },
    ]);
  });

  it('keeps the pull request digit and leaves the provider lists without a key', () => {
    const labels = shortcutRows({ group: 'views' }).map((row) => row.label);

    expect(labels).toContain('Pull request');
    expect(labels).not.toContain('Linear');
    expect(labels).not.toContain('Slack threads');
  });

  it('lists the diff keys under their own group', () => {
    expect(shortcutRows({ group: 'diff' }).map((row) => row.first)).toEqual([
      'diff.fileDown',
      'diff.fileUp',
      'diff.closeFolder',
      'diff.openFolder',
      'diff.markViewed',
      'diff.nextUnviewed',
      'diff.focusTree',
      'diff.focusFilter',
    ]);
  });

  it('puts the list keys on their own group with one shared place', () => {
    expect(shortcutRows({ group: 'lists' }).map((row) => row.first)).toEqual([
      'list.next',
      'list.previous',
      'list.open',
      'list.openInTool',
      'list.reply',
      'list.star',
      'list.dismiss',
      'list.search',
    ]);
    expect(groupWhere({ group: 'lists' })).toBe('In the Tasks and Notifications lists');
  });

  it('lists the selection keys under their own group with one shared place', () => {
    expect(shortcutRows({ group: 'selection' }).map((row) => row.first)).toEqual([
      'selection.toggle',
      'selection.all',
      'selection.clear',
      'selection.delete',
    ]);
    expect(groupWhere({ group: 'selection' })).toBe('In a list with checkboxes');
  });

  it('says where a conditional key works, on its row', () => {
    const rows = shortcutRows({ group: 'session' });

    expect(rows.find((row) => row.first === 'terminal.newTab')?.where).toBe('In the terminal');
    expect(rows.find((row) => row.first === 'session.model')?.where).toBe(
      'Where a chat composer is open',
    );
    expect(rows.find((row) => row.first === 'session.archive')?.where).toBeNull();
    expect(groupWhere({ group: 'session' })).toBeNull();
  });

  it('narrows a group to the rows whose label, place or keys match the query', () => {
    const idsOf = ({ query }: QueryParams): ReadonlyArray<string> =>
      shortcutRowsMatching({ group: 'session', query }).map((row) => row.first);

    expect(idsOf({ query: 'archive' })).toEqual(['session.archive']);
    expect(idsOf({ query: '  ' })).toEqual(
      shortcutRows({ group: 'session' }).map((row) => row.first),
    );
    expect(idsOf({ query: 'composer' })).toContain('session.model');
    expect(idsOf({ query: 'nothing like this' })).toEqual([]);
  });

  it('lays every group out exactly once across the columns', () => {
    const groups = SHORTCUT_COLUMNS.flat();
    const registered = new Set(Object.values(SHORTCUTS).map((entry) => entry.group));

    expect(new Set(groups).size).toBe(groups.length);
    expect(new Set(groups)).toEqual(registered);
  });

  it('shows the Terminal key on one row of its own', () => {
    const terminalRows = SHORTCUT_COLUMNS.flat()
      .flatMap((group) => shortcutRows({ group }))
      .filter((row) => row.label === SHORTCUTS['terminal.studio'].label);

    expect(terminalRows.map((row) => row.first)).toEqual(['terminal.studio']);
  });

  it('shows the nine place chords as one row in Navigate', () => {
    const row = shortcutRows({ group: 'navigate' }).find((entry) => entry.key === 'place-digit');

    expect(row?.first).toBe('place.1');
    expect(row?.last).toBe('place.9');
    expect(row?.label).toBe('Go to place 1 to 9, in rail order');
  });
});
