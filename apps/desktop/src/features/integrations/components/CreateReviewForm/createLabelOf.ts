type Params = {
  readonly label: string;
  readonly isPushing: boolean;
};

export const createLabelOf = ({ label, isPushing }: Params): string =>
  isPushing ? `Push and ${label.charAt(0).toLowerCase()}${label.slice(1)}` : label;
