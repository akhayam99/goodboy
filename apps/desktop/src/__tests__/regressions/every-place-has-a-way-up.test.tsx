// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../shared/components/Toast';
import { installFakeResizeObserver } from '../../test/fakeResizeObserver';
import { clearSceneInvoke } from '../../test/sceneInvoke';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../store/storyHarness';
import { SessionWorkspace } from '../../features/session/components/SessionWorkspace';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import { agentPlace, branchPlace, sessionPlace } from '../../store/slices/navigation/place';
import type { PlaceRequest } from '../../store/slices/navigation/types';
import { crumbsOf } from '../../store/slices/navigation/crumbsOf';
import { SessionHeadContext } from '../../features/session/sessionHeadContext';
import { SessionHead } from '../../app/components/SessionHead';
import { NAMES } from '../../shared/utils/names';
import { LENS_KINDS } from '../../store/slices/session-view/types';
import {
  AGENT_BACKFILL_ID,
  CHAT_ARTIFACTS,
  DYNAMIC_RUN_ID,
  FLOW_MOUNTS,
  FLOW_SESSION,
  FLOW_SESSION_ID,
  NOW,
  SESSIONS,
} from '../../app/components/MockScene/scenes/flow-audit/fixtures';
import { seedShellChrome } from '../../app/components/MockScene/scenes/shellChrome';
import { seedWorkflowRun } from '../../app/components/MockScene/scenes/flow-audit/seeds';
import type { StoryStore } from '../../store/storyHarness';

const SRC = join(__dirname, '..', '..');
const UI_SRC = join(SRC, '..', '..', '..', 'packages', 'ui', 'src');
const CRUMBS = '[data-session-crumbs] li';
const OLD_WAYS_UP = '[data-slot="trail"]';
const FIRST_CRUMB_BACK =
  '[data-session-head] [data-session-crumbs] li:first-child [data-session-back]';
const TITLE_ROW_BACK = '[data-session-head] [data-slot="pane-title-row"] [data-session-back]';
const BACK_ICON = /\b(ArrowLeft|ChevronLeft)\b/;
const ICON_MODULE = /from '(?:@goodboy\/ui\/|(?:\.{1,2}\/)+)icons'/;
const FIRST_MOUNT_PATH = FLOW_MOUNTS[0]?.worktreePath ?? null;
const FIRST_ARTIFACT_ID = CHAT_ARTIFACTS[0]?.id ?? null;

const DRAWER_FRAME = 'packages/ui/src/components/DrawerFrame.tsx';

const drawerFrameParts = (): ReadonlyArray<string> =>
  [
    ...readFileSync(join(UI_SRC, 'components', 'DrawerFrame.tsx'), 'utf8').matchAll(
      /from '\.\/(Drawer\w+)'/g,
    ),
  ].map((match) => `packages/ui/src/components/${match[1] ?? ''}.tsx`);

const WAYS_UP = new Set([
  DRAWER_FRAME,
  ...drawerFrameParts(),
  'app/components/AppTopBar/NavCluster/HistoryArrow.tsx',
  'app/components/SessionHead/SessionCrumbs.tsx',
  'shared/components/StudioShell/StudioBackButton.tsx',
]);

const NOT_A_WAY_UP: Readonly<Record<string, string>> = {
  'features/browser/components/BrowserPane/BrowserAddressRow.tsx':
    "the page's own history in the browser pane, not a way up in Goodboy",
  'features/browser/components/BrowserToolsDock/NetworkDetail.tsx':
    'back from one request to the request list inside the console dock',
  'features/calendar/components/CalendarPage/CalendarMonth.tsx':
    'the previous and next month steppers of the mini month',
  'features/calendar/components/CalendarPage/CalendarToolbar.tsx':
    'the previous and next steppers that page the calendar through weeks and days',
  'features/chat/components/HandoffBlock/HandoffPanel.tsx': 'a pager between handoffs',
  'features/context/components/QuestionsTab/QuestionCard/QuestionPager.tsx':
    'a pager between questions',
  'features/home/layout/HomeWidgetSlot.tsx':
    'the Move earlier and Move later items of a home card, which step it along its row',
  'features/integrations/slack/SlackConnectGuide.tsx': 'the previous step of a setup guide',
  'shared/components/GoneObject.tsx':
    'the empty state of a gone object; the crumbs above it are the way up',
};

const LINKED_WORK =
  'opens the Overview; a linked record is reached from the Linked card, with no list page';

const SESSION_TAB = 'a session tab is the top of its session, so the head shows the tabs';

const PAGELESS: Readonly<Record<string, string>> = {
  'the linear page': LINKED_WORK,
  'the gitlab_issues page': LINKED_WORK,
  'the jira_issues page': LINKED_WORK,
  'the slack_threads page': LINKED_WORK,
  'the workflows page': SESSION_TAB,
  'the orchestrated page': SESSION_TAB,
  'the plans page': SESSION_TAB,
  'the context page': SESSION_TAB,
};

