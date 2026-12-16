type Params = {
  readonly x: number;
  readonly y: number;
};

export const dragPointIsOutside = ({ x, y }: Params): boolean =>
  x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight;
