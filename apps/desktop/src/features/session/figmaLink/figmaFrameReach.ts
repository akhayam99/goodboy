import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly provider: string;
  readonly workingDir: string;
  readonly permissionMode: string;
};

export const figmaFrameReach = async ({
  provider,
  workingDir,
  permissionMode,
}: Params): Promise<boolean> => {
  try {
    return await invokeCommand<boolean>('figma_reach', {
      provider,
      workingDir,
      permissionMode,
    });
  } catch {
    return false;
  }
};
