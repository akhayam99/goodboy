import type { AutoPorts } from '../ports';

type Params = {
  readonly ports: AutoPorts;
  readonly worktreePath: string;
  readonly branch: string;
};

export const onlineShaOf = async ({
  ports,
  worktreePath,
  branch,
}: Params): Promise<string | null> => {
  const [read] = await Promise.allSettled([ports.readRemoteHead({ worktreePath, branch })]);
  return read.status === 'fulfilled' && read.value.kind === 'sha' ? read.value.sha : null;
};
