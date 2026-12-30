import type { VoiceTurnItem } from '@goodboy/types';
import { PRIVATE_READS } from '../privateReads/PRIVATE_READS';
import { privateReadOf } from '../privateReads/privateReadOf';
import { NOT_AVAILABLE } from '../tools/look/untrusted/NOT_AVAILABLE';
import { readLineOf } from './readLineOf';

type ReadItem = Extract<VoiceTurnItem, { readonly kind: 'read' }>;

type Params = { readonly reads: ReadonlyArray<ReadItem> };

type ToolParams = Pick<ReadItem, 'tool'>;

const isAsked = ({ tool }: ToolParams): boolean => {
  const read = privateReadOf({ tool });
  return read !== null && PRIVATE_READS[read].consent !== null;
};

export const readLinesOf = ({ reads }: Params): ReadonlyArray<string> => {
  const outside = reads.filter((read) => read.isUntrusted);
  const shared = outside.filter((read) => !isAsked(read)).map((read) => read.tool);
  const own = outside
    .filter((read) => isAsked(read) && !read.concluded.startsWith(NOT_AVAILABLE))
    .map((read) => read.concluded);
  return [...(shared.length === 0 ? [] : [readLineOf({ tools: shared })]), ...own];
};
