type Params = {
  readonly remainingMs: number;
};

export const countdownOf = ({ remainingMs }: Params): string => {
  const total = Math.max(0, Math.ceil(remainingMs / 1_000));
  const seconds = String(total % 60).padStart(2, '0');
  return `${Math.floor(total / 60)}:${seconds}`;
};
