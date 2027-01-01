import { invokeCommand } from '../invokeCommand';
import type { PublishPlan } from './publishPlan';

type Params = {
  readonly path: string;
};

export const readPublishPlan = ({ path }: Params): Promise<PublishPlan> =>
  invokeCommand<PublishPlan>('folder_git_publish_plan', { path });
