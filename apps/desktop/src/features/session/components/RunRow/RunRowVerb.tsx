import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { SessionRunVerb } from '../../sessionRunsOf';
import { RunContinueVerb } from './RunContinueVerb';

type Props = {
  readonly session: Session;
  readonly verb: SessionRunVerb;
  readonly isBusy: boolean;
  readonly onPress: () => void;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const RunRowVerb = ({ session, verb, isBusy, onPress }: Props) => {
  const agent = useAppStore(
    (state) =>
      (state.sessionPhaseRuns[session.id] ?? NO_AGENTS).find(
        (candidate) => candidate.id === verb.agentId,
      ) ?? null,
  );
  if (agent === null) {
    return null;
  }
  return <RunContinueVerb session={session} agent={agent} isBusy={isBusy} onPress={onPress} />;
};
