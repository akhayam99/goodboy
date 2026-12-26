import { Button } from '@goodboy/ui';
import { REVIEW_COMMENT_KIND } from '../../../actions/kinds/reviewComment';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { OPEN_IN_COMMENTS, openInCommentsEntryOf } from '../../lib/openInCommentsEntryOf';
import type { DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly onOpenInComments: (() => void) | null;
};

const SHOWN: ReadonlyArray<string> = [
  'reviewComment.transcript',
  'reviewComment.openOnGithub',
  'reviewComment.openRun',
  'reviewComment.startRun',
  'reviewComment.addToRun',
  'reviewComment.anotherModel',
  'reviewComment.copyLink',
];

const DRAWN_ON_THE_THREAD: ReadonlyArray<string> = REVIEW_COMMENT_KIND.actions
  .map((action) => action.id)
  .filter((id) => !SHOWN.includes(id));

const LABEL = 'More for this comment';

export const ThreadMenu = ({ thread, onOpenInComments }: Props) => {
  if (thread.fixTarget === undefined) {
    return onOpenInComments === null ? null : (
      <Button size="xs" variant="ghost" onClick={onOpenInComments}>
        {OPEN_IN_COMMENTS}
      </Button>
    );
  }
  return (
    <ObjectOverflowMenu
      target={{ kind: 'reviewComment', ...thread.fixTarget }}
      label={LABEL}
      omit={DRAWN_ON_THE_THREAD}
      leading={
        onOpenInComments === null ? [] : [openInCommentsEntryOf({ onOpen: onOpenInComments })]
      }
      hideWhenEmpty={onOpenInComments === null}
      minEntries={1}
    />
  );
};
