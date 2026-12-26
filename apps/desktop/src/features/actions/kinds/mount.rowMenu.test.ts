// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { MenuEntry, MenuItemEntry } from '@goodboy/ui';
import { MOUNT_ROW_STATES } from '../../../__tests__/helpers/rowMenuStates';
import { resolveActions } from '../resolveActions';
import { toMenuEntries } from '../toMenuEntries';
import type { ActionEnv } from '../types';
import type { MountFacts } from './mountFacts';
import { MOUNT_KIND } from './mount';

type StateParams = {
  readonly state: string;
};

type FactsParams = {
  readonly facts: MountFacts;
};

type LabelParams = {
  readonly entries: ReadonlyArray<MenuEntry>;
  readonly label: string;
};

const env: ActionEnv = {
  getState: () => {
    throw new Error('not used');
  },
  showToast: () => undefined,
  copyText: async () => undefined,
  origin: 'overflow',
  anchorKey: null,
  viewing: null,
};

const factsOf = ({ state }: StateParams): MountFacts => {
  const found = MOUNT_ROW_STATES.find(([name]) => name === state)?.[1];
  if (found === undefined) {
    throw new Error(`no mount state ${state}`);
  }
  return found;
};

const menuOf = ({ facts }: FactsParams): ReadonlyArray<MenuEntry> =>
  toMenuEntries({
    actions: resolveActions({ definitions: MOUNT_KIND.actions, facts }),
    env,
    run: vi.fn(async () => undefined),
  });

const labelsOf = ({ entries }: Omit<LabelParams, 'label'>): ReadonlyArray<string> =>
  entries.flatMap((entry) => (entry.kind === 'item' ? [entry.label] : []));

const itemOf = ({ entries, label }: LabelParams): MenuItemEntry => {
  const found = entries.find(
    (entry): entry is MenuItemEntry => entry.kind === 'item' && entry.label === label,
  );
  if (found === undefined) {
    throw new Error(`no row ${label}`);
  }
  return found;
};

describe('the list of a branch is explicit per state', () => {
  it('open: the pull request, editor, terminal, two copies and Close branch', () => {
    expect(
      labelsOf({ entries: menuOf({ facts: factsOf({ state: 'PR open, 3 to resolve' }) }) }),
    ).toEqual([
      'Open PR #318',
      'Open in editor',
      'Open in Terminal',
      'Copy branch name',
      'Copy path',
      'Close branch',
    ]);
  });

  it('merged: the same rows, and one verb at the end, never Close branch beside it', () => {
    expect(labelsOf({ entries: menuOf({ facts: factsOf({ state: 'Merged' }) }) })).toEqual([
      'Open PR #318',
      'Open in editor',
      'Open in Terminal',
      'Copy branch name',
      'Copy path',
      'Delete folder and branch…',
    ]);
  });

  it('closed: Reopen, two copies and Remove from session', () => {
    expect(
      labelsOf({
        entries: menuOf({ facts: factsOf({ state: 'Worktree closed, files kept' }) }),
      }),
    ).toEqual(['Reopen', 'Copy branch name', 'Copy path', 'Remove from session']);
  });

  it('gone and closed: one Remove from session, not two', () => {
    const facts = {
      ...factsOf({ state: 'Worktree closed, files kept' }),
      isBranchGone: true,
      canRestoreBranch: true,
    };

    expect(labelsOf({ entries: menuOf({ facts }) })).toEqual([
      'Reopen branch',
      'Copy branch name',
      'Copy path',
      'Remove from session',
    ]);
  });
});

describe('Delete folder and branch', () => {
  it('confirms with what goes and stays, and offers Close branch instead', () => {
    const entries = menuOf({ facts: factsOf({ state: 'Merged' }) });
    const confirm = itemOf({ entries, label: 'Delete folder and branch…' }).confirm;

    expect(confirm?.description).toBe(
      'Your after-merge setting decides about the branch on origin.',
    );
    expect(confirm?.confirmLabel).toBe('Delete folder and branch');
    expect(confirm?.alt?.label).toBe('Close branch');
    expect(confirm?.notes).toEqual(['Close branch keeps the local branch and removes the folder.']);
  });

  it('counts the files that are not committed', () => {
    const facts = { ...factsOf({ state: 'Merged' }), dirty: 3 };
    const confirm = itemOf({
      entries: menuOf({ facts }),
      label: 'Delete folder and branch…',
    }).confirm;

    expect(confirm?.notes?.[0]).toBe(
      '3 files are not committed in its folder. Delete stops and keeps them.',
    );
  });

  it('says Closing… while Close branch works', () => {
    const close = resolveActions({
      definitions: MOUNT_KIND.actions,
      facts: factsOf({ state: 'PR open, 3 to resolve' }),
    }).find((action) => action.id === 'mount.close');

    expect(close?.pendingLabel).toBe('Closing…');
  });
});

describe('Merge order', () => {
  it('stays out of the row menu and in Search or run', () => {
    const facts = { ...factsOf({ state: 'PR open, 3 to resolve' }), overlapCount: 2 };
    const order = resolveActions({ definitions: MOUNT_KIND.actions, facts }).find(
      (action) => action.id === 'mount.mergeOrder',
    );

    expect(labelsOf({ entries: menuOf({ facts }) })).not.toContain('Merge order (2)');
    expect(order).toMatchObject({ label: 'Merge order (2)', placement: 'palette' });
  });
});
