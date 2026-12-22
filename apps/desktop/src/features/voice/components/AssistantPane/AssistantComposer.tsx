import { useRef } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useToastLift } from '../../../../shared/components/Toast';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { HoldTalkButton } from './HoldTalkButton';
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
  return (
    <AgentComposer
      label={`Talk to ${ASSISTANT_NAME}`}
      placeholder={`Tell or ask ${ASSISTANT_NAME}. Hold ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`}
      text={text}
      onTextChange={onTextChange}
      attach="none"
      minRows={1}
      maxRows={6}
      fieldRef={fieldRef}
      testId="assistant-composer"
      footerStart={<HoldTalkButton />}
      model={<ModelChip />}
      stream={{ isStreaming: isRunning, isStopping: false, onStop }}
      onSend={({ text: sent }) => onSend(sent)}
    />
  );
};
