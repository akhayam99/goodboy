import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly provider: string;
  readonly workingDir: string;
};

export const figmaFrameReach = async ({ provider, workingDir }: Params): Promise<boolean> => {
  try {
    return await invokeCommand<boolean>('figma_reach', { provider, workingDir });
  } catch {
    return false;
  }
};
