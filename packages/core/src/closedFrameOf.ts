import { framedPartsOf } from './framedPartsOf';

type Params = {
  readonly text: string;
};

export const closedFrameOf = ({ text }: Params): string => {
  const last = framedPartsOf({ text }).at(-1);
  return last?.kind === 'framed' && last.missingFence !== null
    ? `${text}\n${last.missingFence}`
    : text;
};
