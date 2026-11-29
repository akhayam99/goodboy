import { countNoun } from '../../../shared/utils/countNoun';

type Params = {
  readonly days: number;
  readonly transcriptCount: number;
};

export const retentionChangeLineOf = ({ days, transcriptCount }: Params): string =>
  `Keeping transcripts for ${countNoun({ count: days, one: 'day' })} deletes ${countNoun({ count: transcriptCount, one: 'transcript' })} now. Notes you typed stay.`;
