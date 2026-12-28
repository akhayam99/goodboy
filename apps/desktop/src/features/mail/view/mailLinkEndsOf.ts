import type { MailBlock, MailRun } from './mailProseTypes';

type Params = { readonly blocks: ReadonlyArray<MailBlock> };

export const mailLinkEndsOf = ({ blocks }: Params): ReadonlySet<MailRun> => {
  const last = new Map<number, MailRun>();
  for (const run of blocks.flatMap(({ runs }) => runs)) {
    if (run.linkId !== null) {
      last.set(run.linkId, run);
    }
  }
  return new Set(last.values());
};
