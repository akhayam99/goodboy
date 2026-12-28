import { dirtyTreeSentence } from '../../../shared/lib/dirtyTreeCopy';
import type { MountFacts } from './mountFacts';

type Params = {
  readonly facts: Pick<MountFacts, 'folderWait' | 'dirty'>;
};

export const folderBlockedReasonOf = ({ facts }: Params): string | null =>
  facts.folderWait ?? (facts.dirty > 0 ? dirtyTreeSentence({ count: facts.dirty }) : null);
