import { FLOATING_SURFACE } from '@goodboy/ui';
import type { MouseEvent } from 'react';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import type { CardView } from '../../cardViewOf';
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
  return (
    <section
      aria-label={ASSISTANT_NAME}
      data-voice-card="float"
      data-voice-card-kind={view.kind}
      onMouseDown={(event) => keepFocus({ event })}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button') === null) {
          onOpen();
        }
      }}
      className={`pointer-events-auto flex max-h-60 w-90 min-w-0 cursor-default items-start gap-default overflow-hidden p-default ${FLOATING_SURFACE}`}
    >
      <div className="min-w-0 flex-1">
        <CardBody view={view} />
      </div>
      <CardClose onClose={onClose} />
    </section>
  );
};
