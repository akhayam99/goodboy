import { vi } from 'vitest';

type PassParams = {
  readonly ms: number;
};

const clock = { ahead: 0 };

const realNow = performance.now.bind(performance);

const startHoldClock = (): void => {
  clock.ahead = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => realNow() + clock.ahead);
};

const passHoldTime = ({ ms }: PassParams): void => {
  clock.ahead += ms;
};

export const holdClock = { start: startHoldClock, pass: passHoldTime };
