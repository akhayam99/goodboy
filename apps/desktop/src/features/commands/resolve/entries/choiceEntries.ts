import { DESTINATIONS } from '../../../../shared/navigation/destinations';
import { CHOICE_ALIASES } from '../choiceAliases';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly choices: ReadonlyArray<string>;
};

export const choiceEntries = ({ choices }: Params): ReadonlyArray<IndexEntry> =>
  choices.map((choice): IndexEntry => {
    const destination = DESTINATIONS.find((candidate) => candidate.id === choice);
    return {
      value: choice,
      label: destination?.label ?? choice,
      secondary: [choice, ...(destination?.aliases ?? []), ...(CHOICE_ALIASES[choice] ?? [])],
      detail: null,
      sessionId: null,
      projectId: null,
      activityAt: 0,
    };
  });
