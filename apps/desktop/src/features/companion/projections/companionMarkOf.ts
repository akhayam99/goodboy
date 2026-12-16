import type { StatusMarkSpec } from '@goodboy/ui';
import type { StatusMark } from '../contract/vocabulary';

type Params = {
  readonly mark: StatusMarkSpec;
};

export const companionMarkOf = ({ mark }: Params): StatusMark =>
  mark.kind === 'share'
    ? { kind: 'count', tone: 'merged', text: `${mark.part} of ${mark.whole}` }
    : mark;
