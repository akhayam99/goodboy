const timers = new Map<number, ReturnType<typeof setTimeout>>();

type ArmParams = {
  readonly pid: number;
  readonly delayMs: number;
  readonly fire: () => void;
};

type PidParams = {
  readonly pid: number;
};

export const armStopTimer = ({ pid, delayMs, fire }: ArmParams): void => {
  timers.set(pid, setTimeout(fire, delayMs));
};

export const clearStopTimer = ({ pid }: PidParams): void => {
  const timer = timers.get(pid);
  if (timer === undefined) {
    return;
  }
  clearTimeout(timer);
  timers.delete(pid);
};
