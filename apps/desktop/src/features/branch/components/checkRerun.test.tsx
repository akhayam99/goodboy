// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PrCheckRun } from '@goodboy/types';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { sceneInvoke, clearSceneInvoke } from '../../../test/sceneInvoke';
import { checksAnalyzeSeed } from '../../../app/components/MockScene/scenes/u24/checksAnalyzeSeed';
import { checkReruns } from '../../integrations/github/checkReruns';
import { rerunNotes } from '../../integrations/github/rerunNotes';
import { BranchChecks } from './BranchChecks';

const ACTIONS = 'https://github.com/harborline/payments-api/actions/runs';

type GhResult = { readonly stdout: string; readonly stderr: string; readonly exitCode: number };

const OK: GhResult = { stdout: '', stderr: '', exitCode: 0 };

let store: StoryStore;
let answerRerun: () => Promise<GhResult> = async () => OK;

const reruns = (): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls.flatMap(([command, args]) => {
    const text = command === 'gh_run' ? JSON.stringify(args) : '';
    const found = /"rerun","(\d+)","--failed"/.exec(text);
    return found?.[1] === undefined ? [] : [found[1]];
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  checkReruns.reset();
  rerunNotes.reset();
  answerRerun = async () => OK;
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    if (command === 'gh_run') {
      return JSON.stringify(args).includes('"rerun"')
        ? answerRerun()
        : Promise.resolve({ stdout: 'Assertion failed', stderr: '', exitCode: 0 });
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

type ShowParams = {
  readonly checks: ReadonlyArray<Partial<PrCheckRun>>;
  readonly state?: 'open' | 'merged';
};

const show = ({ checks, state = 'open' }: ShowParams): void => {
  const seed = checksAnalyzeSeed({ phase: 'failing' });
  const runs = checks.map((check): PrCheckRun => ({ ...seed.check, ...check }));
  store.setState((current) => {
    const mount = current.mountGithub[seed.repo.mountId];
    const session = current.sessionGithub[seed.sessionId];
    if (mount?.detail == null || session?.detail == null || mount.pr === null) {
      throw new Error('The checks scene needs the pull request detail.');
    }
    const detail = { ...mount.detail, checks: runs };
    const pr = { ...mount.pr, state };
    return {
      mountGithub: { ...current.mountGithub, [seed.repo.mountId]: { ...mount, pr, detail } },
      sessionGithub: { ...current.sessionGithub, [seed.sessionId]: { ...session, pr, detail } },
    };
  });
  render(
    <ToastProvider>
      <BranchChecks sessionId={seed.sessionId} />
    </ToastProvider>,
  );
};

const rowOf = (name: string): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-check-row="${name}"]`);
  if (row === null) {
    throw new Error(`no row ${name}`);
  }
  return row;
};

const LINT = { name: 'lint', detailsUrl: `${ACTIONS}/31/job/42` };
const UNIT = { name: 'unit', detailsUrl: `${ACTIONS}/31/job/43` };
const E2E = { name: 'e2e', detailsUrl: `${ACTIONS}/77/job/90` };

const buttonOf = (name: string) =>
  within(rowOf(name)).queryByRole('button', { name: `Run ${name} again` });

const press = async (name: string): Promise<void> => {
  const button = buttonOf(name);
  if (button === null) {
    throw new Error(`no Run again on ${name}`);
  }
  await act(async () => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
};

describe('Run again on a failed check', () => {
  it('asks GitHub once for a double press and says so on each row of that run', async () => {
    show({ checks: [LINT, UNIT, E2E] });

    await press('lint');

    expect(reruns()).toEqual(['31']);
    within(rowOf('lint')).getByText('Runs again');
    within(rowOf('unit')).getByText('Runs again');
    expect(buttonOf('e2e')).not.toBeNull();
    expect(rerunNotes.snapshot()).not.toBe('');
  });

  it('shows the reason on the row when GitHub refuses, and asks again on the next press', async () => {
    answerRerun = async () => ({
      stdout: '',
      stderr: 'run 31 cannot be rerun; its workflow file may be broken',
      exitCode: 1,
    });
    show({ checks: [LINT] });

    await press('lint');

    expect(within(rowOf('lint')).getByRole('alert').textContent).toContain(
      "Couldn't run it again. run 31 cannot be rerun",
    );
    expect(rerunNotes.snapshot()).toBe('');

    answerRerun = async () => OK;
    await press('lint');

    expect(reruns()).toEqual(['31', '31']);
    expect(within(rowOf('lint')).queryByRole('alert')).toBeNull();
    within(rowOf('lint')).getByText('Runs again');
  });

  it('offers it only where GitHub Actions can do it', () => {
    show({
      checks: [
        LINT,
        { name: 'deploy', detailsUrl: 'https://ci.example.com/build/9' },
        { name: 'docs', conclusion: 'success', detailsUrl: `${ACTIONS}/31/job/45` },
      ],
    });

    expect(buttonOf('lint')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Run deploy again' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Run docs again' })).toBeNull();
  });

  it('is gone once the pull request is merged', () => {
    show({ checks: [LINT], state: 'merged' });

    expect(screen.queryByRole('button', { name: 'Run lint again' })).toBeNull();
  });

  it('offers it again for the new failure of the same run', async () => {
    show({ checks: [LINT] });
    await press('lint');
    cleanup();

    show({ checks: [{ ...LINT, detailsUrl: `${ACTIONS}/31/job/99` }] });

    expect(buttonOf('lint')).not.toBeNull();
  });
});
