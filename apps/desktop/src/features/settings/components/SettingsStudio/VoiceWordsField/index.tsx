import { useRef } from 'react';
import { Button, EmptyLine, Notice, ScrollFade, SkeletonRows } from '@goodboy/ui';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useVoiceWords } from '../../../../../shared/hooks/useVoiceWords';
import { useAppStore } from '../../../../../store';
import { VOICE_WORDS_ROW } from '../../../voiceWordsRow';
import { SettingRow } from '../SettingRow';
import { AddVoiceWordForm } from './AddVoiceWordForm';
import { VoiceWordRow } from './VoiceWordRow';

const READ_FAILURE = "Couldn't read the words you use";

export const VoiceWordsField = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const words = useAppStore((state) => state.voiceWords);
  const read = useAppStore((state) => state.voiceWordsRead);
  const { pendingKeys, run } = usePendingAction();
  const { key, label, help } = VOICE_WORDS_ROW;
  useVoiceWords();

  return (
    <SettingRow label={label} rowKey={key} help={help} layout="stacked">
      <div className="flex min-w-0 flex-col gap-default">
        <AddVoiceWordForm inputRef={inputRef} />
        {read === 'unread' ? <SkeletonRows label="Loading the words you use" count={2} /> : null}
        {read === 'failed' ? (
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title={READ_FAILURE}
            actions={
              <Button
                size="sm"
                variant="secondary"
                isBusy={pendingKeys.has(key)}
                onClick={() =>
                  void run({
                    key,
                    failureTitle: READ_FAILURE,
                    task: () => useAppStore.getState().loadVoiceWords(),
                  })
                }
              >
                Retry
              </Button>
            }
          />
        ) : null}
        {read === 'ready' && words.length === 0 ? (
          <EmptyLine>No words yet. Correct a dictated name twice to add it.</EmptyLine>
        ) : null}
        {words.length > 0 ? (
          <ScrollFade className="max-h-64" isPageScroller={false}>
            <ul aria-label={label} className="flex min-w-0 flex-col">
              {words.map((entry) => (
                <VoiceWordRow
                  key={entry.word}
                  entry={entry}
                  onRemovedByKey={() => inputRef.current?.focus()}
                />
              ))}
            </ul>
          </ScrollFade>
        ) : null}
      </div>
    </SettingRow>
  );
};
