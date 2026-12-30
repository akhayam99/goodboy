import { ATTRIBUTION_TEXT } from '../../shared/utils/attribution';
import type { TaskSource } from './trackerCreateTypes';

type Params = {
  readonly ending: ReadonlyArray<string>;
  readonly source: Pick<TaskSource, 'permalink' | 'linkName'>;
};

export const taskEndingLinesOf = ({
  ending,
  source: { permalink, linkName },
}: Params): ReadonlyArray<string> =>
  ending.map((line) => (line === permalink ? `Link to ${linkName}` : ATTRIBUTION_TEXT));
