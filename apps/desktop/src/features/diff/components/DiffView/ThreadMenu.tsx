import { Button } from '@goodboy/ui';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { OPEN_IN_REVIEW, openInReviewEntryOf } from '../../lib/openInReviewEntryOf';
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

const LABEL = 'More for this comment';

export const ThreadMenu = ({ thread, onOpenInComments }: Props) => {
  if (thread.fixTarget === undefined) {
    return onOpenInComments === null ? null : (
      <Button size="xs" variant="ghost" onClick={onOpenInComments}>
        {OPEN_IN_REVIEW}
      </Button>
    );
  }
  return (
    <ObjectOverflowMenu
      target={{ kind: 'reviewComment', ...thread.fixTarget }}
      label={LABEL}
      only={SHOWN}
      leading={onOpenInComments === null ? [] : [openInReviewEntryOf({ onOpen: onOpenInComments })]}
      hideWhenEmpty={onOpenInComments === null}
      minEntries={1}
    />
  );
};
