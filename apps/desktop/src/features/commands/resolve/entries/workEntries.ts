import { INBOX_SOURCE_NAME } from '../../../inbox/inboxSourceName';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { linkWordsOf } from '../../answers/linkWordsOf';
import { thingValueOf } from '../../answers/thingValueOf';
import type { WorkLink } from '../../answers/workLinksOf';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly links: ReadonlyArray<WorkLink>;
  readonly now: number;
};

export const workEntries = ({ links, now }: Params): ReadonlyArray<IndexEntry> =>
  links.flatMap((link): ReadonlyArray<IndexEntry> => {
    const main = link.task ?? link.pullRequest;
    if (link.session !== null || main === null) {
      return [];
    }
    const kind = link.task === null ? 'pullRequest' : 'task';
    const [label = main.record.title, ...secondary] = linkWordsOf({ link });
    return [
      {
        value: thingValueOf({ kind, id: main.record.key }),
        label,
        secondary,
        detail: `${INBOX_SOURCE_NAME[main.record.provider]} · ${formatAge({ from: main.record.updatedAt, now })}`,
        sessionId: null,
        projectId: null,
        activityAt: activityOf({ iso: main.record.updatedAt }),
      },
    ];
  });
