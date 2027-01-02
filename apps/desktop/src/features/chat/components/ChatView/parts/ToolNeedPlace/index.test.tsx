// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { DecisionListContext } from '../../../../../decisions/decisionListContext';
import { ToolNeedDock } from '../ToolNeedDock';

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const TITLE = "Linear isn't connected here";

type ChatParams = {
  readonly count: number;
};

let useAppStore: StoryStore;
let slot: HTMLElement;

const chatOf = ({ count }: ChatParams) => (
  <DecisionListContext.Provider value={{ openId: null, count, choose: vi.fn() }}>
    <ToolNeedDock sessionId={SESSION} slot={slot} />
  </DecisionListContext.Provider>
);

const missLinear = (): void =>
  act(() =>
    useAppStore.getState().addToolNeed({
      sessionId: SESSION,
      need: { tool: 'linear', workspaceId: HARBORLINE, isReading: true, ids: ['need-1'] },
    }),
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  slot = document.createElement('div');
  document.body.append(slot);
});

afterEach(() => {
  cleanup();
  slot.remove();
});

describe('the card of a missing tool beside an open ask', () => {
  it('comes under the ask, in the chat, and stays there once you answered', () => {
    const { rerender } = render(chatOf({ count: 1 }));
    missLinear();
    const title = screen.getByText(TITLE);
    expect(slot.contains(title)).toBe(true);

    rerender(chatOf({ count: 0 }));
    expect(screen.getByText(TITLE)).toBe(title);
  });

  it('sits above the message box when nothing asks, and stays there when an ask opens', () => {
    const { rerender } = render(chatOf({ count: 0 }));
    missLinear();
    const title = screen.getByText(TITLE);
    expect(slot.contains(title)).toBe(false);

    rerender(chatOf({ count: 1 }));
    expect(screen.getByText(TITLE)).toBe(title);
  });
});
