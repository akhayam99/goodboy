import { ANSI_PATTERN } from './ansiPattern';

type Params = {
  readonly text: string;
};

const LOOPBACK_URL =
  /https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|\[::1\]|0\.0\.0\.0):\d{2,5}[^\s'"<>)\]]*/g;

export const printedUrlsOf = ({ text }: Params): ReadonlyArray<string> =>
  [...text.replace(ANSI_PATTERN, '').matchAll(LOOPBACK_URL)].map((match) => match[0]);
