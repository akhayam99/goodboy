// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import type { ComponentType } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { RUN_LEAD_AGENT_SCENES } from '../surfaces/run-page/run-lead-agent';
import { U53_AGENT_WHY_SCENES } from './agentWhy';

const SETTLE_MS = 2_000;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

type MountParams = {
  readonly Scene: ComponentType;
};

const mountBrief = async ({ Scene }: MountParams): Promise<HTMLElement> => {
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
  return screen.getByRole('region', { name: 'The task' });
};

describe('an agent names its model and why', () => {
  it("names the model and the step size, keeps the Lead's words out, and lists the candidates it weighed", async () => {
    const brief = await mountBrief({ Scene: U53_AGENT_WHY_SCENES['u53-agent-lead-pick'] });

    within(brief).getByText('GPT-6.1 Sol');
    within(brief).getByText('· Standard step');
    expect(within(brief).queryByText('Why the Lead chose Codex:', { exact: false })).toBeNull();
    expect(within(brief).queryByText(/Claude is at 62%, so I keep it for the review/)).toBeNull();
    expect(within(brief).queryByRole('list', { name: 'Candidates it weighed' })).toBeNull();

    fireEvent.click(within(brief).getByRole('button', { name: 'Candidates it weighed' }));

    const rows = within(
      within(brief).getByRole('list', { name: 'Candidates it weighed' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    const pick = rows.find((row) => row.getAttribute('aria-current') === 'true');
    expect(pick?.textContent).toContain(
      'Codex is #3 in your order · 18% used · 2 agents in the last hour',
    );
    const struck = rows.filter((row) => row.hasAttribute('data-candidate-struck'));
    expect(struck.map((row) => row.textContent)).toEqual([
      expect.stringContaining("cannot block Cursor's pushes yet, so read-only jobs only"),
    ]);
  });

  it('says why the pick changed inside the fold, and never in the Lead words', async () => {
    const brief = await mountBrief({ Scene: U53_AGENT_WHY_SCENES['u53-agent-moved-pick'] });

    within(brief).getByText('Sonnet 5.5');
    expect(within(brief).queryByText('Why Claude:', { exact: false })).toBeNull();

    fireEvent.click(within(brief).getByRole('button', { name: 'Candidates it weighed' }));
    within(brief).getByText('Why Claude:', { exact: false });
    within(brief).getByText(/The Lead asked for Cursor Sonnet 5.5: cannot block Cursor/);
    expect(within(brief).queryByText(/^The Lead said:/)).toBeNull();
    expect(within(brief).queryByText(/used Sonnet 5.5/)).toBeNull();
    within(brief).getByText(
      /asked by the Lead · cannot block Cursor's pushes yet, so read-only jobs only/,
    );
  });

  it('keeps the line of an older delegation, with no why and no candidates', async () => {
    const brief = await mountBrief({ Scene: RUN_LEAD_AGENT_SCENES['run-page-lead-agent'] });

    within(brief).getByText('Sonnet 5.5');
    expect(brief.querySelector('[data-routing-why]')).toBeNull();
    expect(within(brief).queryByRole('button', { name: 'Candidates it weighed' })).toBeNull();
  });
});
