import { useRef } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useToastLift } from '../../../../shared/components/Toast';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { useAppStore } from '../../../../store';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { boxPlaceholderOf } from '../../listening/boxPlaceholderOf';
import { ListenButton } from '../ListenButton';
import { ModelChip } from './ModelChip';

type Props = {
  readonly text: string;
  readonly isRunning: boolean;
  readonly onTextChange: (text: string) => void;
  readonly onSend: (text: string) => Promise<boolean>;
  readonly onStop: () => void;
};

export const AssistantComposer = ({ text, isRunning, onTextChange, onSend, onStop }: Props) => {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  useToastLift({ ref: fieldRef });
  useEscapeLayer(() => onTextChange(''), text !== '');
  const listeningPlaceholder = useAppStore((state) =>
    boxPlaceholderOf({ listening: state.voiceListening }),
  );
  return (
    <AgentComposer
      label={`Talk to ${ASSISTANT_NAME}`}
      placeholder={
        listeningPlaceholder ??
        `Tell or ask ${ASSISTANT_NAME}. Tap ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`
      }
      text={text}
      onTextChange={onTextChange}
      attach="none"
      minRows={1}
      maxRows={6}
      fieldRef={fieldRef}
      testId="assistant-composer"
      footerStart={<ListenButton place="composer" />}
      model={<ModelChip />}
      stream={{ isStreaming: isRunning, isStopping: false, onStop }}
      onSend={({ text: sent }) => onSend(sent)}
    />
  );
};
