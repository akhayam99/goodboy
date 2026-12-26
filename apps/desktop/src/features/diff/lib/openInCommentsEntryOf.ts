import type { MenuEntry } from '@goodboy/ui';
import { NAMES } from '../../../shared/utils/names';

type Params = {
  readonly onOpen: () => void;
};

export const OPEN_IN_COMMENTS = `Open in ${NAMES.comments}`;

export const openInCommentsEntryOf = ({ onOpen }: Params): MenuEntry => ({
  kind: 'item',
  key: 'open-in-comments',
  label: OPEN_IN_COMMENTS,
  onSelect: onOpen,
});
