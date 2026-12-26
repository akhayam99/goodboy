// @vitest-environment happy-dom

type Handler = (event: { readonly payload: unknown }) => void;

const bus = vi.hoisted(() => ({ handlers: new Map<string, Handler>() }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (event: string, handler: Handler) => {
    bus.handlers.set(event, handler);
    return () => bus.handlers.delete(event);
  }),
}));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { listenToolNeeds } from '../listenToolNeeds';
import { ToolNeedCard } from './index';

const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'northwind' });
const SESSION = brandId<SessionId>({ value: 'session-1' });
const OTHER_SESSION = brandId<SessionId>({ value: 'session-2' });

const PROOF = {
  viewer: {
    id: 'u1',
    name: 'Robin Hale',
    email: 'robin@harborline.dev',
    organization: { urlKey: 'harborline', name: 'Harborline' },
  },
  issues: [],
};

type NeedParams = {
  readonly id: string;
  readonly sessionId?: SessionId;
  readonly workspaceId?: WorkspaceId;
  readonly isReading?: boolean;
};

let useAppStore: StoryStore;

const ask = ({
  id,
  sessionId = SESSION,
  workspaceId = HARBORLINE,
  isReading = true,
}: NeedParams): void =>
  act(() =>
    bus.handlers.get('query-bridge://tool-need')?.({
      payload: { id, runId: 'run-1', sessionId, workspaceId, tool: 'linear', isReading },
    }),
  );

const settledIds = ({ ids }: { readonly ids: ReadonlyArray<string> }) => ids;

const settle = (ids: ReadonlyArray<string>): void =>
  act(() => bus.handlers.get('query-bridge://tool-need-settled')?.({ payload: { ids } }));

const answers = () =>
  storySpies.tauriInvoke.mock.calls
    .filter(([command]) => command === 'tool_need_answer')
    .map(([, payload]) => payload);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: HARBORLINE, name: 'Harborline' }),
  });
  stubStoryInvoke({ linear_key_proof: PROOF, linear_connect: null, tool_need_answer: settledIds });
  vi.stubGlobal('__TAURI_INTERNALS__', {});
  await listenToolNeeds();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the card for a tool that an agent misses', () => {
  it('shows one card for several agents, and answers all of them when Linear is saved', async () => {
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    ask({ id: 'need-2' });
    ask({ id: 'need-3', sessionId: OTHER_SESSION, workspaceId: NORTHWIND });

    expect(screen.getAllByText("Linear isn't connected here")).toHaveLength(1);
    screen.getByText('An agent waits to read from it, and goes on by itself.');
    fireEvent.click(screen.getByRole('button', { name: 'Connect Linear' }));
    fireEvent.paste(screen.getByRole('region', { name: 'Connect Linear' }), {
      clipboardData: { getData: () => 'stand-in-key' },
    });
    await screen.findByText('Checked and saved');

    await waitFor(() =>
      expect(answers()).toEqual([
        { sessionId: SESSION, tool: 'linear', ids: ['need-1', 'need-2'], isConnected: true },
      ]),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close Linear' }));
    expect(useAppStore.getState().toolNeeds[SESSION]).toBeUndefined();
    expect(useAppStore.getState().toolNeeds[OTHER_SESSION]).toHaveLength(1);
  });

  it('lets the agent go on without it, and every window drops the card', async () => {
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Go on without it' }));

    await waitFor(() => expect(screen.queryByText("Linear isn't connected here")).toBeNull());
    expect(answers()).toEqual([
      { sessionId: SESSION, tool: 'linear', ids: ['need-1'], isConnected: false },
    ]);

    ask({ id: 'need-4' });
    screen.getByText("Linear isn't connected here");
    act(() =>
      bus.handlers.get('query-bridge://tool-need-settled')?.({ payload: { ids: ['need-4'] } }),
    );
    expect(screen.queryByText("Linear isn't connected here")).toBeNull();
  });

  it('keeps the card with the reason when the answer does not leave', async () => {
    stubStoryInvoke({
      tool_need_answer: () => {
        throw new Error('the bridge is closed');
      },
    });
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Go on without it' }));

    await screen.findByText('the bridge is closed');
    screen.getByRole('button', { name: 'Connect Linear' });
  });

  it('keeps the answer that did not reach the agent, and Retry sends it without the key', async () => {
    let isClosed = true;
    stubStoryInvoke({
      linear_key_proof: PROOF,
      linear_connect: null,
      tool_need_answer: (args: { readonly ids: ReadonlyArray<string> }) => {
        if (isClosed) {
          throw new Error('the bridge is closed');
        }
        return args.ids;
      },
    });
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Connect Linear' }));
    fireEvent.paste(screen.getByRole('region', { name: 'Connect Linear' }), {
      clipboardData: { getData: () => 'stand-in-key' },
    });
    await screen.findByText('Checked and saved');
    fireEvent.click(screen.getByRole('button', { name: 'Close Linear' }));

    await screen.findByText("Linear is connected, but the agent didn't hear it");
    screen.getByText('the bridge is closed');
    isClosed = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(useAppStore.getState().toolNeeds[SESSION]).toBeUndefined());
    expect(answers()).toHaveLength(2);
    expect(
      storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'linear_connect'),
    ).toHaveLength(1);
  });

  it('drops only the reads that went on or ran out, by their id', () => {
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    ask({ id: 'need-2' });
    settle(['need-1', 'need-unknown']);
    expect(useAppStore.getState().toolNeeds[SESSION]?.[0]?.ids).toEqual(['need-2']);
    screen.getByText("Linear isn't connected here");

    settle(['need-2']);
    expect(screen.queryByText("Linear isn't connected here")).toBeNull();
  });

  it('never takes away the steps that the person is filling in', () => {
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Connect Linear' }));
    settle(['need-1']);

    screen.getByRole('region', { name: 'Connect Linear' });
    fireEvent.click(screen.getByRole('button', { name: 'Close Linear' }));
    expect(screen.queryByText("Linear isn't connected here")).toBeNull();
  });

  it('keeps a read that asked while the person was saying no to another', async () => {
    let decline: (ids: ReadonlyArray<string>) => void = () => undefined;
    stubStoryInvoke({
      tool_need_answer: () =>
        new Promise((resolve) => {
          decline = resolve;
        }),
    });
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Go on without it' }));
    ask({ id: 'need-2' });
    await act(async () => decline(['need-1']));

    expect(useAppStore.getState().toolNeeds[SESSION]?.[0]?.ids).toEqual(['need-2']);
    screen.getByText("Linear isn't connected here");
  });

  it('never promises to send by itself what an agent wanted to write', () => {
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1', isReading: false });
    screen.getByText('Nothing was sent. Ask the agent again after.');
  });

  it('answers at once when the tool was connected in the meantime', async () => {
    await useAppStore.getState().saveToolConnection({
      workspaceId: HARBORLINE,
      provider: 'linear',
      config: { workspaceUrlKey: 'harborline', viewerUserId: 'u1', viewerName: 'Robin Hale' },
      key: {
        kind: 'new',
        secret: 'stand-in-key',
        label: 'Robin Hale',
        account: 'harborline',
        replacesId: null,
      },
    });
    render(<ToolNeedCard sessionId={SESSION} />);
    ask({ id: 'need-1' });

    expect(screen.queryByText("Linear isn't connected here")).toBeNull();
    await waitFor(() => expect(answers()).toHaveLength(1));
  });
});
