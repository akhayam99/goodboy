import { useMemo, type ReactElement } from 'react';
import type { AgentId, Session, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AgentKind } from '../../../agent-kind';
import { useQuestionsLens } from '../../../hooks/useQuestionsLens';
import { openQuestion } from '../../../openQuestion';
import { ContextLoadFailure } from '../../ContextDrawer/ContextLoadFailure';
import { NAMES } from '../../../../../shared/utils/names';
import { QuestionsGrid } from './QuestionsGrid';
import { questionGroupsOf, type QuestionGroups } from './questionsLensModel';

type Props = {
  readonly session: Session;
  readonly waits?: ReadonlyArray<ReactElement>;
};

const NO_GROUPS: QuestionGroups = { waiting: [], answered: [] };

const NO_WAITS: ReadonlyArray<ReactElement> = [];

const NO_KIND_OVERRIDES: Readonly<Record<AgentId, AgentKind>> = {};

const TITLE = NAMES.questions;

export const QuestionsPane = ({ session, waits = NO_WAITS }: Props) => {
  const sessionId: SessionId = session.id;
  const { model, agents, isLoaded, hasLoadError, reload } = useQuestionsLens({
    sessionId,
    load: 'on-mount',
  });
  const kindOverrides = useAppStore((s) => s.agentKindOverride ?? NO_KIND_OVERRIDES);
  const groups = useMemo(
    () => (isLoaded ? questionGroupsOf({ model }) : NO_GROUPS),
    [isLoaded, model],
  );

  const hasLoadFailed = !isLoaded && hasLoadError;
  if (hasLoadFailed && waits.length === 0) {
    return <ContextLoadFailure title={TITLE} onRetry={reload} />;
  }

  if (waits.length + groups.waiting.length + groups.answered.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={TITLE}
      data-activity-questions=""
      className="flex min-w-0 flex-col gap-tight"
    >
      {hasLoadFailed ? <ContextLoadFailure title={TITLE} onRetry={reload} /> : null}
      <QuestionsGrid
        sessionId={sessionId}
        groups={groups}
        waits={waits}
        agents={agents}
        kindOverrides={kindOverrides}
        onOpen={({ questionId }) =>
          openQuestion({ state: useAppStore.getState(), sessionId, questionId })
        }
      />
    </section>
  );
};
