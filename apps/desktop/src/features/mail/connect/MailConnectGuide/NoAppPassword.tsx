import { Button } from '@goodboy/ui';
import { useId, useState, type ReactNode } from 'react';
import { openLink } from '../../../open/openLink';
import type { KnownMailbox } from '../mailboxes';

type Props = {
  readonly known: KnownMailbox;
  readonly mac: ReactNode;
};

export const NoAppPassword = ({ known, mac }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col items-start gap-tight">
      <Button
        size="sm"
        variant="quiet"
        isFlush
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        Page not available?
      </Button>
      {isOpen ? (
        <ul id={id} className="flex min-w-0 flex-col gap-default">
          {known.reasons.map(({ title, help, page, isMacWay }) => (
            <li key={title} className="flex min-w-0 flex-col items-start gap-tight">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-ui text-foreground">{title}</span>
                <span className="text-meta text-muted-foreground">{help}</span>
              </div>
              {page === null ? null : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openLink({ url: page.url, sessionId: null, place: 'outside' })}
                >
                  {page.label}
                </Button>
              )}
              {isMacWay ? mac : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
