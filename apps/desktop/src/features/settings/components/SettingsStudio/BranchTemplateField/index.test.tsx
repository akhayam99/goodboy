// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { OverrideSettings, SessionId, Workspace } from '@goodboy/types';
import { aSession, aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { pickFromListbox } from '../../../../../test/pickFromListbox';
import { BranchTemplateField } from './index';

let useAppStore: StoryStore;

const HARBORLINE: Workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const savedTemplates = (): ReadonlyArray<string | null | undefined> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === 'patch_workspace_overrides')
    .map(
      ([, args]) =>
        (args as { readonly patch: Partial<OverrideSettings> }).patch.defaultBranchTemplate,
    );

const seed = (overrides: Partial<OverrideSettings> = {}) => {
  stubStoryInvoke({ patch_workspace_overrides: null });
  const session = aSession({
    id: 's-retry' as SessionId,
    workspaceId: HARBORLINE.id,
    goal: 'Retry failed payments',
  });
  useAppStore.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    sessions: [session],
    sessionExternalTasks: {
      [session.id]: [
        {
          sessionId: session.id,
          provider: 'linear',
          externalId: 'lin-212',
          identifier: 'HAR-212',
          url: 'https://linear.app/harborline/issue/HAR-212',
          title: 'Retry failed payments',
          createdAt: session.createdAt,
        },
      ],
    },
    workspaceOverrides: {
      [HARBORLINE.id]: { ...EMPTY_OVERRIDES, defaultBranchPrefix: 'hl', ...overrides },
    },
  });
};

const field = () => render(<BranchTemplateField workspaceId={HARBORLINE.id} />);

const LIST = 'Name of a new branch';

const list = () => screen.getByRole('combobox', { name: LIST });

const example = () => screen.getByLabelText('Example of a branch name').textContent;

const preview = () => within(screen.getByLabelText('Branch name preview'));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seed();
});

afterEach(cleanup);

describe('BranchTemplateField', () => {
  it('shows the name it would give the last session, with the task id by default', () => {
    field();

    expect(list().textContent).toContain('With the task id');
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Branch prefix' }).value).toBe(
      'hl',
    );
    expect(example()).toBe('feat-har-212-retry-failed-payments');
  });

  it('saves the name without the task id, and writes nothing for the default', async () => {
    field();

    await pickFromListbox({ list: LIST, option: 'Without the task id' });

    await waitFor(() => expect(savedTemplates()).toEqual(['{prefix}/{slug}']));
    expect(useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.defaultBranchTemplate).toBe(
      '{prefix}/{slug}',
    );
    expect(example()).toBe('feat-retry-failed-payments');

    await pickFromListbox({ list: LIST, option: 'With the task id' });
    await waitFor(() => expect(savedTemplates()).toEqual(['{prefix}/{slug}', null]));
  });

  it('refuses a pattern git would refuse and says why, without saving', async () => {
    field();
    await pickFromListbox({ list: LIST, option: 'Your own pattern' });
    const input = screen.getByRole('textbox', { name: 'Your own branch pattern' });

    fireEvent.change(input, { target: { value: '{prefix}/{ticket}-{slug}' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByRole('alert').textContent).toBe(
      "{ticket} isn't a placeholder. Use {prefix}, {task-id}, {slug} or {user}.",
    );
    expect(screen.queryByLabelText('Branch name preview')).toBeNull();

    fireEvent.change(input, { target: { value: '{prefix}/{task-id}' } });
    expect(screen.getByRole('alert').textContent).toBe(
      'Add {slug} so two sessions never get the same name.',
    );
    expect(savedTemplates()).toEqual([]);
  });

  it('builds a pattern from the placeholder chips and saves it', async () => {
    useAppStore.setState({
      githubStatus: { mode: 'gh-cli', available: true, scoped: false, user: 'mara-quint' },
    });
    field();
    await pickFromListbox({ list: LIST, option: 'Your own pattern' });
    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Your own branch pattern',
    });
    fireEvent.change(input, { target: { value: '' } });

    for (const [placeholder, separator] of [
      ['prefix', '/'],
      ['user', '/'],
      ['task-id', '-'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: `Add {${placeholder}}` }));
      fireEvent.change(input, { target: { value: `${input.value}${separator}` } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Add {slug}' }));

    expect(input.value).toBe('{prefix}/{user}/{task-id}-{slug}');
    expect(preview().getByText('hl/mara-quint/har-212-feat-retry-failed-payments').tagName).toBe(
      'SPAN',
    );
    expect(preview().getByText('hl/mara-quint/feat-retry-failed-payments').tagName).toBe('SPAN');

    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(savedTemplates()).toEqual(['{prefix}/{user}/{task-id}-{slug}']));
  });

  it('opens on your pattern when the workspace keeps its own template, with a nested prefix', () => {
    seed({ defaultBranchPrefix: 'team/hl', defaultBranchTemplate: '{task-id}/{slug}' });
    field();

    expect(list().textContent).toContain('Your own pattern');
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Your own branch pattern' }).value,
    ).toBe('{task-id}/{slug}');
    expect(preview().getByText('har-212/feat-retry-failed-payments').tagName).toBe('SPAN');
  });

  it('keeps the prefix in reach while your pattern uses it', async () => {
    seed({ defaultBranchPrefix: 'hl', defaultBranchTemplate: '{prefix}/{user}/{slug}' });
    field();

    const prefix = screen.getByRole('textbox', { name: 'Branch prefix' });
    fireEvent.change(prefix, { target: { value: 'pay' } });
    fireEvent.blur(prefix);

    await waitFor(() =>
      expect(useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.defaultBranchPrefix).toBe(
        'pay',
      ),
    );
    expect(useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.defaultBranchTemplate).toBe(
      '{prefix}/{user}/{slug}',
    );
  });
});
