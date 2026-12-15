import {
  brandId,
  type Agent,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { brandedId } from '../../../../../features/history/testing/brandedId';
import type { TerminalTab, TerminalTabId } from '../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../store';
import { sessionTerminalOwner } from '../../../../../store/slices/terminal/terminalOwner';
import { CTX_PATCH } from '../brand/contextDiffPatch';
import { mockSceneIpc } from '../mockSceneIpc';
import { terminalSnapshotAnswer } from '../terminalSceneOutput';
import { AUTO_ROOT_ID } from '../u24/autoSceneSeed';
import { heroChatOf } from './heroAgents';
import { HERO_SESSION_ID, seedHero } from './heroSeed';

const OVERVIEW_ID = 'mock-hero-session-duplicate-credit';
const BRANCH = 'hl/credit-retried-webhooks-once';
const GOAL = 'Credit retried webhooks once';
const API_PATH = '/w/harborline/payments-api';
const CWD = '~/code/harborline/payments-api';
const SHELL = brandedId<TerminalTabId>({ value: `${HERO_SESSION_ID}::desk-glass` });

const DIM = '\u001b[2m';
const GREEN = '\u001b[32m';
const CYAN = '\u001b[36m';
const BOLD = '\u001b[1m';
const RESET = '\u001b[0m';

type PassParams = {
  readonly file: string;
  readonly count: number;
  readonly ms: number;
};

const passLine = ({ file, count, ms }: PassParams): string =>
  ` ${GREEN}✓${RESET} ${file} ${DIM}(${count} tests) ${ms}ms${RESET}`;

const TERMINAL_LINES: ReadonlyArray<string> = [
  `${GREEN}%${RESET} pnpm test --watch`,
  '',
  ` ${BOLD}${CYAN}RUN${RESET}  v2.1.4 ${DIM}${CWD}${RESET}`,
  '',
  passLine({ file: 'test/ledger/postCredit.test.ts', count: 9, ms: 41 }),
  passLine({ file: 'test/webhooks/applyWebhook.test.ts', count: 12, ms: 63 }),
  passLine({ file: 'test/webhooks/retryBackoff.test.ts', count: 6, ms: 28 }),
  passLine({ file: 'test/processor/signature.test.ts', count: 8, ms: 17 }),
  passLine({ file: 'test/orders/createOrder.test.ts', count: 14, ms: 122 }),
  passLine({ file: 'test/ledger/reconcile.test.ts', count: 11, ms: 87 }),
  ` ${GREEN}✓${RESET} test/webhooks/duplicateDelivery.test.ts ${DIM}(5 tests)${RESET} ${DIM}retried event credits once${RESET}`,
  '',
  ` ${DIM}Test Files${RESET}  ${GREEN}7 passed${RESET} ${DIM}(7)${RESET}`,
  `      ${DIM}Tests${RESET}  ${GREEN}65 passed${RESET} ${DIM}(65)${RESET}`,
  `   ${DIM}Duration${RESET}  1.84s`,
  '',
  ` ${DIM}Waiting for file changes...${RESET}`,
];

const shellTab: TerminalTab = {
  id: SHELL,
  owner: sessionTerminalOwner({ sessionId: HERO_SESSION_ID }),
  title: 'pnpm test',
  cwd: CWD,
  status: 'running',
  createdAt: 0,
};

const NOW = Date.now();

type MinutesParams = {
  readonly minutes: number;
};

const iso = ({ minutes }: MinutesParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(NOW - minutes * 60_000).toISOString() });

const RUN = brandId<ProviderRunId>({ value: 'mock-desk-run-lead' });
const RUN_TWO = brandId<ProviderRunId>({ value: 'mock-desk-run-lead-two' });

const EVENTS: ReadonlyArray<TurnEvent> = [
  {
    kind: 'user_text',
    runId: RUN,
    text: 'Retried Northwind webhooks credit the ledger twice. Fix it, test it and review it.',
    at: iso({ minutes: 14 }),
  },
  {
    kind: 'user_text',
    runId: RUN_TWO,
    text: 'Keep the retries at three.',
    at: iso({ minutes: 2 }),
  },
  {
    kind: 'tool_call_start',
    runId: RUN_TWO,
    toolUseId: 'mock-desk-tool-read',
    toolName: 'Read',
    input: { file_path: 'src/webhooks/applyWebhook.ts' },
    at: iso({ minutes: 1 }),
  },
];

const SUMMARIES: Readonly<Record<string, string>> = {
  tester: 'Added a test that replays one Northwind webhook three times.',
  implementer: 'Credits now key on the processor event id. The new test passes.',
  reviewer: 'Reading the diff against main.',
};

const TASKS: Readonly<Record<string, string>> = {
  tester: 'Replay a retried webhook in a test',
  implementer: 'Make retried webhooks credit once',
  reviewer: 'Review the diff against main',
};

type AgentParams = {
  readonly agent: Agent;
};

