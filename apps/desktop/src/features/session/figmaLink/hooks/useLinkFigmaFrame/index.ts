import { useCallback, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { linkFigmaFrame } from '../../linkFigmaFrame';
import { saveFigmaFrame, type FigmaFrameSaveResult } from '../../saveFigmaFrame';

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

  const settle = useCallback(async (run: () => Promise<FigmaFrameSaveResult>): Promise<boolean> => {
    setIsBusy(true);
    const result = await run();
    setIsBusy(false);
    setError(result.isSaved ? null : result.message);
    return result.isSaved;
  }, []);

  const link = useCallback(
    ({ text }: LinkParams): Promise<boolean> => settle(() => linkFigmaFrame({ sessionId, text })),
    [sessionId, settle],
  );

  const unlink = useCallback(
    (): Promise<boolean> => settle(() => saveFigmaFrame({ sessionId, url: null })),
    [sessionId, settle],
  );
  const clearError = useCallback(() => setError(null), []);

  return { error, isBusy, link, unlink, clearError };
};
