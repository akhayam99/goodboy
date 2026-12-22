import type { AppStore } from '../../store/store';
import { SEED_PHRASES } from './seedPhrases';
import { snapTargetsOf } from './snapTargetsOf';
import { VOICE_VERBS } from './voiceVerbs';
import { SELECTABLE_AGENT_ROLES } from '@goodboy/core/roles';

type Params = {
  readonly state: AppStore;
};

export const MAX_VOCABULARY_NAMES = 64;
export const MAX_VOCABULARY_WORDS = 96;
const MAX_NAME_CHARS = 40;
const AGENT_ROLE_NAMES: ReadonlyArray<string> = SELECTABLE_AGENT_ROLES;

export const vocabularyOf = ({ state }: Params): ReadonlyArray<string> => {
  const sessions = state.sessions
    .filter(
      (session) =>
        session.workspaceId === state.currentWorkspaceId && session.deletedAt === undefined,
    )
    .map((session) => session.goal.trim())
    .filter((goal) => goal.length > 0 && goal.length <= MAX_NAME_CHARS);
  const names = [...snapTargetsOf({ state }), ...AGENT_ROLE_NAMES, ...sessions].slice(
    0,
    MAX_VOCABULARY_NAMES,
  );
  const phrases = SEED_PHRASES.map((seed) => seed.phrase);
  return [...new Set([...VOICE_VERBS, ...names, ...phrases])].slice(0, MAX_VOCABULARY_WORDS);
};
