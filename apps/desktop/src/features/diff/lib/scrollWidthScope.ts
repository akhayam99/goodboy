type Params = {
  readonly isWide: boolean;
};

export const scrollWidthScope = ({ isWide }: Params): string =>
  isWide ? '[container-type:inline-size]' : 'overflow-x-hidden';
