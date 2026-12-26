type Params = {
  readonly detailsUrl: string | null;
};

export type ActionsJob = {
  readonly repository: string;
  readonly runId: string;
  readonly jobId: string;
};

const JOB_URL = /^https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/actions\/runs\/(\d+)\/job\/(\d+)$/;

export const actionsJobOf = ({ detailsUrl }: Params): ActionsJob | null => {
  const match = JOB_URL.exec(detailsUrl ?? '');
  const runId = match?.[2];
  const jobId = match?.[3];
  const repository = match?.[1];
  if (repository === undefined || runId === undefined || jobId === undefined) {
    return null;
  }
  return { repository: repository.toLowerCase(), runId, jobId };
};
