import type { DrawerGridBottom } from '../state';

type Params = {
  readonly keys: ReadonlyArray<string>;
  readonly height?: number | undefined;
};

type Kept = {
  readonly bottom?: DrawerGridBottom;
};

export const bottomOf = ({ keys, height }: Params): Kept =>
  keys.length === 0 && height === undefined
    ? {}
    : { bottom: { keys, ...(height === undefined ? {} : { height }) } };
