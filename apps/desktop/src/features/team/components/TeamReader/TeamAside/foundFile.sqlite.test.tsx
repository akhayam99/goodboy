// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryProject,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { teamThreadKeyOf } from '../../../../../store/slices/team/teamThreadKeyOf';
import { mailCheckOfferOf } from '../../../../mail/work/mailCheckOfferOf';
import { CODE_FINDINGS } from '../../../../mail/work/testing/CODE_FINDINGS';
import { registerChatBackend } from '../../../../workspace-chat/activeChatBackend';
import { tauriChatBackend } from '../../../../workspace-chat/tauriChatBackend';
import { checkThreadInCode } from '../../../work/checkThreadInCode';
import { newThreadTurn } from '../../../work/newThreadTurn';
import { TeamAsideTurn } from './TeamAsideTurn';

const ROOT = '/repo/ledger-core';
const opened = vi.fn();
const nothing = () => undefined;

let useAppStore: StoryStore;
let workspaceId = nextWorkspaceId();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  opened.mockReset();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  const project = buildStoryProject({
    id: nextProjectId(),
    workspaceId,
    name: 'ledger-core',
    rootPath: ROOT,
  });
  await insertProject({ db: storySqlite(), project });
  useAppStore.setState({
    currentWorkspaceId: workspaceId,
    projects: [project],
    sessions: [],
    detectedEditors: [{ binary: 'code', label: 'VS Code' }],
    ...connectedAnthropicState(),
  });
  stubStoryInvoke({ chat_attachments_remove: undefined, explore_open: opened });
});

afterEach(() => {
  cleanup();
  registerChatBackend({ backend: tauriChatBackend });
});

it.each(CODE_FINDINGS)('opens the file at its line: $text', async ({ text, place, line }) => {
  registerChatBackend({
    backend: {
      ...tauriChatBackend,
      runTurn: async ({ onText }) => {
        onText(`I looked.\n\nAnswer: ${text}`);
        return { status: 'done' };
      },
    },
  });
  const chat = { workspaceId, channelId: 'C1', threadTs: '1.000000' };
  const check = mailCheckOfferOf({ account: 'Look for how a refund is rounded.' });
  const asked = newThreadTurn({ id: 'one', question: 'Is this bug real?' });
  useAppStore.getState().beginTeamTurn({ ...chat, turn: asked });
  useAppStore.getState().settleTeamTurn({ ...chat, turn: { ...asked, status: 'done', check } });

  await checkThreadInCode({ ...chat, turnId: 'one' });
  const turn = useAppStore.getState().teamChats[teamThreadKeyOf(chat)]?.[0] ?? asked;
  render(
    <TeamAsideTurn
      workspaceId={workspaceId}
      turn={turn}
      canDraft
      canRetry
      onRetry={nothing}
      onStop={nothing}
      onCheck={nothing}
      onStopCheck={nothing}
      onDraft={nothing}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: `Open ${place}:${line}` }));

  await waitFor(() => expect(opened).toHaveBeenCalledTimes(1));
  expect(opened.mock.calls[0]?.[0]).toMatchObject({
    sessionDir: ROOT,
    relPath: place.replace('ledger-core/', ''),
    line,
  });
});
