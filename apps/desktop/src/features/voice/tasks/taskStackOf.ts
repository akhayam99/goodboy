import type { WorkspaceId } from '@goodboy/types';
import { sentryFetchIssueDetail } from '../../integrations/sentry/client';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly issueId: string;
};

const MAX_FRAMES = 5;

export const taskStackOf = async ({
  workspaceId,
  issueId,
}: Params): Promise<ReadonlyArray<string>> => {
  const { frames } = await sentryFetchIssueDetail(workspaceId, issueId);
  const newest = [...frames].reverse();
  const own = newest.filter((frame) => frame.in_app);
  return (own.length > 0 ? own : newest).slice(0, MAX_FRAMES).map((frame) => {
    const place = `${frame.filename ?? 'unknown file'}${frame.line_no === null ? '' : `:${frame.line_no}`}`;
    return frame.function === null || frame.function === ''
      ? place
      : `${place} in ${frame.function}`;
  });
};
