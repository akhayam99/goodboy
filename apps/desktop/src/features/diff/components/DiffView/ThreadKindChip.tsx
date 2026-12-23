import { Pencil } from '@goodboy/ui/icons';
import { Chip, ICON_SIZE } from '@goodboy/ui';

import { HOST_GLYPH, kindLabelOf } from './threadKind';
import type { DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
};

export const ThreadKindChip = ({ thread }: Props) => {
  if (thread.source === 'note' && thread.kindLabel === undefined) {
    return null;
  }
  const Glyph = thread.source === 'host' ? HOST_GLYPH[thread.host ?? 'github'] : Pencil;
  return (
    <Chip
      tone="neutral"
      kind="state"
      bordered={false}
      icon={<Glyph size={ICON_SIZE.mark} aria-hidden />}
      label={kindLabelOf({ thread })}
    />
  );
};
