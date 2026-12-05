import { useAppStore } from '../../../../store';
import { navigate } from '../../../../store/slices/navigation/navigate';
import type { NavigateParams } from '../../../../store/slices/navigation/types';

export const studioOnlyNavigate = () => {
  const open = navigate(useAppStore.setState, useAppStore.getState);
  return (params: NavigateParams): void => {
    if (params.studio !== undefined) {
      open(params);
    }
  };
};
