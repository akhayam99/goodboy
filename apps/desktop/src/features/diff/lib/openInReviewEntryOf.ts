import type { MenuEntry } from '@goodboy/ui';
import { NAMES } from '../../../shared/utils/names';

type Params = {
  readonly onOpen: () => void;
};

export const OPEN_IN_REVIEW = `Open in ${NAMES.review}`;

export const openInReviewEntryOf = ({ onOpen }: Params): MenuEntry => ({
  kind: 'item',
  key: 'open-in-review',
  label: OPEN_IN_REVIEW,
  onSelect: onOpen,
});
