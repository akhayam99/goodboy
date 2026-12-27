import type { FileDiffStatus } from '@goodboy/types';
import { cn, ICON_SIZE, tintClasses } from '@goodboy/ui';
import { ArrowRight, Minus, Pencil, Plus, type IconGlyph } from '@goodboy/ui/icons';
import { STATUS_TONE, STATUS_WORD } from '../../lib/fileStatus';

type Props = {
  readonly status: FileDiffStatus;
  readonly isModifiedHidden?: boolean;
};

const STATUS_ICON: Readonly<Record<FileDiffStatus, IconGlyph>> = {
  added: Plus,
  modified: Pencil,
  deleted: Minus,
  renamed: ArrowRight,
};

export const FileStatusMark = ({ status, isModifiedHidden = false }: Props) => {
  const Icon = STATUS_ICON[status];
  return (
    <span
      role="img"
      aria-label={STATUS_WORD[status]}
      data-file-status={status}
      className={cn(
        'flex w-3 shrink-0 items-center justify-center',
        tintClasses(STATUS_TONE[status]).text,
      )}
    >
      {isModifiedHidden && status === 'modified' ? null : (
        <Icon size={ICON_SIZE.mark} aria-hidden />
      )}
    </span>
  );
};
