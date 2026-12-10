import type { SessionId } from '@goodboy/types';
import { figmaFrameRefusalText } from './figmaFrameRefusalText';
import { parseFigmaFrameUrl } from './parseFigmaFrameUrl';
import { saveFigmaFrame, type FigmaFrameSaveResult } from './saveFigmaFrame';

type Params = {
  readonly sessionId: SessionId;
  readonly text: string;
};

export const linkFigmaFrame = async ({
  sessionId,
  text,
}: Params): Promise<FigmaFrameSaveResult> => {
  const parsed = parseFigmaFrameUrl({ text });
  if (parsed.kind === 'refused') {
    return { isSaved: false, message: figmaFrameRefusalText({ reason: parsed.reason }) };
  }
  return saveFigmaFrame({ sessionId, url: parsed.frame.url });
};
