// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useOpenQuestions } from '../../../../../features/context/components/QuestionsTab/useOpenQuestions';
import { MOCK_SCENES } from '../..';
import { C09_RUN_ID, C09_SESSION_ID, C09_TESTER_ID } from '../u25/c09OrchestratedSeed';
import { U28_RUN_PAGE_SCENES } from './run-page';

const SETTLE_MS = 2_000;

type SceneName = keyof typeof U28_RUN_PAGE_SCENES;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useOpenQuestions.setState({ drafts: {}, staged: [], pendingUndo: null });
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 0 }, turn_quiet: [] });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

const mount = async (name: SceneName): Promise<void> => {
  const Scene = U28_RUN_PAGE_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const nodeOf = (selector: string): HTMLElement => {
  const node = document.querySelector<HTMLElement>(selector);
  if (node === null) {
    throw new Error(`no ${selector}`);
  }
  return node;
};

const tail = (): HTMLElement => nodeOf('[data-orchestrated-tail]');

const header = (): HTMLElement => nodeOf('[data-run-header-actions]');

const checklist = (): HTMLElement => nodeOf('section[aria-label="Plan and progress"]');

const fieldValue = (placeholder: string): string => {
  const field = screen.getByPlaceholderText(placeholder);
  return field instanceof HTMLTextAreaElement ? field.value : '';
};

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

describe('the u28 run page scenes', () => {
  it('registers every scene in the mock registry', () => {
    for (const name of Object.keys(U28_RUN_PAGE_SCENES)) {
      expect(MOCK_SCENES[name], name).toBeDefined();
    }
  });

  it('u28-run-step-blocked reads Needs you once on the run page, with no reason and no step verbs', async () => {
    await mount('u28-run-step-blocked');

    expect(tail().getAttribute('data-orchestrated-tail')).toBe('step-failed');
    expect(screen.getAllByText('Needs you')).toHaveLength(1);
    expect(within(tail()).queryByText('Needs you')).toBeNull();
    expect(document.querySelector('[data-blocked-question]')).toBeNull();
    expect(tail().textContent).not.toContain('The benchmark script writes its report');
    expect(within(tail()).queryByRole('form', { name: 'Answer the step' })).toBeNull();
    for (const name of ['Restart step', 'Open agent chat', 'Keep working', 'Stop step']) {
      expect(within(tail()).queryByRole('button', { name })).toBeNull();
    }
    within(checklist()).getByRole('button', { name: /^Skip step/ });
    expect(header().textContent).not.toContain('Restart step');
  });

  it.each(['u28-run-needs-answer', 'u28-run-needs-answers'] as const)(
    '%s shows the question as a read-only line with Answer and no answer box',
    async (name) => {
      await mount(name);

      expect(tail().querySelectorAll('[data-open-question-link]').length).toBeGreaterThan(0);
      expect(within(tail()).getAllByRole('button', { name: 'Answer' }).length).toBeGreaterThan(0);
      expect(within(tail()).queryAllByRole('radio')).toHaveLength(0);
      expect(within(tail()).queryAllByRole('textbox')).toHaveLength(0);
    },
  );

  it('u28-run-step-blocked shows a roleless Left item as a note, not a step, and a repeated step once', async () => {
    await mount('u28-run-step-blocked');

    const planned = [...checklist().querySelectorAll<HTMLElement>('[data-plan-row="left"]')];
    expect(planned.map((row) => row.textContent)).toEqual(['Write the export notes']);
    expect(within(checklist()).getAllByText('Run the 12k export benchmark')).toHaveLength(1);
    const notes = within(checklist()).getByRole('button', { name: 'Left open (1)' });
    expect(within(checklist()).queryByText('Stream rows to CSV')).toBeNull();
    act(() => {
      notes.click();
    });
    within(nodeOf('[data-orchestrated-notes]')).getByText('Stream rows to CSV');
  });

  it('u28-run-orch-blocked keeps the reason off the run page and offers Add a hint and continue', async () => {
    await mount('u28-run-orch-blocked');

    expect(tail().getAttribute('data-orchestrated-tail')).toBe('blocked');
    expect(document.querySelector('[data-orchestrated-block]')).toBeNull();
    expect(tail().textContent).not.toContain('Needs a human call.');
    expect(within(header()).queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByPlaceholderText('Hint the orchestrator')).toBeNull();
    screen.getByRole('form', { name: 'Add a hint and continue' });
  });

  it('u28-run-orch-blocked saves the hint then lets the orchestrator decide again', async () => {
    await mount('u28-run-orch-blocked');
    const continueWithHint = vi.fn(async () => undefined);
    act(() => {
      useAppStore.setState({ continueWithHint });
    });
    type('Add a hint and continue', 'Ask the payments-api owners, then ship.');
    const form = screen.getByRole('form', { name: 'Add a hint and continue' });

    await act(async () => {
      fireEvent.click(within(form).getByRole('button', { name: 'Continue' }));
    });

    expect(continueWithHint).toHaveBeenCalledWith(
      C09_SESSION_ID,
      C09_RUN_ID,
      expect.objectContaining({ text: 'Ask the payments-api owners, then ship.' }),
    );
  });

  it('u28-run-kind-live keeps the kind popover read-only while the run goes', async () => {
    await mount('u28-run-kind-live');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });

    const popover = screen.getByRole('dialog', { name: 'Kind' });
    expect(popover.textContent).toContain('Why: you picked it');
    expect(popover.textContent).toContain(
      'Fixed while the run is going. Stop it to restart as something else.',
    );
    expect(within(popover).queryAllByRole('button')).toHaveLength(0);
    expect(within(popover).queryByRole('group')).toBeNull();
  });

  it('u28-run-orchestrator-model names the orchestrator in the settings line and opens its picker', async () => {
    await mount('u28-run-orchestrator-model');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });

    const chip = screen.getByRole('button', { name: /^Orchestrator:/ });
    expect(chip.getAttribute('data-run-model')).toBe('auto');
    const popover = screen.getByRole('dialog', { name: 'Orchestrator model' });
    within(popover).getByRole('button', { name: /^Auto, now / });
    within(popover).getByRole('button', { name: 'Change the default in Every run' });
  });

  it('u28-run-kind-ended offers Restart as on a stopped run', async () => {
    await mount('u28-run-kind-ended');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });

    const popover = screen.getByRole('dialog', { name: 'Kind' });
    const restartAs = within(popover).getByRole('group', { name: 'Restart as' });
    expect(
      within(restartAs)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Lead', 'Lead · plan Fix flaky tests']);
    expect(popover.textContent).toContain(
      'Ends this run and starts a new one with what it did so far.',
    );
  });
});
