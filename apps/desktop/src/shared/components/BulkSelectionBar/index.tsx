import type { ReactNode } from 'react';
import { ICON_SIZE, SelectionBar, SelectionConfirm } from '@goodboy/ui';
import type { ConfirmRole, SelectionBarPlacement, SelectionVerb } from '@goodboy/ui';
import { TriangleAlert } from '@goodboy/ui/icons';

export type BulkConfirm = {
  readonly title: string;
  readonly confirmLabel: string;
  readonly role?: ConfirmRole;
  readonly description?: string;
  readonly goes?: string;
  readonly stays?: string;
  readonly items?: ReadonlyArray<string>;
  readonly note?: ReactNode;
  readonly children?: ReactNode;
  readonly isConfirmDisabled?: boolean;
  readonly onConfirm: () => void | Promise<void>;
};

type Props = {
  readonly count: number;
  readonly total: number;
  readonly verbs: ReadonlyArray<SelectionVerb>;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
  readonly confirm?: BulkConfirm | null;
  readonly isBusy?: boolean;
  readonly onCancel?: () => void;
  readonly note?: ReactNode;
  readonly hint?: string;
  readonly placement?: SelectionBarPlacement;
  readonly ariaLabel?: string;
  readonly onFocusReturn?: () => void;
};

const ignoreCancel = (): void => undefined;

export const BulkSelectionBar = ({
  count,
  total,
  verbs,
  onClear,
  onSelectAll,
  confirm = null,
  isBusy = false,
  onCancel = ignoreCancel,
  note,
  hint,
  placement = 'sticky',
  ariaLabel,
  onFocusReturn,
}: Props) => (
  <SelectionBar
    placement={placement}
    count={count}
    total={total}
    verbs={verbs}
    onClear={onClear}
    onSelectAll={onSelectAll}
    clearShortcut="selection.clear"
    selectAllShortcut="selection.all"
    onDismissConfirm={onCancel}
    note={note}
    hint={hint}
    ariaLabel={ariaLabel}
    onFocusReturn={onFocusReturn}
    confirm={
      confirm === null || count === 0 ? null : (
        <SelectionConfirm
          role={confirm.role ?? 'danger'}
          icon={<TriangleAlert size={ICON_SIZE.row} aria-hidden />}
          title={confirm.title}
          description={confirm.description}
          goes={confirm.goes}
          stays={confirm.stays}
          items={confirm.items}
          note={confirm.note}
          confirmLabel={confirm.confirmLabel}
          isConfirmDisabled={confirm.isConfirmDisabled}
          isBusy={isBusy}
          onConfirm={confirm.onConfirm}
          onCancel={onCancel}
        >
          {confirm.children}
        </SelectionConfirm>
      )
    }
  />
);
