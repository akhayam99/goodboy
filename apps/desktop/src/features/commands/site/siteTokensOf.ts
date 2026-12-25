import { foldOf } from '../fastLane/foldOf';

type Params = {
  readonly text: string;
};

const SPACES = /[\s'’]+/u;

export const siteTokensOf = ({ text }: Params): ReadonlyArray<string> =>
  text
    .split(SPACES)
    .map((word) => foldOf({ text: word }))
    .filter((key) => key !== '');
