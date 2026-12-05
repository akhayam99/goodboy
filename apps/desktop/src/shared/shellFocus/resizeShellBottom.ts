import { useAppStore } from '../../store';

type Params = {
  readonly height: number;
};

export const resizeShellBottom = ({ height }: Params): void => {
  useAppStore.getState().resizeDockBottom({ height });
};
