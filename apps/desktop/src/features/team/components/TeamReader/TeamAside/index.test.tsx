// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { newThreadTurn } from '../../../work/newThreadTurn';
import type { TeamChatTurn } from '../../../work/teamChatTypes';
import type { LookSource } from '../../../work/threadLookTypes';
import { TeamAsideTurn } from './TeamAsideTurn';

const THREAD: LookSource = {
  key: 'here',
  label: 'This thread',
  read: 'whole',
  place: null,
  replaces: [],
};
const BUGS: LookSource = {
  ...THREAD,
  key: 'thread:th1',
  label: '#bugs',
  place: { kind: 'thread', channelId: 'C2', threadTs: '1' },
};
const LINEAR: LookSource = { ...THREAD, key: 'tracker:linear', label: 'Linear', read: 'none' };

const show = (change: Partial<TeamChatTurn>) =>
  render(
    <TeamAsideTurn
      workspaceId={nextWorkspaceId()}
      turn={{ ...newThreadTurn({ id: 'one', question: 'Is this bug real?' }), ...change }}
      canDraft
      canRetry
      onRetry={() => undefined}
      onStop={() => undefined}
      onCheck={() => undefined}
      onStopCheck={() => undefined}
      onDraft={() => undefined}
    />,
  );

afterEach(cleanup);

it('keeps what was read and its cost under a question that failed', () => {
  show({
    status: 'failed',
    error: 'No answer came in time. Try again.',
    sources: [THREAD, BUGS],
    readers: [{ providerId: 'anthropic', label: 'Claude' }],
    spend: { usd: 0.03, tokens: 900 },
  });

  const text = screen.getByRole('listitem').textContent;
  expect(text).toContain('No answer came in time. Try again.');
  expect(text).toMatch(/This thread, #bugs\s· Claude\s· \$0\.03/);
});

it('says nothing was read under a question that failed at once', () => {
  show({ status: 'failed', error: 'No provider gave a usable answer. Try again.' });

  expect(screen.getByRole('listitem').textContent).not.toContain('This thread');
});

it('keeps the comma on the line of the name it follows', () => {
  const last = { ...BUGS, key: 'thread:th2', label: '#payments-api' };
  show({ status: 'done', answer: 'Yes.', sources: [THREAD, BUGS, LINEAR, last] });

  const [link] = screen.getAllByRole('button', { name: 'Open #bugs' });
  expect(link?.parentElement?.textContent).toBe('#bugs,');
  expect(screen.getByRole('listitem').textContent).toContain(
    'This thread, #bugs, Linear not read, #payments-api',
  );
});
