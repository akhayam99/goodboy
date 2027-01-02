import { sessionMountViews } from '../../../store/slices/project-mounts/mountRowModel';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { selectDisplayedMount } from '../../../store/slices/project-mounts/selectors';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { AppStore } from '../../../store/store';
import type { ObjectArgKind } from './objectArgKinds';
import type { ScreenContext } from '../plan';
import type { ResolvedValue } from '../resolvedArgs';
import { sessionPullRequestsOf } from './sessionPullRequestsOf';
import { shownPullRequestOf } from './shownPullRequestOf';
import { thingValueOf } from '../answers/thingValueOf';
import { openReportActions } from '../../meetings/report/openReportActions';
import { exploreFilesOf } from '../map/exploreFilesOf';
import { openChatIdOf } from '../../../store/slices/chats/openChatIdOf';

type Params = {
  readonly kind: ObjectArgKind;
  readonly state: AppStore;
  readonly screen: ScreenContext;
};

export const screenValueOf = ({ kind, state, screen }: Params): ResolvedValue | null => {
  if (kind === 'terminalTab') {
    return screen.terminalTabId ?? null;
  }
  const workspaceId =
    screen.workspaceId === undefined ? state.currentWorkspaceId : screen.workspaceId;
  if (kind === 'workspace') {
    return workspaceId;
  }
  if (kind === 'file') {
    return exploreFilesOf({ state }).find((found) => !found.entry.isDir)?.path ?? null;
  }
  if (kind === 'reminder') {
    const open = state.captureEntries.filter(
      (entry) => entry.workspaceId === workspaceId && entry.doneAt === null,
    );
    return open.length === 1 ? (open[0]?.id ?? null) : null;
  }
  if (kind === 'mail') {
    return workspaceId == null ? null : (state.mailOnScreen[workspaceId] ?? null);
  }
  if (kind === 'thread') {
    const thread = workspaceId == null ? null : (state.teamOnScreen[workspaceId] ?? null);
    return workspaceId == null || thread === null
      ? null
      : teamThreadKeyOf({ workspaceId, ...thread });
  }
  if (kind === 'chat') {
    return openChatIdOf({ state });
  }
  if (kind === 'reportAction') {
    const actions = openReportActions({ state });
    return actions.length === 1 ? (actions[0]?.key ?? null) : null;
  }
  const sessionId = screen.sessionId;
  if (sessionId === null) {
    return null;
  }
  if (kind === 'session') {
    return sessionId;
  }
  if (kind === 'worktree') {
    const path = selectDisplayedMount({ state, sessionId })?.worktreePath ?? null;
    return path !== null && state.storageFolders.some((folder) => folder.path === path)
      ? path
      : null;
  }
  if (kind === 'reviewThread') {
    const open = state.drawer;
    return open?.kind === 'conversation' && open.sessionId === sessionId
      ? open.payload.threadId
      : null;
  }
  if (kind === 'thing') {
    return thingValueOf({ kind: 'session', id: sessionId });
  }
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return null;
  }
  if (kind === 'agent') {
    return state.selectedAgentId[sessionId] ?? null;
  }
  if (kind === 'mount') {
    const views = sessionMountViews({ state, sessionId });
    const activeId = state.sessionActiveMount[sessionId] ?? null;
    const active = views.find((candidate) => candidate.id === activeId);
    return active?.id ?? (views.length === 1 ? (views[0]?.id ?? null) : null);
  }
  if (kind === 'project') {
    return session.activeProjectId ?? state.sessionActiveProject[sessionId] ?? null;
  }
  if (kind === 'branch') {
    const mounts = state.sessionMounts[sessionId] ?? [];
    const activeId = state.sessionActiveMount[sessionId] ?? null;
    const mount = mounts.find((candidate) => candidate.id === activeId) ?? mounts[0];
    return mount?.branch ?? state.sessionBranches[sessionId] ?? null;
  }
  if (kind === 'pullRequest') {
    const prs = sessionPullRequestsOf({ state, sessionId });
    const selected = state.sessionSelectedPrNumber[sessionId] ?? null;
    const chosen =
      selected === null ? null : shownPullRequestOf({ state, sessionId, number: selected });
    const pr = prs.length === 1 ? (prs[0] ?? null) : chosen;
    return pr === null ? null : { repo: pr.repo, number: pr.number };
  }
  return null;
};
