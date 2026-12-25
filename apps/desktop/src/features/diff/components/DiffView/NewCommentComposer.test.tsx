// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { NewCommentComposer } from './NewCommentComposer';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('NewCommentComposer', () => {
  it('tells a failed save in a notice when the box was closed meanwhile, and closes nothing else', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    let fail = (): void => undefined;
    const onSave = () =>
      new Promise<void>((_resolve, reject) => {
        fail = () => reject(new Error('The database is locked'));
      });
    const onClose = vi.fn();
    const { unmount } = render(
      <NewCommentComposer
        label="Comment on line 40"
        submitLabel="Add comment"
        onSave={onSave}
        onClose={onClose}
      />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Guard the residual' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
    unmount();
    await act(async () => fail());

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't save the comment" }),
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
