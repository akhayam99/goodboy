// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { PICK_LEAD_COPY } from '../../browser/pickLeadCopy';
import { dictateInto } from '../../voice/testing/dictateInto';
import { PickToLeadField } from './PickToLeadField';

const session = aSession({ goal: 'Fix the payout page of Harborline' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({ sessions: [session] });
});

afterEach(cleanup);

describe('a picked element sent to the Lead with a dictated note', () => {
  it('waits for the last words, by Enter and by Send, and is added once', () => {
    const add = vi.fn();
    render(
      <ToastProvider>
        <PickToLeadField
          session={session}
          pick={{ head: 'Payout table', isAdding: false, add, leave: vi.fn() }}
        />
      </ToastProvider>,
    );
    const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: PICK_LEAD_COPY.label });
    const said = dictateInto({ element: box });
    said.hear({ words: 'Make this' });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(add).not.toHaveBeenCalled();
    screen.getByText('Waiting for the last words');
    said.hear({ words: 'Make this sort by date', isFinal: true });

    expect(add).toHaveBeenCalledTimes(1);
    expect(box.value).toBe('Make this sort by date');
  });
});
