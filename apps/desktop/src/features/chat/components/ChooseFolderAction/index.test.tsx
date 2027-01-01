// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aProject } from '@goodboy/types/testing';
import { brandId, type ProviderRunId } from '@goodboy/types';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { queuedRowsOf } from '../ChatInput/queuedRowsOf';
import { QueuedBubbles } from '../../queuedMessages/QueuedBubbles';
import { TranscriptErrorRow } from '../TranscriptCards/TranscriptErrorRow';
import { ChooseFolderAction } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());

const GONE = 'The folder of harborline is gone. Choose it again, then retry.';
const harborline = aProject({
  name: 'harborline',
  rootPath: '/tmp/Projects/harborline',
  kind: 'folder',
});
const twin = aProject({
  name: 'harborline',
  rootPath: '/tmp/Archive/harborline',
  kind: 'folder',
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  act(() => {
    useAppStore.setState({ projects: [harborline] });
  });
});

afterEach(cleanup);

const choose = () => screen.getByRole('button', { name: 'Choose folder' });

describe('ChooseFolderAction', () => {
  it('is drawn beside Retry when the folder of a turn is gone', async () => {
    const chooseProjectFolder = vi.fn(async () => 'moved' as const);
    act(() => {
      useAppStore.setState({ chooseProjectFolder });
    });
    render(
      <TranscriptErrorRow
        message={GONE}
        runId={brandId<ProviderRunId>({ value: 'run-boats' })}
        onRetry={() => undefined}
      />,
    );

    screen.getByRole('button', { name: 'Retry' });
    await act(async () => {
      fireEvent.click(choose());
    });

    expect(chooseProjectFolder).toHaveBeenCalledWith({ projectId: harborline.id });
  });

  it('is drawn on the kept message too', () => {
    const queued = {
      rows: queuedRowsOf({
        queue: [
          {
            id: 'row-boats',
            agentId: brandId({ value: 'agent-boats' }),
            content: 'Add the price of each boat',
            attachments: [],
            override: undefined,
            status: 'queued',
            createdAt: brandId({ value: '2026-12-27T10:00:00.000Z' }),
            hold: { reason: GONE },
          },
        ],
        view: null,
        isAgentStopped: false,
        nowMs: 0,
      }),
      failure: null,
      onEdit: vi.fn(),
      onRemove: vi.fn(),
      onSendNow: vi.fn(),
      onRetry: vi.fn(),
      onRaiseLimit: vi.fn(),
    };
    render(<QueuedBubbles queued={queued} canEdit retryLabel="Retry" />);

    choose();
    screen.getByRole('button', { name: 'Retry' });
  });

  it('says why when the folder cannot be chosen', async () => {
    const reportError = vi.fn(async () => undefined);
    const error = new Error('An agent is still working in this folder.');
    act(() => {
      useAppStore.setState({
        chooseProjectFolder: async () => Promise.reject(error),
        reportError,
      });
    });
    render(<ChooseFolderAction message={GONE} size="sm" variant="secondary" />);

    await act(async () => {
      fireEvent.click(choose());
    });

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't choose the folder", error }),
    );
  });

  it('draws nothing for another failure, or when two folders share the name', () => {
    render(<ChooseFolderAction message="The run stopped." size="sm" variant="secondary" />);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();

    act(() => {
      useAppStore.setState({ projects: [harborline, twin] });
    });
    render(<ChooseFolderAction message={GONE} size="sm" variant="secondary" />);
    expect(screen.queryByRole('button')).toBeNull();
    act(() => {
      useAppStore.setState({
        folderPresence: { [harborline.id]: 'present', [twin.id]: 'missing' },
      });
    });
    choose();
  });
});
