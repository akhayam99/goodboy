import type { PaneNode } from '@goodboy/ui';
import { stagePlaceOf } from '../../../../store/slices/shellStage/stagePlaceOf';
import { stagePlaceWordsOf } from '../../../../store/slices/shellStage/stagePlaceWordsOf';

type Params = {
  readonly title: string;
  readonly id: string;
  readonly tree: PaneNode;
};

export const stageLabelOf = ({ title, id, tree }: Params): string => {
  const place = stagePlaceOf({ tree, id });
  return place === null ? title : `${title}, ${stagePlaceWordsOf({ place })}`;
};
