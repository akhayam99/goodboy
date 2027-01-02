import { useCallback } from 'react';
import { brandId, type SessionId, type WorkspaceGitStatus } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../../store';
import { dockWorkspaceOf } from '../../../../../../store/slices/drawer/dockGridMemory/dockWorkspaceOf';
import { dockGridOwner } from '../../../../../../store/slices/drawer/dockGridWrites';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import { stagePlaceIdOf } from '../../../../../../store/slices/shellStage/stagePlaceIdOf';
import { openViewBeside } from '../../../../../../shared/navigation/openViewBeside';
import { sessionTerminalOwner } from '../../../../../../store/slices/terminal/terminalOwner';
import { ActivityRunScene } from '../../ActivityRunScene';
import { SESSION, SESSION_ID } from '../../activityRunSeed';
import { sceneParam, sceneParamList } from '../../audit/sceneParams';
import { mockSceneIpc } from '../../mockSceneIpc';
import { shellPromptLines, terminalSnapshotAnswer } from '../../terminalSceneOutput';
import { cloneSessionSeed } from '../stage-split/cloneSessionSeed';
import { SceneMainRegion } from '../stage-split/SceneMainRegion';
import { STAGE_SIBLING_IDS } from '../stage-split/stageSplitTrees';
import { createSceneValues } from './createSceneValues';

const LEDGER = '~/code/harborline/ledger-core';
const SHELL = brandId<TerminalTabId>({ value: `${SESSION_ID}::dock` });
const CLEAN_REPO: WorkspaceGitStatus = {
  state: 'ready',
  branch: 'main',
  headSubject: 'Keep one credit for each refund',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/main',
  inProgress: null,
};
const EMPTY_LISTS: ReadonlyArray<string> = ['browser_tab_list', 'browser_tab_trail'];

const SHELL_TAB: TerminalTab = {
  id: SHELL,
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title: 'shell',
  cwd: LEDGER,
  status: 'running',
  createdAt: 0,
};

const seedGrid = async (): Promise<void> => {
  const answer = createSceneValues({
    sessionIds: () => useAppStore.getState().sessions.map((session) => session.id),
  });
  mockSceneIpc((command, payload) => {
    if (command === 'terminal_snapshot') {
      return terminalSnapshotAnswer({ lines: shellPromptLines({ folder: 'ledger-core' }) });
    }
    if (command === 'project_git_status') {
      return CLEAN_REPO;
    }
    return EMPTY_LISTS.includes(command) ? [] : answer({ command, payload });
  });
  const initial = useAppStore.getInitialState();
  useAppStore.setState({
    navigate: initial.navigate,
    loadSessionMounts: async () => [],
    currentSessionId: SESSION_ID,
  });
  STAGE_SIBLING_IDS.forEach((id) =>
    cloneSessionSeed({
      fromId: SESSION_ID,
      toId: brandId<SessionId>({ value: id }),
      goal: sessionById(useAppStore.getState().sessions, id)?.goal ?? id,
    }),
  );
  useAppStore.setState({ terminalTabs: { [SESSION_ID]: [SHELL_TAB] } });
  const store = useAppStore.getState();
  dockGridOwner.take({ workspaceId: dockWorkspaceOf({ state: store }) });
  store.rememberTerminalScope({ sessionId: SESSION_ID, cwd: LEDGER });
  const tools = sceneParamList({ key: 'tools', separator: ',' });
  if (tools.includes('browser')) {
    store.openDrawer({ kind: 'browser', sessionId: null, payload: null });
  }
  if (tools.includes('terminal')) {
    store.openDrawer({ kind: 'terminal', sessionId: SESSION_ID, payload: { terminalId: SHELL } });
  }
  const views = Number(sceneParam({ key: 'views' }) ?? '1');
  for (const id of STAGE_SIBLING_IDS.slice(0, Math.max(0, views - 1))) {
    await store.openBesideOnStage({
      workspaceId: SESSION.workspaceId,
      anchorId: SESSION_ID,
      viewId: brandId<SessionId>({ value: id }),
      side: 'right',
      title: '',
    });
  }
  for (const name of sceneParamList({ key: 'places', separator: ',' })) {
    const viewId = stagePlaceIdOf({ id: `@${name}` });
    if (viewId !== null) {
      await openViewBeside({ viewId });
    }
  }
};

const renderMain = () => <SceneMainRegion />;

export const GridLiveScene = () => {
  const seed = useCallback(() => void seedGrid(), []);
  return <ActivityRunScene onSeeded={seed} isPageFollowed renderMain={renderMain} />;
};
