import { useAppStore } from '../../store';
import { toolKindOf } from './toolKindOf';

type Params = {
  readonly key: string;
};

export const maximizeShellPanel = ({ key }: Params): void => {
  const kind = toolKindOf({ key });
  if (kind === undefined) {
    return;
  }
  useAppStore.getState().maximizeDock({ kind });
};
