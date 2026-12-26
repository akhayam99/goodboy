import type { AppStore } from '../../../store/store';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { textLanguageOf } from './textLanguageOf';

const RECENT_PHRASES = 6;

type Params = {
  readonly state: AppStore;
  readonly turnId: string | null;
};

export const recentLanguagesOf = ({ state, turnId }: Params): ReadonlyArray<string> => {
  const current = turnId === null ? undefined : state.voiceTurns[turnId];
  const workspaceId = current === undefined ? voiceWorkspaceOf({ state }) : current.workspaceId;
  const languages: Array<string> = [];
  for (const id of state.voiceTurnIds) {
    const turn = state.voiceTurns[id];
    if (id === turnId || turn === undefined || turn.workspaceId !== workspaceId) {
      continue;
    }
    const [heard] = turn.languages;
    if (heard === undefined) {
      continue;
    }
    languages.push(textLanguageOf({ text: turn.said }) ?? heard);
    if (languages.length === RECENT_PHRASES) {
      break;
    }
  }
  return languages;
};
