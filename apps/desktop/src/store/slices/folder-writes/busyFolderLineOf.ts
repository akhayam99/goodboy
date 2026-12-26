import type { Agent, SessionId } from '@goodboy/types';

type Params = {
  readonly holder: string | null;
  readonly sessionPhaseRuns: Readonly<Record<SessionId, ReadonlyArray<Agent>>>;
};

export const busyFolderLineOf = ({ holder, sessionPhaseRuns }: Params): string => {
  const agent = Object.values(sessionPhaseRuns)
    .flat()
    .find((candidate) => candidate.id === holder);
  return agent === undefined
    ? 'Something else writes in this folder now. Try again in a moment.'
    : `${agent.name} writes here. Wait or stop it.`;
};
