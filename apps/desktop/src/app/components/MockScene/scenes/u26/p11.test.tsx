// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { agentPlace, useAppStore } from '../../../../../store';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { runA11yCheck } from '../../../../../__tests__/a11y/utils';
import { MOCK_SCENES } from '../../registry';
import { RESULTS_SESSION } from './autoResultsSeed';
import { U26_P11_SCENES } from './p11';

const WAIT = { timeout: 15_000 };
const SECOND_REVIEWER_ID = brandId<AgentId>({ value: 'mock-results-reviewer-2' });
const FIRST_REVIEW = 'Review the retry fix in payments-api';
const SECOND_REVIEW = 'Review the ledger-core side of the retry fix';
const TESTS = 'Run the retry tests in payments-api';
const REPORT = 'Open report Certify the ledger-core retry fix, branch vs main';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

type MountParams = {
  readonly id: string;
};

const mount = ({ id }: MountParams) => {
  const Scene = U26_P11_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the u26 p11 Auto result scenes', () => {
  it('registers a light and a dark shot', () => {
    expect(Object.keys(U26_P11_SCENES)).toEqual([
      'u26-auto-results-light',
      'u26-auto-results-dark',
    ]);
    for (const [id, Scene] of Object.entries(U26_P11_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it('draws each child result once, on its row in the turn card', async () => {
    mount({ id: 'u26-auto-results-light' });

    const lists = await screen.findAllByRole('list', { name: 'Delegations' }, WAIT);
    const [first] = lists;
    if (first === undefined) {
      throw new Error('no delegation list');
    }
    const lines = within(first);
    expect(screen.queryByRole('list', { name: 'What the agents reported' })).toBeNull();
    expect(screen.queryByTestId('auto-delivery-row')).toBeNull();
    expect(screen.queryByText('What the Lead was told')).toBeNull();
    lines.getByRole('button', { name: `Open ${FIRST_REVIEW}, Done` });
    lines.getByRole('button', { name: `Open ${SECOND_REVIEW}, Done` });
    lines.getByRole('button', { name: `Open ${TESTS}, Failed` });
    expect(screen.getAllByText(/agree the retry fix is right/)).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: REPORT })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('opens the report of a reviewer from its row', async () => {
    mount({ id: 'u26-auto-results-light' });

    await screen.findAllByRole('list', { name: 'Delegations' }, WAIT);
    fireEvent.click(screen.getByRole('button', { name: REPORT }));

    expect(useAppStore.getState().drawer).toMatchObject({
      kind: 'artifact-document',
      payload: { artifactId: 'mock-results-report-ledger-core' },
    });
  });

  it('opens the page of the child that wrote a report from its row', async () => {
    mount({ id: 'u26-auto-results-dark' });

    await screen.findAllByRole('list', { name: 'Delegations' }, WAIT);
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));
    fireEvent.click(screen.getByRole('button', { name: `Open ${SECOND_REVIEW}, Done` }));

    expect(navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: RESULTS_SESSION.id, agentId: SECOND_REVIEWER_ID }),
    });
    expect(useAppStore.getState().drawer).toBeNull();
  });

  it.each(Object.keys(U26_P11_SCENES))('%s has no accessibility violations', async (id) => {
    const { container } = mount({ id });
    await screen.findAllByRole('list', { name: 'Delegations' }, WAIT);
    const { violations } = await runA11yCheck(container);
    expect(violations.map((violation) => violation.id)).toEqual([]);
  });
});
