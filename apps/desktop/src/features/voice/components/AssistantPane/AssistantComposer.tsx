import { useRef } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useToastLift } from '../../../../shared/components/Toast';
import { useAppStore } from '../../../../store';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { boxHintOf } from '../../listening/boxHintOf';
import { boxPlaceholderOf } from '../../listening/boxPlaceholderOf';
import { ListenButton } from '../ListenButton';
import { VoiceModelPicker } from './VoiceModelPicker';
import { isOffered } from '../../../../shared/platform/isOffered';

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
    boxPlaceholderOf({
      listening: state.voiceListening,
      isReading: state.voiceReplySpeaking !== null,
    }),
  );
  return (
    <AgentComposer
      label={`Talk to ${ASSISTANT_NAME}`}
      placeholder={listeningPlaceholder ?? boxHintOf()}
      text={text}
      onTextChange={onTextChange}
      attach="none"
      minRows={1}
      maxRows={6}
      fieldRef={fieldRef}
      testId="assistant-composer"
      footerStart={isOffered({ thing: 'talking' }) ? <ListenButton place="composer" /> : null}
      model={<VoiceModelPicker />}
      stream={{ isStreaming: isRunning, isStopping: false, onStop }}
      onSend={({ text: sent }) => onSend(sent)}
    />
  );
};
