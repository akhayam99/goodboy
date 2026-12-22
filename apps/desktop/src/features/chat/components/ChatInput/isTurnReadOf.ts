type Params = {
  readonly hasAgent: boolean;
  readonly hasTurnState: boolean;
  readonly hasRows: boolean;
  readonly isLight: boolean;
};

export const isTurnReadOf = ({ hasAgent, hasTurnState, hasRows, isLight }: Params): boolean => {
  if (!hasAgent || hasTurnState) {
    return true;
  }
  return hasRows && !isLight;
};
