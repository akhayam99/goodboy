import { useMemo } from 'react';
import type { Session } from '@goodboy/types';
import { useAskerNoun } from '../../../../store/hooks/useAskerNoun';
import { useOverviewModel } from '../../components/SessionOverviewPane/useOverviewModel';
import { QuestionsPane } from '../../components/SessionWorkspace/parts/QuestionsPane';
import { ActivityWaitRow } from './ActivityWaitRow';
import { waitRowsOf } from './waitRowsOf';

type Props = {
  readonly session: Session;
};

export const ActivityNeeds = ({ session }: Props) => {
  const { needsYou } = useOverviewModel({ session });
  const asking = needsYou.find((item) => item.kind === 'permission');
  const askerNoun = useAskerNoun({
    sessionId: session.id,
    agentId: asking?.kind === 'permission' ? asking.permission.agentId : null,
  });
  const waits = useMemo(() => waitRowsOf({ items: needsYou, askerNoun }), [askerNoun, needsYou]);
  return (
    <QuestionsPane
      session={session}
      waits={waits.map((wait) => (
        <ActivityWaitRow key={wait.id} sessionId={session.id} wait={wait} />
      ))}
    />
  );
};
