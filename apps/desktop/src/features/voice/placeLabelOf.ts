import { railPlaceOf } from '../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../shared/navigation/selectColumnPlace';
import { NAMES } from '../../shared/utils/names';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';

type Params = {
  readonly state: AppStore;
};

const PLACE_NAMES: Readonly<Record<string, string | undefined>> = {
  board: NAMES.board,
  home: NAMES.home,
  calendar: NAMES.calendar,
  tasks: NAMES.tasks,
  chat: NAMES.chat,
  workflows: NAMES.workflows,
  settings: NAMES.settings,
  voice: NAMES.assistant,
  workspacePage: NAMES.workspacePage,
};

export const placeLabelOf = ({ state }: Params): string => {
  const workspace = state.workspaces.find((candidate) => candidate.id === state.currentWorkspaceId);
  const session =
    state.appStudio === null && state.currentSessionId !== null
      ? sessionById(state.sessions, state.currentSessionId)
      : undefined;
  if (session !== undefined) {
    return sessionTitle({ session });
  }
  const place = railPlaceOf({ place: selectColumnPlace({ state }) });
  const name = PLACE_NAMES[place] ?? `${place.charAt(0).toUpperCase()}${place.slice(1)}`;
  return workspace === undefined ? name : `${name} · ${workspace.name}`;
};
