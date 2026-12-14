import { FIGMA_FRAME_FILE_PREFIX } from './figmaFrameFilePrefix';
import { parseFigmaFrameUrl } from './parseFigmaFrameUrl';

type Params = {
  readonly url: string;
};

export type FigmaFrameFileNames = {
  readonly image: string;
  readonly text: string;
};

const UNSAFE = /[^A-Za-z0-9-]+/g;

export const figmaFrameFileNamesOf = ({ url }: Params): FigmaFrameFileNames | null => {
  const parsed = parseFigmaFrameUrl({ text: url });
  if (parsed.kind !== 'ok') {
    return null;
  }
  const stem = `${FIGMA_FRAME_FILE_PREFIX}${parsed.frame.fileKey}-${parsed.frame.nodeId.replace(UNSAFE, '-')}`;
  return { image: `${stem}.png`, text: `${stem}.md` };
};
