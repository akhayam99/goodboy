// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type MountId, type ProjectId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FIXTURE_ROOT, FIXTURE_SESSION } from '../../../auto/testing/autoViewFixtures';
import type { SessionSuggestion } from '../../../suggestions/types';
import { actionCardsOf, type AutoActionTarget } from '../../central/next/actionCardsOf';
import type { CardActions, CardVerb } from '../../central/next/useActionCardActions';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listNudgeEvents: vi.fn(async () => []),
  }),
);

import { MoveCard } from './index';

const SESSION = aSession({ id: FIXTURE_SESSION });
const AGENT = anAgent({ id: FIXTURE_ROOT, kind: 'auto', status: 'running' });

const OPEN_PR: SessionSuggestion = {
  id: 'open-pr:mount-ledger',
  kind: 'open-pr',
  priority: 42,
  band: 2,
  title: 'Open a pull request for hl/postings',
  sessionId: FIXTURE_SESSION,
  fingerprint: 'open-pr:mount-ledger:3',
  targetKey: 'pr:mount-ledger',
  payload: {
    mountId: brandId<MountId>({ value: 'mount-ledger' }),
    projectId: brandId<ProjectId>({ value: 'project-ledger' }),
    projectName: 'ledger-core',
    branch: 'hl/postings',
    worktreePath: '/w/ledger-core',
    ahead: 3,
    scribe: 'writing',
    scribeError: null,
    targets: [],
  },
};

const AUTO: AutoActionTarget = {
  agentId: AGENT.id,
  rootAgentId: FIXTURE_ROOT,
  role: 'Fixer',
  kind: 'neverStarted',
  noun: 'Fixer',
  reason: 'Auto created it, no first message reached it.',
  reasonCode: null,
  mountId: null,
  plan: null,
  canRetry: true,
};

const stopRun = vi.fn();

const STOP: CardVerb = {
  label: 'Stop',
  ariaLabel: 'Stop writing the pull request text',
  isDisabled: false,
  isBusy: false,
  confirmRole: null,
  confirm: null,
  picker: null,
  run: stopRun,
};

const actionsWithStop: CardActions = {
  main: null,
  second: null,
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
  stop: STOP,
};

const mountCard = ({
  suggestions,
  autoTargets,
}: {
  readonly suggestions: ReadonlyArray<SessionSuggestion>;
  readonly autoTargets: ReadonlyArray<AutoActionTarget>;
}) => {
  const [card] = actionCardsOf({ owners: [], suggestions, autoTargets });
  if (card === undefined) {
    throw new Error('Expected a card');
  }
  render(
    <ToastProvider>
      <MoveCard
        sessionId={FIXTURE_SESSION}
        card={card}
        actionsFor={() => actionsWithStop}
        density="needs"
        isPrimary
        isGone={false}
        project="ledger-core"
      />
    </ToastProvider>,
  );
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stopRun.mockReset();
  useAppStore.setState({ sessions: [SESSION] });
});

afterEach(() => {
  cleanup();
});

describe('Stop on a Next card', () => {
  it('shows Stop on a suggestion card and runs it on click', () => {
    mountCard({ suggestions: [OPEN_PR], autoTargets: [] });

    fireEvent.click(screen.getByRole('button', { name: 'Stop writing the pull request text' }));

    expect(stopRun).toHaveBeenCalledTimes(1);
  });

  it('never shows Stop on a card that is not a suggestion', () => {
    mountCard({ suggestions: [], autoTargets: [AUTO] });

    expect(screen.queryByRole('button', { name: 'Stop writing the pull request text' })).toBeNull();
  });
});
