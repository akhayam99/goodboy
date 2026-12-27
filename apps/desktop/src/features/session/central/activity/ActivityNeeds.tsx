import { useMemo } from 'react';
import type { Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useOverviewModel } from '../../components/SessionOverviewPane/useOverviewModel';
import { QuestionsPane } from '../../components/SessionWorkspace/parts/QuestionsPane';
import { ActivityWaitRow } from './ActivityWaitRow';
import { waitRowsOf } from './waitRowsOf';

type Props = {
  readonly session: Session;
};

export const ActivityNeeds = ({ session }: Props) => {
  const { needsYou } = useOverviewModel({ session });
  const agents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const kindOverrides = useAppStore((state) => state.agentKindOverride);
  const waits = useMemo(
    () => waitRowsOf({ items: needsYou, agents, kindOverrides }),
    [agents, kindOverrides, needsYou],
  );
  return (
    <QuestionsPane
      session={session}
      waits={waits.map((wait) => (
        <ActivityWaitRow key={wait.id} sessionId={session.id} wait={wait} />
      ))}
    />
  );
};
