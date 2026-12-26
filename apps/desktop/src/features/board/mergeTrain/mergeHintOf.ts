import type { PrMergeMethod } from '@goodboy/types';
import { MERGE_METHOD_LABEL } from '../../actions/kinds/mergeMethods';

type Params = {
  readonly method: PrMergeMethod;
};

export const mergeHintOf = ({ method }: Params): string =>
  `${MERGE_METHOD_LABEL[method]}, in this order. You merge. Nothing merges on its own.`;
