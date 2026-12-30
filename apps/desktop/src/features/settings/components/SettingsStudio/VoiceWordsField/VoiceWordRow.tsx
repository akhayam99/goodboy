import { useState } from 'react';
import { Button, TruncatedText } from '@goodboy/ui';
import type { VoiceWord } from '../../../../../store/slices/voice-words/state';
import { useAppStore } from '../../../../../store';
import { actionIntentOf } from '../../../../actions/actionIntentOf';

type Props = {
  readonly entry: VoiceWord;
  readonly onRemovedByKey: () => void;
};

type RemoveParams = {
  readonly isByKey: boolean;
};

export const VoiceWordRow = ({ entry, onRemovedByKey }: Props) => {
  const { word, isLearned } = entry;
  const [isRemoving, setIsRemoving] = useState(false);

  const remove = async ({ isByKey }: RemoveParams): Promise<void> => {
    setIsRemoving(true);
    const isRemoved = await useAppStore.getState().removeVoiceWord({ word });
    setIsRemoving(false);
    if (isRemoved && isByKey) {
      onRemovedByKey();
    }
  };

  return (
    <li className="flex min-h-9 min-w-0 items-center gap-default">
      <TruncatedText className="min-w-0 flex-1 text-ui text-foreground">{word}</TruncatedText>
      {isLearned ? <span className="shrink-0 text-meta text-muted-foreground">Learned</span> : null}
      <Button
        intent={actionIntentOf({ verb: 'remove' })}
        variant="ghost"
        size="sm"
        aria-label={`Remove word: ${word}`}
        isBusy={isRemoving}
        onClick={({ detail }) => void remove({ isByKey: detail === 0 })}
      >
        Remove
      </Button>
    </li>
  );
};
