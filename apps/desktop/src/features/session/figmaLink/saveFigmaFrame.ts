import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';

type Params = {
  readonly sessionId: SessionId;
  readonly url: string | null;
};

export type FigmaFrameSaveResult =
  { readonly isSaved: true } | { readonly isSaved: false; readonly message: string };

export const saveFigmaFrame = async ({ sessionId, url }: Params): Promise<FigmaFrameSaveResult> => {
  try {
    await useAppStore.getState().setSessionFigmaFrame({ sessionId, url });
    return { isSaved: true };
  } catch (failure) {
    return { isSaved: false, message: `Couldn't save the Figma link. ${formatError(failure)}` };
  }
};
