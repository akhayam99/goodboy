import type { FigmaFrameRefusal } from './parseFigmaFrameUrl';

type Params = {
  readonly reason: FigmaFrameRefusal;
};

const TEXT: Record<FigmaFrameRefusal, string> = {
  not_a_url: 'Paste a full figma.com link.',
  not_figma: 'Only figma.com links can be linked.',
  no_file_key: 'This link has no Figma file in it.',
  no_node_id: 'Select a frame in Figma and copy its link, so the link has a node id.',
};

export const figmaFrameRefusalText = ({ reason }: Params): string => TEXT[reason];
