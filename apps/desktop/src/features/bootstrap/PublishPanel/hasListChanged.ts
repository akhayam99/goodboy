import type { PublishPlan } from '../../../shared/lib/folderPublish/publishPlan';

export type AgreedList = {
  readonly listId: string | null;
  readonly commit: string | null;
};

type Params = {
  readonly agreed: AgreedList | null;
  readonly plan: PublishPlan;
};

export const hasListChanged = ({ agreed, plan }: Params): boolean => {
  if (agreed === null || plan.listId === agreed.listId) {
    return false;
  }
  return agreed.commit === null || plan.settledCommit !== agreed.commit;
};
