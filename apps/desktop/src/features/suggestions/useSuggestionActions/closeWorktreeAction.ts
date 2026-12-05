import { NAMES } from '../../../shared/utils/names';
import type { SuggestionActions } from '.';

type Params = {
  readonly open: () => void;
};

export const closeWorktreeAction = ({ open }: Params): SuggestionActions['primary'] => ({
  label: NAMES.cleanUpInStorage,
  shortLabel: 'Open Storage',
  isDisabled: false,
  failureTitle: "Couldn't open Storage",
  run: async () => {
    open();
  },
});
