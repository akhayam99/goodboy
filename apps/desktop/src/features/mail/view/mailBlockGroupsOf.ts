import type { MailBlock } from './mailProseTypes';

type Params = { readonly blocks: ReadonlyArray<MailBlock> };

export const mailBlockGroupsOf = ({ blocks }: Params): ReadonlyArray<ReadonlyArray<MailBlock>> => {
  const groups: Array<Array<MailBlock>> = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (block.kind === 'item' && last?.[0]?.kind === 'item') {
      last.push(block);
      continue;
    }
    groups.push([block]);
  }
  return groups;
};
