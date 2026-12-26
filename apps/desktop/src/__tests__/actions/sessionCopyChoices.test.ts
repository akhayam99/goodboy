// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { bindTarget } from '../../features/actions/registry';
import type { ActionEnv, ObjectTarget } from '../../features/actions/types';
import { SESSION, mountFixture, seedActionState } from '../helpers/actionFixtures';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const TARGET: ObjectTarget = { kind: 'session', sessionId: SESSION };
const FIRST = mountFixture();
const SECOND = {
  ...mountFixture(),
  mountName: 'notify-relay',
  branch: 'hl/payout-webhook',
  worktreePath: '/worktrees/notify-relay',
};

type IdParams = {
  readonly id: string;
};

const choicesOf = ({ id }: IdParams): ReadonlyArray<string> =>
  (
    bindTarget({ state: useAppStore.getState(), target: TARGET })
      ?.resolve()
      .find((action) => action.id === id)?.choices ?? []
  ).map((choice) => choice.label);

describe('a session verb that needs one branch', () => {
  it.each(['session.copyBranch', 'session.editor', 'session.terminalApp'])(
    '%s runs at once with one branch, and asks which with two',
    (id) => {
      seedActionState({ useAppStore, seed: { mounts: [FIRST], branch: FIRST.branch } });
      expect(choicesOf({ id })).toEqual([]);

      seedActionState({ useAppStore, seed: { mounts: [FIRST, SECOND], branch: FIRST.branch } });
      expect(choicesOf({ id })).toEqual([
        `${FIRST.mountName} · ${FIRST.branch}`,
        'notify-relay · hl/payout-webhook',
      ]);
    },
  );

  it('copies the branch that was picked', async () => {
    seedActionState({ useAppStore, seed: { mounts: [FIRST, SECOND], branch: FIRST.branch } });
    const copyText = vi.fn(async () => undefined);
    const env: ActionEnv = {
      getState: () => useAppStore.getState(),
      showToast: () => undefined,
      copyText,
      origin: 'palette',
      anchorKey: null,
      viewing: null,
    };

    await bindTarget({ state: useAppStore.getState(), target: TARGET })?.run({
      actionId: 'session.copyBranch',
      env,
      choice: 'hl/payout-webhook',
    });

    expect(copyText).toHaveBeenCalledWith({ text: 'hl/payout-webhook' });
  });
});
