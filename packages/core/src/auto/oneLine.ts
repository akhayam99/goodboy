import { cutAtWord } from '../cutAtWord';

type Params = {
  readonly text: string;
  readonly max?: number;
  readonly tail?: number;
};

export const oneLine = ({ text, max, tail }: Params): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (max === undefined || flat.length <= max) {
    return flat;
  }
  if (tail === undefined) {
    return `${cutAtWord({ text: flat, max }).trimEnd()}...`;
  }
  return `${cutAtWord({ text: flat, max: max - tail }).trimEnd()} ... ${flat.slice(-tail).replace(/^\S{1,400}\s/, '')}`;
};
