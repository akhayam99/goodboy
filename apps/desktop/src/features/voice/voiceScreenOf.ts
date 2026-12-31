import type { VoiceScreen } from '@goodboy/core/voice';
import type { SessionExternalTask, SessionId } from '@goodboy/types';
import { siteHostOf } from '../browser/siteHostOf';
import { askKeyOnScreenOf } from '../commands/askKeyOnScreenOf';
import { browserLiveTabOf } from '../commands/map/browserLiveTabOf';
import { threadRowsOf } from '../resolve/reviewRows';
import { railPlaceOf } from '../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../shared/navigation/selectColumnPlace';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';

const MAX_TITLES = 12;
const MAX_TITLE_LENGTH = 80;
const MAX_REMINDERS = 3;
const MAX_COMMENTS = 3;

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
};

type TextParams = {
  readonly text: string;
};

const titleLineOf = ({ text }: TextParams): string => {
  const line = text.split('\n')[0]?.trim() ?? '';
  return line.length > MAX_TITLE_LENGTH ? line.slice(0, MAX_TITLE_LENGTH) : line;
};

type TaskParams = {
  readonly task: Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>;
};

const linkedTaskLineOf = ({ task: { provider, identifier, title } }: TaskParams): string =>
  provider === 'slack' ? 'Linked task: a Slack thread' : `Linked task ${identifier}: ${title}`;

const titlesOf = ({ state, sessionId }: Params): ReadonlyArray<string> => {
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  if (sessionId !== null && session !== undefined) {
    const agents = state.sessionPhaseRuns[sessionId] ?? [];
    const tasks = state.sessionExternalTasks[sessionId] ?? [];
    return [
      `Session open now: ${sessionTitle({ session })}`,
      ...tasks.map((task) => linkedTaskLineOf({ task })),
      ...agents.map((agent) => agent.name),
    ];
  }
  return state.sessions
    .filter(
      (candidate) =>
        candidate.workspaceId === state.currentWorkspaceId && candidate.deletedAt == null,
    )
    .sort((left, right) =>
      (right.lastOpenedAt ?? right.updatedAt).localeCompare(left.lastOpenedAt ?? left.updatedAt),
    )
    .slice(0, MAX_TITLES)
    .map((candidate) => sessionTitle({ session: candidate }));
};

type RemindersParams = {
  readonly state: AppStore;
};

const remindersOf = ({ state }: RemindersParams): ReadonlyArray<string> =>
  state.captureEntries
    .filter(
      (entry) =>
        entry.workspaceId === state.currentWorkspaceId &&
        entry.doneAt === null &&
        entry.kind === 'reminder',
    )
    .slice(0, MAX_REMINDERS)
    .map((entry) => `Reminder: ${entry.text}`);

const openThreadIdOf = ({ state, sessionId }: Params): string | null => {
  const open = state.drawer;
  return open?.kind === 'conversation' && open.sessionId === sessionId
    ? open.payload.threadId
    : null;
};

const reviewCommentsOf = ({ state, sessionId }: Params): ReadonlyArray<string> => {
  if (sessionId === null) {
    return [];
  }
  const openId = openThreadIdOf({ state, sessionId });
  const rows = threadRowsOf({ state, sessionId });
  return [
    ...rows.filter((row) => row.thread.threadId === openId),
    ...rows.filter((row) => row.thread.threadId !== openId),
  ]
    .slice(0, MAX_COMMENTS)
    .map((row) => {
      const head = row.commentThread?.head ?? null;
      const body = row.reviewerNote?.body ?? head?.body ?? row.thread.question ?? '';
      return row.thread.threadId === openId
        ? `Review comment open now: ${body}`
        : `Review comment: ${body}`;
    });
};

const browserPageOf = ({ state }: RemindersParams): ReadonlyArray<string> => {
  const target =
    selectGridTool({ state, kind: 'browser' }) === null ? null : browserLiveTabOf({ state });
  const host = target === null ? null : siteHostOf({ url: target.tab.url });
  return host === null ? [] : [`Browser panel shows a page of ${host}`];
};

const openAskOf = ({ state }: RemindersParams): ReadonlyArray<string> => {
  const key = askKeyOnScreenOf({ state });
  if (key === null) {
    return [];
  }
  return [key.startsWith('thread:') ? 'Slack thread open now' : 'Mail open now'];
};

export const voiceScreenOf = ({ state, sessionId }: Params): VoiceScreen => ({
  place: railPlaceOf({ place: selectColumnPlace({ state }) }),
  titles: [
    ...openAskOf({ state }),
    ...browserPageOf({ state }),
    ...titlesOf({ state, sessionId }),
    ...reviewCommentsOf({ state, sessionId }),
    ...remindersOf({ state }),
  ]
    .map((text) => titleLineOf({ text }))
    .filter((text) => text !== '')
    .slice(0, MAX_TITLES),
});
