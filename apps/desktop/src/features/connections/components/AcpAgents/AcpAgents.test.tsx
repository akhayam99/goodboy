// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listAcpAgents } from '@goodboy/db/acp-agent';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { AcpProbeResult } from './probeAcpAgent';

let useAppStore: StoryStore;
let answer: AcpProbeResult = { kind: 'ok', agentName: null };
const probed: Array<unknown> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  answer = { kind: 'ok', agentName: null };
  probed.length = 0;
  stubStoryInvoke({
    acp_agent_probe: (args: Record<string, unknown>) => {
      probed.push(args);
      return answer;
    },
  });
  useAppStore.setState({ refreshProviders: vi.fn(async () => undefined) });
  await useAppStore.getState().loadAcpAgents();
});

afterEach(cleanup);

const renderSection = async () => {
  const { AcpAgents } = await import('./index');
  render(<AcpAgents />);
};

const fill = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Add an agent' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Northwind agent');
  await userEvent.type(screen.getByRole('textbox', { name: 'Command' }), 'notify-relay');
  await userEvent.type(screen.getByRole('textbox', { name: 'Arguments' }), '--stdio');
};

describe('Custom agents', () => {
  it('keeps one action in the head and offers the known agents in the body, then under the list', async () => {
    await renderSection();
    const section = screen.getByRole('region', { name: 'Custom agents' });
    const head = within(section).getByRole('heading', { name: 'Custom agents' }).closest('div');
    if (head === null) {
      throw new Error('no head row');
    }
    expect(
      within(head)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Add an agent']);
    const empty = within(section).getByText('No agent of your own yet');
    const suggestions = within(section).getByRole('group', { name: 'Agents you can add' });
    expect(empty.compareDocumentPosition(suggestions) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
      0,
    );
    within(suggestions).getByText('Add one you use:');
    expect(
      within(suggestions)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Add Grok Build', 'Add Droid', 'Add Kimi Code']);

    await userEvent.click(within(suggestions).getByRole('button', { name: 'Add Droid' }));
    expect(within(section).queryByRole('group', { name: 'Agents you can add' })).toBeNull();
    expect(within(section).queryByRole('button', { name: 'Add an agent' })).toBeNull();
    answer = { kind: 'ok', agentName: 'Droid' };
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('droid exec --output-format acp');
    expect(within(section).queryByText('No agent of your own yet')).toBeNull();
    const rest = within(section).getByRole('group', { name: 'Agents you can add' });
    expect(
      within(rest)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Add Grok Build', 'Add Kimi Code']);
  });

  it('says what it takes, then tests the agent and adds it with its initial as the mark', async () => {
    await renderSection();
    screen.getByText('Any agent that speaks the Agent Client Protocol');
    screen.getByText('No agent of your own yet');

    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add an agent' })).toBeNull());
    expect(probed).toEqual([{ command: 'notify-relay', args: ['--stdio'] }]);
    screen.getByText('Northwind agent');
    screen.getByText('notify-relay --stdio');
    screen.getByText('N');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('refuses an agent that never asks, saves nothing, and lets the user try again', async () => {
    answer = { kind: 'neverAsks' };
    await renderSection();
    await fill();

    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await screen.findByText(/never asks before it changes something/);
    expect(screen.queryByRole('button', { name: 'Add agent' })).toBeNull();
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Northwind' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('button', { name: 'Add agent' });
  });

  it('names a command that was not found, a program that is not an agent and a sign in', async () => {
    await renderSection();
    await fill();

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await screen.findByText(/wasn't found on this Mac/);

    answer = { kind: 'notAcp' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/doesn't speak the Agent Client Protocol/);

    answer = { kind: 'authRequired', message: 'sign in to Northwind' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/needs you to sign in first: sign in to Northwind/);
  });

  it('keeps the form open and shows the error when the save fails, then removes the agent', async () => {
    await renderSection();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    const original = useAppStore.getState().addAcpAgent;
    useAppStore.setState({
      addAcpAgent: async () => {
        throw new Error('disk full');
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));
    await screen.findByText('disk full');
    expect(useAppStore.getState().acpAgents).toEqual([]);

    useAppStore.setState({ addAcpAgent: original });
    await userEvent.click(screen.getByRole('button', { name: 'Add agent' }));
    await screen.findByText('notify-relay --stdio');

    await userEvent.click(screen.getByRole('button', { name: 'Remove Northwind agent' }));
    const confirm = await waitFor(() => {
      const found = document.querySelector('[data-confirm-action]');
      if (found === null) {
        throw new Error('no confirm button yet');
      }
      return found;
    });
    await userEvent.click(confirm);
    await waitFor(() => expect(useAppStore.getState().acpAgents).toEqual([]));
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);
  });

  it('offers Grok Build prefilled, names the install and the sign in, then adds it once', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Grok Build' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(
      screen.getByDisplayValue('Grok Build'),
    );
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(screen.getByDisplayValue('grok'));
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('agent stdio'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await screen.findByText(/Grok Build isn't installed on this Mac/);
    screen.getByText(/curl -fsSL https:\/\/x\.ai\/cli\/unified\/install\.sh \| bash/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/Grok Build needs you to sign in first. Run grok login/);
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Grok Build' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('grok agent stdio');
    expect(probed.at(-1)).toEqual({ command: 'grok', args: ['agent', 'stdio'] });
    expect(screen.queryByRole('button', { name: 'Add Grok Build' })).toBeNull();
    screen.getByText('G');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('offers Droid in its protocol mode, names the install and the login step, then adds it once', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Droid' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(screen.getByDisplayValue('Droid'));
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(
      screen.getByDisplayValue('droid'),
    );
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('exec --output-format acp'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await screen.findByText(/Droid isn't installed on this Mac/);
    screen.getByText(/curl -fsSL https:\/\/app\.factory\.ai\/cli \| sh/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(
      /Droid needs you to sign in first. Run droid in a terminal and type \/login, then try again/,
    );
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Droid' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('droid exec --output-format acp');
    expect(probed.at(-1)).toEqual({
      command: 'droid',
      args: ['exec', '--output-format', 'acp'],
    });
    expect(screen.queryByRole('button', { name: 'Add Droid' })).toBeNull();
    screen.getByRole('button', { name: 'Add Grok Build' });
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });

  it('offers Kimi Code in its protocol mode, names the install and the login, then adds it once', async () => {
    await renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'Add Kimi Code' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(
      screen.getByDisplayValue('Kimi Code'),
    );
    expect(screen.getByRole('textbox', { name: 'Command' })).toBe(screen.getByDisplayValue('kimi'));
    expect(screen.getByRole('textbox', { name: 'Arguments' })).toBe(
      screen.getByDisplayValue('acp'),
    );

    answer = { kind: 'notFound' };
    await userEvent.click(screen.getByRole('button', { name: 'Test the agent' }));
    await screen.findByText(/Kimi Code isn't installed on this Mac/);
    screen.getByText(/npm install -g @moonshot-ai\/kimi-code/);

    answer = { kind: 'authRequired', message: 'Authentication required' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(
      /Kimi Code needs you to sign in first. Run kimi login in a terminal, then try again/,
    );
    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);

    answer = { kind: 'ok', agentName: 'Kimi Code' };
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add agent' }));

    await screen.findByText('kimi acp');
    expect(probed.at(-1)).toEqual({ command: 'kimi', args: ['acp'] });
    expect(screen.queryByRole('button', { name: 'Add Kimi Code' })).toBeNull();
    screen.getByText('K');
    expect(await listAcpAgents({ db: storySqlite() })).toHaveLength(1);
  });
});
