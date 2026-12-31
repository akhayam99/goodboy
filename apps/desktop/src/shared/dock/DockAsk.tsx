import { Input, useEscapeLayer } from '@goodboy/ui';
import { useRef, useState } from 'react';
import { SendStopControl } from '../components/SendStopControl';
import type { DockAskState } from './dockTypes';

type Props = {
  readonly state: DockAskState;
  readonly label: string;
  readonly noReader: string;
};

export const DockAsk = ({ state: dock, label, noReader }: Props) => {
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
    return <span className="min-w-0 text-ui text-muted-foreground">{noReader}</span>;
  }
  return (
    <div ref={boxRef} data-dock-ask="" className="flex min-w-0 items-center gap-tight">
      <Input
        size="md"
        value={dock.question}
        aria-label={label}
        placeholder={label}
        className="min-w-0 flex-1"
        onChange={(event) => dock.setQuestion({ asked: event.target.value })}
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
