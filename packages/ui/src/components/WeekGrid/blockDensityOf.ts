export type BlockDensity = 'row' | 'stack' | 'tall';

type Params = {
  readonly heightPx: number;
};

export const BLOCK_STACK_MIN_PX = 42;
export const BLOCK_TALL_MIN_PX = 58;

export const blockDensityOf = ({ heightPx }: Params): BlockDensity => {
  if (heightPx < BLOCK_STACK_MIN_PX) {
    return 'row';
  }
  return heightPx < BLOCK_TALL_MIN_PX ? 'stack' : 'tall';
};