const PLACES: ReadonlyArray<readonly [string, PlaceRequest]> = [
  ...[...LENS_KINDS].map(
    (lens) => [`the ${lens} page`, sessionPlace({ sessionId: FLOW_SESSION_ID, lens })] as const,
  ),
  [
    'a run',
    sessionPlace({
      sessionId: FLOW_SESSION_ID,
      lens: 'workflows',
      target: { kind: 'run', runId: DYNAMIC_RUN_ID },
    }),
  ],
  [
    'an artifact',
    sessionPlace({
      sessionId: FLOW_SESSION_ID,
      lens: 'plans',
      target:
        FIRST_ARTIFACT_ID === null ? null : { kind: 'artifact', artifactId: FIRST_ARTIFACT_ID },
    }),
  ],
  [
    'a GitHub issue',
    sessionPlace({
      sessionId: FLOW_SESSION_ID,
      lens: 'github_issue',
      target: { kind: 'github-issue', issueNumber: 12 },
    }),
  ],
  [
    'an external task',
    sessionPlace({
      sessionId: FLOW_SESSION_ID,
      lens: 'linear',
      target: {
        kind: 'external-task',
        task: { provider: 'linear', externalId: 'CAS-231', projectId: null },
      },
    }),
  ],
  [
    'a diff',
    sessionPlace({
      sessionId: FLOW_SESSION_ID,
      lens: 'files',
      target: { kind: 'diff', mountPath: FIRST_MOUNT_PATH, focus: null },
    }),
  ],
  [
    'a Branch section',
    branchPlace({ sessionId: FLOW_SESSION_ID, mountPath: FIRST_MOUNT_PATH, tab: 'commits' }),
  ],
  [
    'a thread',
    branchPlace({
      sessionId: FLOW_SESSION_ID,
      mountPath: FIRST_MOUNT_PATH,
      tab: 'comments',
      threadId: 'thread-1',
    }),
  ],
  ['an agent', agentPlace({ sessionId: FLOW_SESSION_ID, agentId: AGENT_BACKFILL_ID })],
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  seedWorkflowRun();
  seedShellChrome({
    session: FLOW_SESSION,
    siblings: SESSIONS.filter((candidate) => candidate.id !== FLOW_SESSION.id),
    branches: {},
    telemetryAt: NOW,
    lens: null,
  });
  useAppStore.setState({ currentWorkspaceId: FLOW_SESSION.workspaceId, selectedAgentId: {} });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

const isShown = (node: Element): boolean =>
  node.closest('[inert]') === null && node.closest('[hidden]') === null;

const shownCrumbs = (): ReadonlyArray<string> =>
  [...document.querySelectorAll(CRUMBS)].filter(isShown).map((crumb) => crumb.textContent ?? '');

const headNav = (): string | null =>
  document.querySelector('[data-session-head]')?.getAttribute('data-head-nav') ?? null;

const sourcesOf = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === 'MockScene' || name === '__tests__' ? [] : sourcesOf(path);
    }
    return name.endsWith('.tsx') && !name.includes('.test.') ? [path] : [];
  });

type SourceParams = {
  readonly source: string;
};

const importsBackIcon = ({ source }: SourceParams): boolean =>
  source
    .split(';')
    .filter((statement) => ICON_MODULE.test(statement))
    .some((statement) => BACK_ICON.test(statement));

const keyOf = (path: string): string =>
  path.startsWith(UI_SRC) ? `packages/ui/src/${relative(UI_SRC, path)}` : relative(SRC, path);

describe('every place has a way up', () => {
  it.each(PLACES)('draws the session crumbs or the tabs on %s', async (name, to) => {
    act(() => useAppStore.getInitialState().navigate({ to }));
    const state = useAppStore.getState();
    const labels = crumbsOf({ state, place: captureLocation({ state }).place }).map(
      (crumb) => crumb.label,
    );
    const expected = labels.length === 0 ? labels : [NAMES.board, ...labels];

    render(
      <ToastProvider>
        <SessionHeadContext.Provider value={SessionHead}>
          <SessionWorkspace session={FLOW_SESSION} />
        </SessionHeadContext.Provider>
      </ToastProvider>,
    );

    expect(document.querySelectorAll(OLD_WAYS_UP)).toHaveLength(0);
    if (PAGELESS[name] !== undefined) {
      expect(expected).toEqual([]);
      expect(headNav()).toBe('tabs');
      expect(document.querySelectorAll('[data-session-back]')).toHaveLength(0);
      return;
    }
    expect(expected.length).toBeGreaterThan(1);
    await waitFor(() => expect(shownCrumbs()).toEqual(expected), { timeout: 4_000 });
    expect(headNav()).toBe('crumbs');
    const backs = [...document.querySelectorAll('[data-session-back]')].filter(isShown);
    expect(backs).toHaveLength(1);
    expect(backs[0]?.matches(FIRST_CRUMB_BACK)).toBe(true);
    expect(document.querySelectorAll(TITLE_ROW_BACK)).toHaveLength(0);
    expect(backs[0]?.getAttribute('aria-label')).toBe(`Back to ${NAMES.board}`);
  });

  it('names only walked places as pageless', () => {
    const names = new Set(PLACES.map(([name]) => name));

    expect(Object.keys(PAGELESS).filter((name) => !names.has(name))).toEqual([]);
  });

  it('draws a back arrow or chevron only in the back row, DrawerFrame and the history arrows', () => {
    const offenders = [
      ...sourcesOf(join(SRC, 'app')),
      ...sourcesOf(join(SRC, 'features')),
      ...sourcesOf(join(SRC, 'shared')),
      ...sourcesOf(UI_SRC),
    ]
      .filter((path) => importsBackIcon({ source: readFileSync(path, 'utf8') }))
      .map(keyOf)
      .filter((key) => !WAYS_UP.has(key) && NOT_A_WAY_UP[key] === undefined);

    expect(offenders).toEqual([]);
  });

  it('keeps no allowlist entry whose file lost its back glyph', () => {
    const stale = Object.keys(NOT_A_WAY_UP).filter(
      (key) =>
        !existsSync(join(SRC, key)) ||
        !importsBackIcon({ source: readFileSync(join(SRC, key), 'utf8') }),
    );

    expect(stale).toEqual([]);
  });
});
