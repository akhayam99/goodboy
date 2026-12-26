import type { AutoPorts } from './ports';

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
  try {
    const read = await ports.readRemoteHead({ worktreePath, branch });
    return read.kind === 'sha' ? read.sha : null;
  } catch {
    return null;
  }
};
