import { useState } from 'react';
import { Button, Input } from '@goodboy/ui';
import { SPEAKER_COPY } from './speakerCopy';

type Props = {
  readonly invitees: ReadonlyArray<string>;
  readonly onPick: (name: string) => void;
  readonly onCancel: () => void;
};

export const SpeakerPicker = ({ invitees, onPick, onCancel }: Props) => {
  const [isTyping, setIsTyping] = useState(invitees.length === 0);
  const [typed, setTyped] = useState('');

  return (
    <div data-speaker-picker="" className="flex min-w-0 flex-col gap-tight">
      <ul className="flex min-w-0 flex-wrap gap-1">
        {invitees.map((name) => (
          <li key={name}>
            <Button size="xs" variant="secondary" onClick={() => onPick(name)}>
              {name}
            </Button>
          </li>
        ))}
        {isTyping ? null : (
          <li>
            <Button size="xs" variant="quiet" onClick={() => setIsTyping(true)}>
              {SPEAKER_COPY.someoneElse}
            </Button>
          </li>
        )}
      </ul>
      {isTyping ? (
        <div className="flex min-w-0 items-center gap-tight">
          <Input
            aria-label={SPEAKER_COPY.nameField}
            placeholder={SPEAKER_COPY.namePlaceholder}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <Button size="xs" disabled={typed.trim() === ''} onClick={() => onPick(typed)}>
            {SPEAKER_COPY.save}
          </Button>
        </div>
      ) : null}
      <Button size="xs" variant="quiet" className="self-start" onClick={onCancel}>
        {SPEAKER_COPY.cancel}
      </Button>
    </div>
  );
};
