import { useCallback, useEffect, useRef, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { linkFigmaFrame } from '../../../../../session/figmaLink/linkFigmaFrame';
import {
  saveFigmaFrame,
  type FigmaFrameSaveResult,
} from '../../../../../session/figmaLink/saveFigmaFrame';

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
  const latestRequest = useRef(0);

  useEffect(() => {
    latestRequest.current += 1;
    setError(null);
    setIsBusy(false);
  }, [sessionId]);

  const settle = useCallback(async (run: () => Promise<FigmaFrameSaveResult>): Promise<boolean> => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setIsBusy(true);
    const result = await run();
    if (request !== latestRequest.current) {
      return false;
    }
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
