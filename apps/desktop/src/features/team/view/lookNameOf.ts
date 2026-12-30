import type { LookSource } from '../work/threadLookTypes';
import { shortLookLabelOf } from './shortLookLabelOf';

type Params = Pick<LookSource, 'label' | 'read'>;

type LookName = {
  readonly before: string;
  readonly short: string;
};

export const lookNameOf = ({ label, read }: Params): LookName => ({
  before: read === 'part' ? 'part of ' : '',
  short: shortLookLabelOf({ label }),
});
