// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { tintClasses } from '@goodboy/ui';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { agentPlace } from '../../../../../store/slices/navigation/place';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { NowModel, NowRow } from '../../../central/now/nowRowsOf';
import { STAGE_TONE } from '../../../session-stage';
import { IDLE_HOLD } from '../../../testing/idleHold';
import { nowItemsOf } from '../nowItemsOf';

let NowSection: typeof import('.').NowSection;
let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  ({ NowSection } = await import('.'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const SESSION_ID = brandId<SessionId>({ value: 'session-hbl-412' });

type RowParams = {
  readonly agentId: string;
  readonly who: string;
};

const rowOfAgent = ({ agentId, who }: RowParams): NowRow => ({
  agentId,
  who,
  place: 'payments-api',
  phrase: 'Editing state.ts',
  startedAt: null,
});

const MODEL: NowModel = {
  rows: [
    rowOfAgent({ agentId: 'lead', who: 'Lead' }),
    rowOfAgent({ agentId: 'impl', who: 'Implementer' }),
    rowOfAgent({ agentId: 'test', who: 'Tester' }),
    rowOfAgent({ agentId: 'review', who: 'Reviewer' }),
  ],
  waits: [
    {
      agentId: 'docs',
      who: 'Writer',
      text: 'waits on src/retry/state.ts, held by the Implementer',
      since: null,
    },
  ],
};

type ShowParams = {
  readonly model?: NowModel;
  readonly isGone?: boolean;
};

const show = ({ model = MODEL, isGone = false }: ShowParams = {}) =>
  render(
    <NowSection
      sessionId={SESSION_ID}
      slots={nowItemsOf({ model }).map((item) => ({ item, isGone }))}
      hold={IDLE_HOLD}
    />,
  );

describe('Now on the Overview', () => {
  it('shows what waits first, then three agents, then N more', () => {
    show();

    expect(screen.getAllByTestId(/^now-row-/).map((row) => row.dataset.testid)).toEqual([
      'now-row-docs',
      'now-row-lead',
      'now-row-impl',
      'now-row-test',
    ]);
    fireEvent.click(screen.getByRole('button', { name: '1 more' }));
    expect(screen.getAllByTestId(/^now-row-/)).toHaveLength(5);
    screen.getByRole('button', { name: 'Show fewer' });
  });

  it('marks live rows with the running tone and a file wait with the attention tone', () => {
    show();

    const row = screen.getByTestId('now-row-lead');
    expect(row.innerHTML).toContain(tintClasses(STAGE_TONE.running).dot);
    const wait = screen.getByTestId('now-row-docs');
    expect(wait.textContent).toContain('waits on src/retry/state.ts');
    expect(wait.innerHTML).toContain(tintClasses(STAGE_TONE.attention).dot);
  });

  it('opens the agent page of a row', () => {
    const navigate = vi.fn();
    store.setState({ navigate });
    show();

    fireEvent.click(screen.getByTestId('now-row-impl'));

    expect(navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: SESSION_ID, agentId: brandId<AgentId>({ value: 'impl' }) }),
    });
  });

  it('never says that an agent runs once it ended, even while its row is held', () => {
    show({ isGone: true });

    const row = screen.getByTestId('now-row-impl');
    expect(row.textContent).toContain('Ended');
    expect(row.textContent).not.toContain('Editing state.ts');
    expect(row.innerHTML).not.toContain(tintClasses(STAGE_TONE.running).dot);
  });

  it('draws nothing when nothing runs', () => {
    const { container } = show({ model: { rows: [], waits: [] } });

    expect(container.querySelector('[data-overview-section="now"]')).toBeNull();
  });
});
