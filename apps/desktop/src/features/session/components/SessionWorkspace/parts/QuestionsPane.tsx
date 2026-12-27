import { useMemo } from 'react';
import type { AgentId, Session, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AgentKind } from '../../../agent-kind';
import { useQuestionsLens } from '../../../hooks/useQuestionsLens';
import { openQuestion } from '../../../openQuestion';
import { ContextLoadFailure } from '../../ContextDrawer/ContextLoadFailure';
import { NAMES } from '../../../../../shared/utils/names';
import { QuestionsGrid } from './QuestionsGrid';
import { questionGroupsOf } from './questionsLensModel';

type Props = {
  readonly session: Session;
};

const NO_KIND_OVERRIDES: Readonly<Record<AgentId, AgentKind>> = {};

const TITLE = NAMES.questions;

export const QuestionsPane = ({ session }: Props) => {
  const sessionId: SessionId = session.id;
  const { model, agents, isLoaded, hasLoadError, reload } = useQuestionsLens({
    sessionId,
    load: 'on-mount',
  });
  const kindOverrides = useAppStore((s) => s.agentKindOverride ?? NO_KIND_OVERRIDES);
  const groups = useMemo(() => questionGroupsOf({ model }), [model]);

  if (!isLoaded && hasLoadError) {
    return <ContextLoadFailure title={TITLE} onRetry={reload} />;
  }

  if (!isLoaded || groups.waiting.length + groups.answered.length === 0) {
    return null;
  }

  return (
    <section aria-label={TITLE} data-activity-questions="" className="min-w-0">
      <QuestionsGrid
        sessionId={sessionId}
        groups={groups}
        agents={agents}
        kindOverrides={kindOverrides}
        onOpen={({ questionId }) =>
          openQuestion({ state: useAppStore.getState(), sessionId, questionId })
        }
      />
    </section>
  );
};
