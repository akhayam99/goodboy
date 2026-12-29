type Params = {
  readonly limitMs: number;
};

type TimeLimit = {
  readonly timeUp: Promise<void>;
  readonly clear: () => void;
};

export const timeLimitOf = ({ limitMs }: Params): TimeLimit => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeUp = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs);
  });
  return {
    timeUp,
    clear: () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
    },
  };
};
