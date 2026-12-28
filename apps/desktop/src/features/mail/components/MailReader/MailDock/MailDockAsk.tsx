import { Input, useEscapeLayer } from '@goodboy/ui';
import { useRef, useState } from 'react';
import { SendStopControl } from '../../../../../shared/components/SendStopControl';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';

type Props = {
  readonly state: MailDockState;
};

const LABEL = 'Ask about this mail';

export const MailDockAsk = ({ state: dock }: Props) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  useEscapeLayer(() => boxRef.current?.querySelector('input')?.blur(), isFocused);
  const canAsk = dock.question.trim() !== '' && !dock.isAnswering;
  const send = (): void => {
    if (canAsk) {
      void dock.ask({ asked: dock.question });
    }
  };
  if (dock.reader === null) {
    return (
      <span className="min-w-0 text-ui text-muted-foreground">
        Connect Claude, Copilot or OpenCode to ask about a mail
      </span>
    );
  }
  return (
    <div ref={boxRef} className="flex min-w-0 items-center gap-tight">
      <Input
        size="md"
        value={dock.question}
        aria-label={LABEL}
        placeholder={LABEL}
        className="min-w-0 flex-1"
        onChange={(event) => dock.setQuestion(event.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <SendStopControl
        canSend={canAsk}
        label="Ask"
        disabledReason="Write a question"
        {...(dock.isAnswering && {
          stop: { isStopping: false, onStop: () => void dock.stopAnswer() },
        })}
        onSend={send}
      />
    </div>
  );
};
