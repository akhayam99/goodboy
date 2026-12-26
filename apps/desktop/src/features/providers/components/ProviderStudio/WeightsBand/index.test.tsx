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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ProviderId, ProviderPolicy } from '@goodboy/types';
import { aWorkspace, nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SETTING_HIDDEN_MODELS } from '../../../../settings/settings';
import type { ProviderDisplayInfo } from '../../../providers';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { ObjectMenuProvider } from '../../../../actions/components/ObjectMenuProvider';
import { WeightsBand } from './index';

const WORKSPACE = aWorkspace({ id: nextWorkspaceId(), name: 'Harborline' });

const providerInfo = ({ id }: { readonly id: ProviderId }): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const POLICY: ProviderPolicy = [
  { id: 'anthropic', state: 'on' },
  { id: 'codex', state: 'backup' },
];

const CONNECTED: ReadonlyArray<ProviderId> = ['anthropic', 'codex'];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const saveSetting = vi.fn(async (_key: string, _value: string) => undefined);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ patch_workspace_overrides: null });
  saveSetting.mockClear();
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: CONNECTED.map((id) => providerInfo({ id })),
    providerProbeSeq: 1,
    saveSetting,
    workspaceOverrides: {
      [WORKSPACE.id]: { ...WORKSPACE.overrides, providerPool: POLICY },
    },
  });
});

afterEach(cleanup);

type ColumnParams = {
  readonly name: string;
};

const column = ({ name }: ColumnParams) =>
  within(screen.getByRole('region', { name: `${name} models` }));

type RowParams = ColumnParams & {
  readonly model: string;
};

const row = ({ name, model }: RowParams) =>
  column({ name }).getByRole('listitem', { name: new RegExp(`^${model}, `) });

const menuOf = (params: RowParams): ReadonlyArray<HTMLElement> => {
  fireEvent.contextMenu(row(params));
  return screen.getAllByRole('menuitem');
};

const pick = ({ item, ...params }: RowParams & { readonly item: string }): void => {
  const found = menuOf(params).find((entry) => entry.textContent?.startsWith(item) === true);
  if (found === undefined) {
    throw new Error(`the menu has no ${item}`);
  }
  fireEvent.click(found);
};

const storedWeights = () =>
  useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights ?? null;

const moveOpusToLight = (): void => {
  useAppStore.setState({
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...WORKSPACE.overrides,
        providerPool: POLICY,
        modelWeights: { 'anthropic:opus-5.6': 'light' },
      },
    },
  });
};

const renderBand = () =>
  render(
    <ObjectMenuProvider>
      <WeightsBand workspaceId={WORKSPACE.id} />
    </ObjectMenuProvider>,
  );

describe('Models by weight', () => {
  it('lists the models that are on in the column of their weight', () => {
    renderBand();

    row({ name: 'Heavy', model: 'Opus 5.6' });
    row({ name: 'Standard', model: 'Sonnet 5.6' });
    row({ name: 'Light', model: 'Haiku 5.5' });
    expect(column({ name: 'Heavy' }).queryByRole('listitem', { name: /^Sonnet 5.6/ })).toBeNull();
  });

  it('never shows the models of a provider that is not connected', () => {
    renderBand();

    expect(screen.queryByRole('listitem', { name: /, (Copilot|Cursor|Gemini), / })).toBeNull();
  });

  it('offers the two other weights and Turn off, and no way back before a move', () => {
    renderBand();

    expect(menuOf({ name: 'Heavy', model: 'Opus 5.6' }).map((item) => item.textContent)).toEqual([
      'Move to Standard',
      'Move to Light',
      'Turn offIn every workspace',
    ]);
  });

  it('turns a model off for the app, and back on from the Off list', async () => {
    renderBand();

    pick({ name: 'Heavy', model: 'Opus 5.6', item: 'Turn off' });
    await waitFor(() =>
      expect(saveSetting).toHaveBeenCalledWith(
        SETTING_HIDDEN_MODELS,
        expect.stringContaining('opus-5.6'),
      ),
    );

    const written = saveSetting.mock.calls.at(-1)?.[1] ?? '';
    act(() => useAppStore.setState({ settings: { [SETTING_HIDDEN_MODELS]: written } }));
    expect(column({ name: 'Heavy' }).queryByRole('listitem', { name: /^Opus 5.6/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Off/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Turn on Opus 5.6' }));

    await waitFor(() => expect(saveSetting).toHaveBeenCalledTimes(2));
    expect(saveSetting.mock.calls.at(-1)?.[1]).not.toContain('"opus-5.6"');
  });

  it('keeps the last model of a provider on and says why', () => {
    const keys = MODEL_CATALOGS.anthropic
      .map((model) => model.key)
      .filter((key) => key !== 'haiku-5.5');
    useAppStore.setState({
      settings: { [SETTING_HIDDEN_MODELS]: JSON.stringify({ anthropic: keys }) },
    });
    renderBand();

    const off = menuOf({ name: 'Light', model: 'Haiku 5.5' }).find(
      (item) => item.textContent?.startsWith('Turn off') === true,
    );
    expect(off?.getAttribute('aria-disabled')).toBe('true');
    expect(off?.getAttribute('aria-description')).toBe('The last model of Claude stays on');
  });

  it('keeps older versions behind their own button in the Off list', () => {
    renderBand();
    fireEvent.click(screen.getByRole('button', { name: /^Off/ }));

    expect(screen.queryByRole('button', { name: 'Turn on Opus 5.5' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Show \d+ older versions$/ }));
    screen.getByRole('button', { name: 'Turn on Opus 5.5' });
  });

  it('moves a model to another weight and stores it for this workspace', async () => {
    renderBand();

    pick({ name: 'Heavy', model: 'Opus 5.6', item: 'Move to Standard' });

    await waitFor(() => expect(storedWeights()).toEqual({ 'anthropic:opus-5.6': 'standard' }));
    expect(row({ name: 'Standard', model: 'Opus 5.6' }).textContent).toContain('moved');
  });

  it('moves a model one weight lighter with Alt and the right arrow', async () => {
    renderBand();

    fireEvent.keyDown(row({ name: 'Heavy', model: 'Opus 5.6' }), {
      key: 'ArrowRight',
      altKey: true,
    });

    await waitFor(() => expect(storedWeights()).toEqual({ 'anthropic:opus-5.6': 'standard' }));
  });

  it('puts a moved model back to its own weight and clears the store when none is left', async () => {
    moveOpusToLight();
    renderBand();

    pick({ name: 'Light', model: 'Opus 5.6', item: 'Back to its own weight' });

    await waitFor(() => expect(storedWeights()).toBeNull());
    row({ name: 'Heavy', model: 'Opus 5.6' });
  });

  it('offers Reset to shipped weights only after a model was moved', async () => {
    renderBand();
    expect(screen.queryByRole('button', { name: 'Reset to shipped weights' })).toBeNull();

    act(moveOpusToLight);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to shipped weights' }));

    await waitFor(() => expect(storedWeights()).toBeNull());
  });

  it('reports the error and keeps the old weight when the write fails', async () => {
    stubStoryInvoke({
      patch_workspace_overrides: () => {
        throw new Error('settings file is locked');
      },
    });
    renderBand();

    pick({ name: 'Heavy', model: 'Opus 5.6', item: 'Move to Standard' });

    await waitFor(() => screen.getByText(/settings file is locked/));
    expect(storedWeights()).toBeNull();
    row({ name: 'Heavy', model: 'Opus 5.6' });
  });
});
