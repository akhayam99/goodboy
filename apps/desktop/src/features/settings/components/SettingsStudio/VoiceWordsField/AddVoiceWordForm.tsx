import { useId, useState, type RefObject } from 'react';
import { Button, FieldError, Input, fieldErrorAriaOf } from '@goodboy/ui';
import { NO_DICTATION } from '../../../../../shared/dictation/NO_DICTATION';
import { announce } from '../../../../../shared/lib/announcer';
import { useAppStore } from '../../../../../store';
import { hasSecret } from '../../../../voice/words/hasSecret';
import { MAX_WORD_LETTERS } from '../../../../voice/words/maxWordLetters';

type Props = {
  readonly inputRef: RefObject<HTMLInputElement | null>;
};

const KNOWN = 'This word is already in the list.';
const SECRET = 'This looks like a key. Keep it out of the list.';

export const AddVoiceWordForm = ({ inputRef }: Props) => {
  const errorId = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const word = text.trim().replace(/\s+/gu, ' ');

  const add = async (): Promise<void> => {
    if (word === '' || isAdding) {
      return;
    }
    if (hasSecret({ text: word })) {
      setError(SECRET);
      return;
    }
    setIsAdding(true);
    const outcome = await useAppStore.getState().addVoiceWord({ word });
    setIsAdding(false);
    if (outcome === 'added') {
      setText((current) => (current === text ? '' : current));
      announce({ message: `${word} added` });
    }
    setError(outcome === 'known' ? KNOWN : null);
  };

  return (
    <form
      aria-label="Add a word"
      className="flex min-w-0 flex-col gap-tight"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <div className="flex min-w-0 items-center gap-default">
        <Input
          {...NO_DICTATION}
          {...fieldErrorAriaOf({ id: errorId, error })}
          ref={inputRef}
          aria-label="Word to add"
          placeholder="Harborline"
          value={text}
          maxLength={MAX_WORD_LETTERS}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="min-w-0 flex-1"
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
        />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={word === ''}
          isBusy={isAdding}
        >
          Add word
        </Button>
      </div>
      <FieldError id={errorId} error={error} />
    </form>
  );
};
