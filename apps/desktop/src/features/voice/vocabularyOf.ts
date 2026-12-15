import type { AppStore } from '../../store/store';
import { SEED_PHRASES } from './seedPhrases';

type Params = {
  readonly state: AppStore;
};

const MAX_NAMES = 64;
const MAX_NAME_CHARS = 40;

export const vocabularyOf = ({ state }: Params): ReadonlyArray<string> => {
  const projects = state.projects
    .filter((project) => project.workspaceId === state.currentWorkspaceId)
    .map((project) => project.name);
  const sessions = state.sessions
    .filter(
      (session) =>
        session.workspaceId === state.currentWorkspaceId && session.deletedAt === undefined,
    )
    .map((session) => session.goal.trim())
    .filter((goal) => goal.length > 0 && goal.length <= MAX_NAME_CHARS);
  const names = [...projects, ...sessions].slice(0, MAX_NAMES);
  const words = SEED_PHRASES.map((seed) => seed.phrase);
  return [...new Set([...names, ...words])];
};
