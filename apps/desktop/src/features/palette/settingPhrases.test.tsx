// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { ToastProvider } from '../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { REPLY_VOICE_ROW } from '../settings/replyVoiceRow';
import { SETTING_ROWS } from '../settings/settingRows';
import { aReplyVoice } from '../voice/testing/aReplyVoice';
import { EMPTY_FRECENCY } from './frecency';
import { useCommandEntries } from './hooks/useCommandEntries';
import { rankCandidates } from './rank';

const FIRST_ROWS = 6;

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Round totals' });

const row = (key: string): string => `setting:row:${key}`;

const PHRASES: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
  ['dark mode', [row('theme')]],
  ['notifications off', [row('away-banner'), row('dock-badge')]],
  ['ask me before', [row('stops-for-ok'), row('permission-rules')]],
  ['stop asking', [row('stops-for-ok'), row('default-permission-mode')]],
  ['full access', [row('default-permission-mode')]],
  ['read only', [row('default-permission-mode')]],
  ['auto merge', [row('merging')]],
  ['merge when green', [row('merging')]],
  ['money', [row('spend-limit')]],
  ['budget', [row('spend-limit')]],
  ['cost', [row('spend-limit')]],
  ['how much can it spend', [row('spend-limit')]],
  ['which model', [row('models-by-weight'), row('lead-model'), row('new-chats')]],
  ['use opus', [row('models-by-weight'), row('lead-model')]],
  ['fallback', [row('provider-order')]],
  ['api key', ['goto:connections']],
  ['sign in', ['goto:connections']],
  ['log in to github', ['connection:tool:github']],
  ['language', [row('preferred-language'), row('speech-language')]],
  ['answer in italian', [row('preferred-language')]],
  ['shorter answers', [row('reply-length')]],
  ['too long', [row('reply-length')]],
  ['commit style', [row('commit-style')]],
  ['branch name', [row('branch-name')]],
  ['delete branch after merge', [row('after-merge')]],
  ['disk space', [row('suggest-cleanup'), row('search-index')]],
  ['old worktrees', [row('suggest-cleanup')]],
  ['vs code', [row('open-editor')]],
  ['open in cursor', [row('open-editor')]],
  ['signature', [row('attribution')]],
  ['written by goodboy', [row('attribution')]],
  ['my name', [row('profile-name')]],
  ['instructions', [row('instructions')]],
  ['voice', [row('speech-language'), row(REPLY_VOICE_ROW), 'setting:app:voice']],
  ['microphone', [row('speech-language')]],
  ['transcribe calls', [row('call-chip')]],
  ['read aloud', [row(REPLY_VOICE_ROW)]],
  ['shortcuts', ['help:shortcuts', 'setting:app:shortcuts']],
  ['backup', [row('backup-export'), 'setting:app:backup']],
  ['update', [row('background-download'), 'setting:app:backup']],
  ['reopen last workspace', [row('reopen-last')]],
  ['git push', [row('stops-for-ok')]],
  ['stop pushing', [row('stops-for-ok')]],
  ['forbid', [row('permission-rules')]],
  ['security findings', [row('secrets-in-scripts')]],
  ['mailbox', ['goto:connections']],
  ['trust repository', [row('trusted-repositories')]],
  ['start over', [row('delete-all-data')]],
];

let useAppStore: StoryStore;

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
    currentSessionId: SESSION.id,
    voiceReplyVoices: {
      isSupported: true,
      voices: [aReplyVoice({ language: 'en', state: 'ready' })],
    },
  });
});

afterEach(cleanup);

describe('the words people type to reach a setting', () => {
  it('finds the right row in the first six for every phrase', () => {
    const { result } = renderHook(() => useCommandEntries(), { wrapper });

    const missed = PHRASES.flatMap(([query, wanted]) => {
      const shown = rankCandidates({
        items: result.current,
        query,
        frecency: EMPTY_FRECENCY,
        now: 0,
        limit: FIRST_ROWS,
      }).map(({ item }) => item.key);
      return wanted.some((key) => shown.includes(key)) ? [] : [`${query}: ${shown.join(', ')}`];
    });

    expect(PHRASES).toHaveLength(48);
    expect(missed).toEqual([]);
  });

  it.each(['git push', 'stop pushing'])(
    'puts who pushes in a run before the rules of the agents for "%s"',
    (query) => {
      const { result } = renderHook(() => useCommandEntries(), { wrapper });
      const keys = rankCandidates({
        items: result.current,
        query,
        frecency: EMPTY_FRECENCY,
        now: 0,
        limit: FIRST_ROWS,
      }).map(({ item }) => item.key);

      expect(keys[0]).toBe(row('stops-for-ok'));
      expect(keys).toContain(row('permission-rules'));
    },
  );

  it('gives every setting words of its own', () => {
    expect(SETTING_ROWS.filter((entry) => entry.words.length === 0).map(({ key }) => key)).toEqual(
      [],
    );
  });
});
