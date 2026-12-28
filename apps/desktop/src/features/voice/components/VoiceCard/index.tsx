import { cn, FLOATING_SURFACE } from '@goodboy/ui';
import type { MouseEvent } from 'react';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import type { CardView } from '../../cardViewOf';
import { ReplyNoteLine } from '../ReplyNoteLine';
import { CardBody } from './CardBody';
import { CardClose } from './CardClose';

type Props = {
  readonly view: CardView;
  readonly onClose: () => void;
  readonly onOpen: () => void;
};

type FocusParams = {
  readonly event: MouseEvent<HTMLElement>;
};

const keepFocus = ({ event }: FocusParams): void => event.preventDefault();

export const VoiceCard = ({ view, onClose, onOpen }: Props) => {
  if (view.kind === 'none') {
    return null;
  }
  const isPill = view.kind === 'listening';
  return (
    <section
      aria-label={ASSISTANT_NAME}
      data-voice-card="float"
      data-voice-card-kind={view.kind}
      data-voice-card-size={isPill ? 'pill' : 'card'}
      onMouseDown={(event) => keepFocus({ event })}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button') === null) {
          onOpen();
        }
      }}
      className={cn(
        'pointer-events-auto flex min-w-0 cursor-default gap-default overflow-hidden',
        isPill ? 'w-fit items-center px-default py-tight' : 'max-h-60 w-90 items-start p-default',
        FLOATING_SURFACE,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-default">
        <CardBody view={view} />
        <ReplyNoteLine />
      </div>
      <CardClose onClose={onClose} />
    </section>
  );
};
