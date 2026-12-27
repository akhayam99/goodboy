// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { AnyVoiceCommand } from '../../../../commands/voiceCommand';
import { QuestionAnswers } from './QuestionAnswers';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

const onAnswer = vi.fn();

const enterOnTheFirst = async (): Promise<void> => {
  render(
    <QuestionAnswers
      answers={['Only the total', 'Each line']}
      recommended=""
      picked={['Only the total']}
      hasOwnText={false}
      onPick={vi.fn()}
      onAnswer={onAnswer}
    />,
  );
  const group = screen.getByRole('group', { name: 'Pick one or more answers' });
  act(() => group.querySelector<HTMLElement>('button')?.focus());
  expect(group.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard('{Enter}');
};

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../../commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  onAnswer.mockClear();
});

afterEach(cleanup);

describe('Enter on a question that takes more than one answer', () => {
  it('sends the picked answers', async () => {
    await enterOnTheFirst();

    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it('sends nothing while Fido asks', async () => {
    await act(async () => {
      await store.getState().startPlan({
        utterance: 'open the session',
        source: 'voice',
        steps: [{ commandId: 'session.open', args: { session: 'that session' } }],
        ports: {
          ...voiceTestKit({ store, extra: commandMap }).ports,
          resolveArgs: async () => ({
            kind: 'clarify',
            argName: 'session',
            question: 'Which session?',
            candidates: [
              { label: 'Payment rounding', value: 'session-one', detail: null },
              { label: 'Audit log', value: 'session-two', detail: null },
            ],
          }),
        },
      });
    });
    expect(store.getState().voicePlan?.status).toBe('needs');

    await enterOnTheFirst();

    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('sends nothing from behind an open overlay', async () => {
    render(<div role="dialog" aria-label="Workspace" />);

    await enterOnTheFirst();

    expect(onAnswer).not.toHaveBeenCalled();
  });
});
