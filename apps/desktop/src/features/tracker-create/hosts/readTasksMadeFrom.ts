import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { CreatedTask } from '../trackerCreateTypes';

type Params = {
  readonly permalink: string;
};

export const readTasksMadeFrom = async ({
  permalink,
}: Params): Promise<ReadonlyArray<CreatedTask>> =>
  invokeCommand<ReadonlyArray<CreatedTask>>('issues_made_from', { source: permalink });
