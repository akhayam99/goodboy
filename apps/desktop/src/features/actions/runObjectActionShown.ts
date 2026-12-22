import { formatError } from '@goodboy/ui';
import { runObjectAction } from './registry';
import type { ActionEnv, ObjectTarget } from './types';

type Params = {
  readonly target: ObjectTarget;
  readonly actionId: string;
  readonly env: ActionEnv;
  readonly choice?: string | null;
};

export const runObjectActionShown = async ({
  target,
  actionId,
  env,
  choice = null,
}: Params): Promise<void> => {
  try {
    await runObjectAction({ target, actionId, env, choice });
  } catch (error) {
    env.showToast({
      kind: 'warning',
      title: "Couldn't finish that",
      message: formatError(error),
    });
  }
};
