type Params = {
  readonly workspaceId: string;
  readonly projectId?: string;
  readonly issueId: string;
  readonly field: 'status' | 'assignee';
  readonly run: () => Promise<void>;
};

const tails = new Map<string, Promise<void>>();

const noop = (): void => undefined;

export const enqueueLinearSave = ({
  workspaceId,
  projectId,
  issueId,
  field,
  run,
}: Params): Promise<void> => {
  const key = JSON.stringify([workspaceId, projectId ?? null, issueId, field]);
  const previous = tails.get(key) ?? Promise.resolve();
  const result = previous.then(run, run);
  const tail = result.then(noop, noop).then(() => {
    if (tails.get(key) === tail) {
      tails.delete(key);
    }
  });
  tails.set(key, tail);
  return result;
};
