import type { PlanWithCount } from '@goodboy/types';
import { planConsumerLabel, resolvePlanConsumer } from '../../../shared/utils/planConsumer';

type Params = {
  readonly plan: PlanWithCount | null;
};

export const planRunHistoryOf = ({ plan }: Params): string | null => {
  const consumer = plan?.lastConsumer ?? null;
  if (plan === null || consumer === null || plan.consumptionCount === 0) {
    return null;
  }
  const { name } = resolvePlanConsumer({ agentId: consumer.agentId, agentName: consumer.name });
  return planConsumerLabel({ name, count: plan.consumptionCount });
};
