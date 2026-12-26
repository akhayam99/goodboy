// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { agentPlace } from '../../../../store/slices/navigation/place';
import type { SendTurnResult } from '../../../../store/slices/turn/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../test/queueOnlyInvoke';
import { P10ChildComposerScene } from '../../../../app/components/MockScene/scenes/u36/P10ChildComposerScene';
import {
  AUTO_ROOT_ID,
  AUTO_SESSION,
  IMPLEMENTER_ID,
} from '../../../../app/components/MockScene/scenes/u24/autoSceneSeed';

const WAIT = { timeout: 15_000 };
const URL_ONE = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const SINCE = brandId<IsoDateTime>({ value: '2026-10-13T12:09:16.000Z' });
const IDLE_RESULT: SendTurnResult = { blockedOverBudget: false };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const mountScene = async () => {
  render(
    <ToastProvider>
      <P10ChildComposerScene theme="light" />
    </ToastProvider>,
  );
  return screen.findByPlaceholderText('Message Implementer', undefined, WAIT);
};

const linkDesign = () => {
  act(() => {
    store.setState((state) => ({
      sessionSlots: {
        ...state.sessionSlots,
        [AUTO_SESSION.id]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }],
      },
    }));
  });
};

describe('the composer and a linked Figma design', () => {
  it('offers Add Figma design in the + menu of the session composer', async () => {
    await mountScene();
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    screen.getByRole('menuitem', { name: 'Add Figma design' });
  });

  it('offers it in the Lead composer too', async () => {
    await mountScene();
    act(() => {
      store
        .getState()
        .navigate({ to: agentPlace({ sessionId: AUTO_SESSION.id, agentId: AUTO_ROOT_ID }) });
    });
    await screen.findByPlaceholderText('Message the Lead', undefined, WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    screen.getByRole('menuitem', { name: 'Add Figma design' });
  });

  it('shows the chip in the composer and keeps it after a message is sent', async () => {
    const sent = vi.fn<ReturnType<StoryStore['getState']>['sendTurn']>(async () => IDLE_RESULT);
    store.setState({ sendTurn: sent });
    await mountScene();
    act(() => {
      store.setState((state) => ({
        agentTurnState: {
          ...state.agentTurnState,
          [IMPLEMENTER_ID]: { kind: 'idle', lastActivityAt: SINCE },
        },
      }));
    });
    expect(screen.queryByTestId('figma-design-chip')).toBeNull();
    linkDesign();
    await screen.findByTestId('figma-design-chip');

    const send = (await screen.findAllByRole('button', { name: 'Send' })).find(
      (button) => button instanceof HTMLButtonElement && !button.disabled,
    );
    if (send === undefined) {
      throw new Error('no enabled send button');
    }
    await userEvent.click(send);

    await waitFor(() => expect(sent).toHaveBeenCalled());
    screen.getByTestId('figma-design-chip');
    expect(store.getState().sessionSlots[AUTO_SESSION.id]).toEqual([
      { key: 'figma_frame', value: URL_ONE, enabled: true },
    ]);
  });
});