const runningOf = ({ agent }: AgentParams): Agent => ({
  ...agent,
  status: 'running',
  completedAt: null,
  lastFinishedAt: null,
});

export const seedHeroDeskGlass = (): void => {
  seedHero();
  const chat = heroChatOf();
  mockSceneIpc((command, args) => {
    switch (command) {
      case 'terminal_snapshot':
        return terminalSnapshotAnswer({ lines: TERMINAL_LINES });
      case 'worktree_diff':
        return CTX_PATCH;
      case 'check_provider_budget':
        return {
          remainingUsd: null,
          pct: 0,
          exceeded: false,
          overThreshold: false,
          spentUsd: 0,
          capUsd: null,
          thresholdPct: null,
          windowStartMs: 0,
          windowEndMs: 0,
        };
      case 'worktree_changed_files':
        return { paths: [], entries: [], numstat: '', additions: 41, deletions: 18 };
      case 'monitor_watched_ports':
      case 'process_ledger_list':
        return [];
      case 'worktree_status': {
        const isHero =
          typeof args === 'object' &&
          args !== null &&
          'worktreePath' in args &&
          args.worktreePath === API_PATH;
        return isHero ? (useAppStore.getState().worktreeStatuses?.[API_PATH] ?? null) : null;
      }
      default:
        return null;
    }
  });
  const workspaceId = useAppStore.getState().currentWorkspaceId;
  const startedAt = iso({ minutes: 14 });
  useAppStore.setState((state) => {
    const agents = chat.agents.map((agent) => {
      if (agent.id === AUTO_ROOT_ID) {
        return { ...runningOf({ agent }), name: GOAL, branch: BRANCH };
      }
      if (agent.kind === 'reviewer') {
        return { ...runningOf({ agent }), name: TASKS.reviewer ?? agent.name };
      }
      return { ...agent, name: TASKS[agent.kind] ?? agent.name };
    });
    const delegations = chat.view.delegations.map((delegation) => {
      const task = TASKS[delegation.role] ?? delegation.task;
      const summary = SUMMARIES[delegation.role] ?? '';
      const base = { ...delegation, task, request: { ...delegation.request, task } };
      if (delegation.role === 'reviewer') {
        return {
          ...base,
          state: 'running' as const,
          outcome: null,
          result: null,
          settledAt: null,
          createdAt: Date.now() - 3 * 60_000,
        };
      }
      const declared = delegation.result?.declared;
      return {
        ...base,
        result:
          delegation.result === null || declared === undefined
            ? delegation.result
            : {
                ...delegation.result,
                declared: {
                  ...declared,
                  summary,
                  envelope: { ...declared.envelope, said: summary, notes: [summary] },
                },
              },
        createdAt: Date.now() - (delegation.role === 'implementer' ? 9 : 13) * 60_000,
        settledAt: Date.now() - (delegation.role === 'implementer' ? 4 : 9) * 60_000,
      };
    });
    return {
      sessionBranches: { ...state.sessionBranches, [HERO_SESSION_ID]: BRANCH },
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [HERO_SESSION_ID]: (state.sessionProjectMounts[HERO_SESSION_ID] ?? []).map((mount) => ({
          ...mount,
          branch: BRANCH,
        })),
      },
      sessions: state.sessions
        .filter((session) => session.id !== OVERVIEW_ID)
        .map((session) =>
          session.id === HERO_SESSION_ID
            ? { ...session, goal: GOAL, state: { kind: 'running' as const, runId: RUN, startedAt } }
            : session,
        ),
      shellStage:
        workspaceId === null
          ? state.shellStage
          : { ...state.shellStage, [workspaceId]: { kind: 'leaf' as const, id: HERO_SESSION_ID } },
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [HERO_SESSION_ID]: agents },
      autoTreeViews: {
        [HERO_SESSION_ID]: [{ ...chat.view, delegations, phase: 'waiting' as const }],
      },
      agentTurnState: {
        [AUTO_ROOT_ID]: {
          kind: 'running' as const,
          runId: RUN_TWO,
          startedAt: iso({ minutes: 1 }),
        },
      },
      transcripts: { [AUTO_ROOT_ID]: EVENTS },
      sessionTurnSpans: { ...state.sessionTurnSpans, [HERO_SESSION_ID]: [] },
      terminalTabs: { [HERO_SESSION_ID]: [shellTab] },
    };
  });
  const store = useAppStore.getState();
  store.rememberTerminalScope({ sessionId: HERO_SESSION_ID, cwd: CWD });
  store.openDrawer({
    kind: 'terminal',
    sessionId: HERO_SESSION_ID,
    payload: { terminalId: SHELL },
  });
  store.openDrawer({
    kind: 'file-diff',
    sessionId: HERO_SESSION_ID,
    payload: { source: { kind: 'worktree', worktreePath: API_PATH }, path: null },
  });
  useAppStore.setState((state) => ({
    drawerGrid: { ...state.drawerGrid, bottom: { keys: ['terminal'] } },
  }));
};
