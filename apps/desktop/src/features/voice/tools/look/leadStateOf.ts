import type { IndexEntry } from '../../../commands/resolve/indexEntry';

type Params = {
  readonly leads: ReadonlyArray<IndexEntry>;
  readonly sessionId: string;
};

export type LeadState = 'working' | 'finished';

export const leadStateOf = ({ leads, sessionId }: Params): LeadState | null => {
  const here = leads.filter((entry) => entry.sessionId === sessionId);
  if (here.length === 0) {
    return null;
  }
  return here.some((entry) => entry.isLive === true) ? 'working' : 'finished';
};
