import { useCallback, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { figmaFrameRefusalText } from '../figmaFrameRefusalText';
import { parseFigmaFrameUrl } from '../parseFigmaFrameUrl';

type Params = {
  readonly sessionId: SessionId;
};

type LinkParams = {
  readonly text: string;
};

type Result = {
  readonly error: string | null;
  readonly isBusy: boolean;
  readonly link: (params: LinkParams) => Promise<boolean>;
  readonly unlink: () => Promise<boolean>;
  readonly clearError: () => void;
};

export const useLinkFigmaFrame = ({ sessionId }: Params): Result => {
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const write = useCallback(
    async (url: string | null): Promise<boolean> => {
      setIsBusy(true);
      try {
        await useAppStore.getState().setSessionFigmaFrame({ sessionId, url });
        setError(null);
        return true;
      } catch (failure) {
        setError(`Couldn't save the Figma link. ${formatError(failure)}`);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [sessionId],
  );

  const link = useCallback(
    async ({ text }: LinkParams): Promise<boolean> => {
      const parsed = parseFigmaFrameUrl({ text });
      if (parsed.kind === 'refused') {
        setError(figmaFrameRefusalText({ reason: parsed.reason }));
        return false;
      }
      return write(parsed.frame.url);
    },
    [write],
  );

  const unlink = useCallback(async (): Promise<boolean> => write(null), [write]);
  const clearError = useCallback(() => setError(null), []);

  return { error, isBusy, link, unlink, clearError };
};
