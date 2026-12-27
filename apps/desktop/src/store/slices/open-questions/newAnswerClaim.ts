import type { AnswerClaim } from '@goodboy/types';
import { windowHolder } from '../../runtime/windowHolder';

let count = 0;

export const newAnswerClaim = (): AnswerClaim => {
  count += 1;
  return { atMs: Date.now(), by: `${windowHolder()}:${count}` };
};
