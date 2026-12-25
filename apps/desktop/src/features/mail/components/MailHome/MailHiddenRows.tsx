import { Button, ICON_SIZE } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { Eye } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailBoardPile } from '../../view/mailEntryTypes';

type Props = {
  readonly piles: ReadonlyArray<MailBoardPile>;
  readonly senders: ReadonlyArray<string>;
  readonly actions: MailActions;
};

export const MailHiddenRows = ({ piles, senders, actions }: Props) => {
  const { pressedKey, press } = usePressed();
  if (piles.length === 0 && senders.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-default">
      {piles.map((pile) => (
        <Button
          key={pile.name}
          variant="quiet"
          isFlush
          isBusy={pressedKey === `pile:${pile.name}`}
          onClick={() =>
            void press({
              key: `pile:${pile.name}`,
              task: () => actions.show({ kind: 'pile', value: pile.name }),
            })
          }
        >
          <Eye size={ICON_SIZE.row} aria-hidden />
          {`Show ${pile.label} again`}
        </Button>
      ))}
      {senders.map((sender) => (
        <Button
          key={sender}
          variant="quiet"
          isFlush
          isBusy={pressedKey === `sender:${sender}`}
          onClick={() =>
            void press({
              key: `sender:${sender}`,
              task: () => actions.show({ kind: 'sender', value: sender }),
            })
          }
        >
          <Eye size={ICON_SIZE.row} aria-hidden />
          {`Show ${sender} again`}
        </Button>
      ))}
    </div>
  );
};
