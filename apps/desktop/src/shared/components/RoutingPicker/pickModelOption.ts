import type { ModelKey } from '@goodboy/types';

type Params = {
  readonly option: { readonly modelKey?: ModelKey };
  readonly onModel: (modelKey: ModelKey) => void;
};

export const pickModelOption = ({ option, onModel }: Params): void => {
  if (option.modelKey == null) {
    return;
  }
  onModel(option.modelKey);
};
