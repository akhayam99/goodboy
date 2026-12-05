import { useAppStore } from '../../store';
import { shellPanelsOf } from '../../store/slices/drawer/shellPanelsOf';

type Params = {
  readonly key: string;
};

export const closeShellPanel = ({ key }: Params): void => {
  const state = useAppStore.getState();
  const entry = shellPanelsOf({ state })
    .tools.flat()
    .find((panel) => panel.kind === key);
  if (entry === undefined) {
    return;
  }
  state.closeDrawerEntry({ entry });
};
