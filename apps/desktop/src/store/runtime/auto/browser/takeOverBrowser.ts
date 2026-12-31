import type { AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import type { BrowserJob } from './browserJobOf';
import { retireBrowserAsks } from './retireBrowserAsks';

type Params = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  job: BrowserJob;
}>;

export const takeOverBrowser = async ({ ctx, treeId, job }: Params): Promise<void> => {
  await retireBrowserAsks({ ctx, treeId, exceptId: job.id });
  if (job.offer !== null) {
    ctx.ports.offerBrowserStart(job.offer);
  }
};
