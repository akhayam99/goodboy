import type { ReactNode } from 'react';
import { SelectionBar, type SelectionVerb } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { acceptCountLabel } from '../../reviewBulkCopy';
import { REVIEW_LAUNCH_LABEL, fixLabel } from '../../reviewLaunchCopy';

type Props = {
  readonly count: number;
  readonly total: number;
  readonly fixCount: number;
  readonly acceptCount: number;
  readonly isAccepting: boolean;
  readonly folderWait: string | null;
  readonly note: ReactNode;
  readonly onHeightChange: (height: number) => void;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
  readonly onFix: () => void;
  readonly onAccept: () => void;
};

export const ReviewSelectionBar = ({
  count,
  total,
  fixCount,
  acceptCount,
  isAccepting,
  folderWait,
  note,
  onHeightChange,
  onClear,
  onSelectAll,
  onFix,
  onAccept,
}: Props) => {
  const verbs: ReadonlyArray<SelectionVerb> = [
    ...(fixCount === 0
      ? []
      : [
          {
            id: 'fix',
            label: fixLabel({ count: fixCount }),
            tone: 'primary' as const,
            hint: shortcutGlyphs('review.fix'),
            onRun: onFix,
          },
        ]),
    ...(acceptCount === 0
      ? []
      : [
          {
            id: 'accept',
            label: acceptCountLabel({ count: acceptCount }),
            tone: fixCount === 0 ? ('primary' as const) : ('neutral' as const),
            isBusy: isAccepting,
            isDisabled: folderWait !== null,
            onRun: onAccept,
          },
        ]),
  ];
  return (
    <SelectionBar
      ariaLabel={REVIEW_LAUNCH_LABEL.selectionBar}
      count={count}
      total={total}
      verbs={verbs}
      note={note}
      {...(folderWait !== null && { hint: folderWait })}
      onHeightChange={onHeightChange}
      onClear={onClear}
      onSelectAll={onSelectAll}
      clearShortcut="selection.clear"
      selectAllShortcut="review.selectAll"
    />
  );
};
