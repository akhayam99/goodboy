import type { AppStore } from '../../../store/store';
import { readTarget } from './readTarget';
import { replyTargetOf } from './replyTargetOf';

type Params = {
  readonly getState: () => AppStore;
};

export const readInCalls = async ({ getState }: Params): Promise<void> => {
  const key = getState().voiceReplyNote?.key ?? null;
  const isSaved = await getState().setReplyInCalls({ isOn: true });
  const target = replyTargetOf({ state: getState() });
  if (!isSaved || target === null || target.key !== key) {
    return;
  }
  await readTarget({ target, getState });
};
