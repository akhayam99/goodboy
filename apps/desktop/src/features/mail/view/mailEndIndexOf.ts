import { MAIL_END_WORDS } from './mailEndWords';
import type { MailBlock } from './mailProseTypes';

type Params = {
  readonly blocks: ReadonlyArray<MailBlock>;
  readonly isAutomatic: boolean;
};

type BlockParams = { readonly block: MailBlock };

const MAX_BETWEEN = 2;
const MAX_LOOSE = 120;

const blockTextOf = ({ block }: BlockParams): string => block.runs.map(({ text }) => text).join('');

export const mailEndIndexOf = ({ blocks, isAutomatic }: Params): number | null => {
  let start: number | null = null;
  let hasRights = false;
  let hasLeaving = false;
  let between = 0;
  for (let index = blocks.length - 1; index > 0; index -= 1) {
    const block = blocks[index];
    if (block === undefined || block.kind === 'title') {
      break;
    }
    const text = blockTextOf({ block });
    const isRights = MAIL_END_WORDS.rights.test(text);
    const isLeaving = MAIL_END_WORDS.leaving.test(text);
    if (isRights || isLeaving || MAIL_END_WORDS.notice.test(text)) {
      start = index;
      between = 0;
      hasRights = hasRights || isRights;
      hasLeaving = hasLeaving || isLeaving;
      continue;
    }
    between += 1;
    if (between > MAX_BETWEEN || text.length > MAX_LOOSE) {
      break;
    }
  }
  if (start === null) {
    return null;
  }
  const isCertain = hasRights || (isAutomatic && hasLeaving);
  return isCertain ? start : null;
};
