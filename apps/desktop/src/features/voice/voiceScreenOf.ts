import type { VoiceScreen } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import { railPlaceOf } from '../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../shared/navigation/selectColumnPlace';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';

const MAX_TITLES = 12;
const MAX_TITLE_LENGTH = 80;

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

const titlesOf = ({ state, sessionId }: Params): ReadonlyArray<string> => {
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  if (sessionId !== null && session !== undefined) {
    const agents = state.sessionPhaseRuns[sessionId] ?? [];
    const tasks = state.sessionExternalTasks[sessionId] ?? [];
    return [
      sessionTitle({ session }),
      ...tasks.map((task) => `Linked task ${task.identifier}: ${task.title}`),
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

export const voiceScreenOf = ({ state, sessionId }: Params): VoiceScreen => ({
  place: railPlaceOf({ place: selectColumnPlace({ state }) }),
  titles: titlesOf({ state, sessionId })
    .map((text) => titleLineOf({ text }))
    .filter((text) => text !== '')
    .slice(0, MAX_TITLES),
});
