import { afterAll } from 'vitest';

type Params = {
  readonly timeZone: string;
};

export const pinTimeZone = ({ timeZone }: Params): void => {
  const previous = process.env['TZ'];
  process.env['TZ'] = timeZone;
  afterAll(() => {
    if (previous === undefined) {
      delete process.env['TZ'];
      return;
    }
    process.env['TZ'] = previous;
  });
};
