type Params = {
  readonly text: string;
};

export const withFullStopOf = ({ text }: Params): string => {
  const trimmed = text.trim();
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};
