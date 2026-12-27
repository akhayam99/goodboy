import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSetting } from '@goodboy/db';
import { BOARD_PLACE } from '../../../store/slices/navigation/place';
import { storySpies, storySqlite } from '../../../store/storyHarness';
import { type Row, WAIT, click, heading, settle, useAppStore, visible } from './harness';
import { CLONED_FOLDER, LEDGER_CORE_FOLDER } from './onboarding.fixtures';

const WIZARD_KEY = 'onboarding.wizard';

const savedWizard = (): Promise<string | null> => getSetting(storySqlite(), WIZARD_KEY);

const wizardDialog = (): HTMLElement => screen.getByRole('dialog', { name: 'Goodboy setup' });

const stepOf = (): string | null => wizardDialog().getAttribute('data-step');

const onStep = async (step: string): Promise<void> => {
  await waitFor(() => expect(stepOf()).toBe(step), WAIT);
};

const pressEscape = async (): Promise<void> => {
  await userEvent.setup().keyboard('{Escape}');
  await settle(10);
};

const reachFirstTask = async (): Promise<void> => {
  await heading('Welcome to Goodboy');
  await click(await screen.findByRole('button', { name: /^Use Harborline/ }, WAIT));
  await onStep('first-session');
};

const closed = async (): Promise<void> => {
  await waitFor(
    () => expect(screen.queryByRole('dialog', { name: 'Goodboy setup' })).toBeNull(),
    WAIT,
  );
  await waitFor(() => expect(document.querySelector('[data-shell-rail]')).not.toBeNull(), WAIT);
};

export const ONBOARDING_ROWS: ReadonlyArray<Row> = [
  {
    name: 'first launch: an empty database opens one page that found the agent and the code',
    covers: ['onboarding:welcome'],
    seed: 'empty',
    open: async () => undefined,
    lands: async () => {
      await heading('Welcome to Goodboy');
      await screen.findByText('Claude is ready', undefined, WAIT);
      await visible('button', /^Use Harborline/);
      expect(stepOf()).toBe('workspace');
      expect(useAppStore.getState().workspaces).toEqual([]);
      expect(await savedWizard()).toBeNull();
    },
  },
  {
    name: 'first launch: Esc never ends setup',
    covers: ['onboarding:escape'],
    seed: 'empty',
    open: async () => {
      await visible('button', /^Use Harborline/);
      await pressEscape();
    },
    lands: async () => {
      wizardDialog();
      await pressEscape();
      expect(stepOf()).toBe('workspace');
      expect(await savedWizard()).toBeNull();
    },
  },
  {
    name: 'first launch: the found code becomes the workspace in one press',
    covers: ['onboarding:found-code'],
    seed: 'empty',
    open: reachFirstTask,
    lands: async () => {
      screen.getByText('Harborline is your workspace');
      expect(useAppStore.getState().projects.map((project) => project.rootPath)).toEqual([
        LEDGER_CORE_FOLDER,
      ]);
    },
  },
  {
    name: 'first launch: a clone goes on to the workspace by itself',
    covers: ['onboarding:clone'],
    seed: 'empty',
    open: async () => {
      await click(await screen.findByRole('button', { name: 'Clone' }, WAIT));
      fireEvent.change(screen.getByLabelText('Repository'), {
        target: { value: 'https://github.com/Northwind/ledger-core' },
      });
      await click(screen.getByRole('button', { name: 'Clone' }));
    },
    lands: async () => {
      await onStep('first-session');
      screen.getByText('Ledger core is your workspace');
      const probe = storySpies.tauriInvoke.mock.calls.find(([name]) => name === 'clone_probe');
      expect(probe?.[1]).toEqual({
        url: 'https://github.com/Northwind/ledger-core.git',
        destination: CLONED_FOLDER,
      });
    },
  },
  {
    name: 'first launch: the last step asks for the task and sets nothing else',
    covers: ['onboarding:first-session'],
    seed: 'empty',
    open: reachFirstTask,
    lands: async () => {
      const field = await screen.findByRole('textbox', { name: 'Your task' });
      expect(field).toHaveProperty('value', '');
      screen.getByRole('radio', { name: /Explain how ledger-core works/ });
      expect(screen.queryByRole('button', { name: /^How: / })).toBeNull();
      expect(screen.queryByRole('group', { name: 'Run settings' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Limit: none' })).toBeNull();
    },
  },
  {
    name: 'setup line: says where setup stopped and goes on from the board',
    covers: ['onboarding:first-run', 'onboarding:menu-count'],
    seed: 'empty',
    open: async () => {
      await reachFirstTask();
      await click(await screen.findByRole('button', { name: 'Set up later' }));
      await closed();
    },
    lands: async () => {
      useAppStore.getState().navigate({ to: BOARD_PLACE });
      const setup = within(await screen.findByRole('region', { name: 'Setup' }));
      setup.getByText('Setup stopped at your first task. Claude is ready.');
      expect(await savedWizard()).toBe('later');
      await click(setup.getByRole('button', { name: 'Go on' }));
      await onStep('first-session');
    },
  },
];
