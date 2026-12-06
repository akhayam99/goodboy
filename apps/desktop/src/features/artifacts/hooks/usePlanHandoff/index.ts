import type { PlanWithCount, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { planHandoffOf, type PlanHandoff } from '../../../plans/planHandoffOf';

type Params = Readonly<{
  sessionId: SessionId;
  plan: PlanWithCount | null;
}>;

export const usePlanHandoff = ({ sessionId, plan }: Params): PlanHandoff => {
  const views = useAppStore((state) => state.autoTreeViews[sessionId] ?? EMPTY_ARRAY);
  return plan === null ? 'none' : planHandoffOf({ plan, views });
};
