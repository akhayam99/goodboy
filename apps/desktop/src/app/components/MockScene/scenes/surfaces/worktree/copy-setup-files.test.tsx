// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { clearMocks } from '@tauri-apps/api/mocks';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { COPY_SETUP_FILES_SCENES } from './copy-setup-files';

const WAIT = { timeout: 5_000 };

type ShowParams = {
  readonly id: string;
};

const show = ({ id }: ShowParams): void => {
  const Scene = COPY_SETUP_FILES_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  render(<Scene />);
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  clearMocks();
});

describe('the copy setup files scenes', () => {
  it('lists the action in the menu of a branch with an open pull request', async () => {
    show({ id: 'copy-setup-files-menu' });

    await screen.findByRole('menuitem', { name: /^Copy setup files/ }, WAIT);
  });

  it('tells in one line what was copied', async () => {
    show({ id: 'copy-setup-files-done' });

    await screen.findByText(
      /^Copied \.env\.local into payments-api\/.+\. 1 file was already there\.$/,
      undefined,
      WAIT,
    );
  });
});
