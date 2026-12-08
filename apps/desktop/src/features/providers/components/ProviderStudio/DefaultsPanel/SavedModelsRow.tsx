import { Trash2 } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE } from '@goodboy/ui';

import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';

type Props = {
  readonly name: string;
  readonly facts: ReadonlyArray<string>;
  readonly onDiscard: () => Promise<void>;
};

export const SavedModelsRow = ({ name, facts, onDiscard }: Props) => (
  <li className="flex min-w-0 items-center justify-between gap-tight text-meta">
    <span className="min-w-0 flex-1 truncate text-muted-foreground">
      <span className="text-foreground">{name}</span>
      {`: ${facts.join(', ')}`}
    </span>
    <ConfirmPopover
      role="alert"
      icon={<Trash2 size={ICON_SIZE.control} aria-hidden />}
      title={`Discard the saved settings of ${name}?`}
      description="They are deleted and can't be brought back."
      confirmLabel="Discard"
      onConfirm={onDiscard}
      trigger={({ arm }) => (
        <Button
          {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
          size="xs"
          aria-label={`Discard the saved settings of ${name}`}
          onClick={arm}
        >
          Discard
        </Button>
      )}
    />
  </li>
);
