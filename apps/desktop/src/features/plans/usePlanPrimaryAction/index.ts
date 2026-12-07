import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ArtifactComment, PlanWithCount, SessionId } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isPlanHeldByAuto } from '../../auto/isPlanHeldByAuto';
import { afterDraftSaves } from '../planComments/afterDraftSaves';
import { planPrimaryOf, type PlanPrimary } from '../planPrimaryOf';
import { plannerQuestionsOf } from '../plannerQuestions';
import type { PlanRevising } from '../planRevising';
import { unsentCommentsConfirmOf, type UnsentCommentsConfirm } from '../unsentCommentsConfirmOf';
import { usePlanRun } from '../usePlanRun';

const NO_COMMENTS: ReadonlyArray<ArtifactComment> = [];
const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];

type Params = Readonly<{
  sessionId: SessionId;
  plan: PlanWithCount;
  revising: PlanRevising;
  isRunning: boolean;
}>;

export type PlanApproveConfirm = Readonly<{
  prompt: UnsentCommentsConfirm;
  confirm: () => Promise<void>;
  cancel: () => void;
}>;

export type PlanPrimaryAction = Readonly<{
  primary: PlanPrimary;
  drafts: ReadonlyArray<ArtifactComment>;
  isBusy: boolean;
  error: string | null;
  confirm: PlanApproveConfirm | null;
  press: () => void;
}>;

export const usePlanPrimaryAction = ({
  sessionId,
  plan,
  revising,
  isRunning,
}: Params): PlanPrimaryAction => {
  const comments = useAppStore((state) => state.artifactComments[sessionId]) ?? NO_COMMENTS;
  const openQuestions = useSessionOpenQuestions(sessionId);
  const plannerQuestionCount = plannerQuestionsOf({ questions: openQuestions, plan }).length;
  const reportError = useAppStore((state) => state.reportError);
  const planRun = usePlanRun({ sessionId, planId: plan.id });
  const [isConfirming, setIsConfirming] = useState(false);

  const drafts = useMemo(
    () =>
      comments.filter((comment) => comment.artifactId === plan.id && comment.status === 'draft'),
    [comments, plan.id],
  );
  const isHeldByAuto = useAppStore((state) =>
    isPlanHeldByAuto({ views: state.autoTreeViews[sessionId] ?? NO_VIEWS, planId: plan.id }),
  );
  const primary = useMemo(
    () =>
      planPrimaryOf({
        plan,
        drafts,
        revising,
        isRunning,
        plannerQuestionCount,
        isHeldByAuto,
      }),
    [plan, drafts, revising, isRunning, plannerQuestionCount, isHeldByAuto],
  );

  const start = useCallback(async () => {
    if (primary.kind === 'run') {
      await planRun.run();
    }
  }, [planRun, primary.kind]);

  const prompt = useMemo(
    () => unsentCommentsConfirmOf({ primary, count: drafts.length }),
    [drafts.length, primary],
  );

  const latest = useRef({ prompt, start });
  latest.current = { prompt, start };

  const press = useCallback(() => {
    afterDraftSaves({
      artifactId: plan.id,
      run: () => {
        if (latest.current.prompt !== null) {
          setIsConfirming(true);
          return;
        }
        void latest.current.start();
      },
      onBlocked: ({ title, message }) => {
        void reportError({ recovery: CHECK_STATE, title, error: new Error(message), sessionId });
      },
    });
  }, [plan.id, reportError, sessionId]);

  const confirm = useMemo<PlanApproveConfirm | null>(() => {
    if (!isConfirming || prompt === null) {
      return null;
    }
    return {
      prompt,
      confirm: async () => {
        await start();
        setIsConfirming(false);
      },
      cancel: () => setIsConfirming(false),
    };
  }, [isConfirming, prompt, start]);

  return {
    primary,
    drafts,
    isBusy: planRun.isSpawning,
    error: planRun.error,
    confirm,
    press,
  };
};
