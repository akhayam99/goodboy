type Params = {
  readonly requestIndex: number;
};

export const youMarkerIdOf = ({ requestIndex }: Params): string => `you:${requestIndex}`;
