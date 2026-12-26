import { countNoun } from '../../../shared/utils/countNoun';
import type { QueuedRow } from './queuedRow';

type Params = {
  readonly item: QueuedRow;
};

export const queuedPreviewOf = ({ item }: Params): string => {
  const trimmed = item.content.trim();
  return trimmed.length > 0 ? trimmed : countNoun({ count: item.imageCount, one: 'attachment' });
};
