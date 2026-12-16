import { useId, useState } from 'react';
import { Button } from '@goodboy/ui';

type Props = {
  readonly details: ReadonlyArray<string>;
};

export const ActivityDetails = ({ details }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  if (details.length === 0) {
    return null;
  }
  return (
    <span className="flex flex-col gap-1">
      <Button
        variant="quiet"
        size="xs"
        className="self-start"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        {isOpen ? 'Hide details' : 'Show details'}
      </Button>
      {isOpen ? (
        <ul id={panelId} className="flex flex-col gap-1 text-muted-foreground">
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      ) : null}
    </span>
  );
};
