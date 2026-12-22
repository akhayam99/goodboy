import type { PaneGutter } from '@goodboy/ui';

type Params = {
  readonly gutter: PaneGutter;
};

export const stageGutterKeyOf = ({ gutter }: Params): string =>
  `${gutter.path.join('.')}-${gutter.index}`;
