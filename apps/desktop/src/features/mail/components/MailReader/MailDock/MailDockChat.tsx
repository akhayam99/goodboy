import { appScrollTo, Button, Disclosure, ScrollFade } from '@goodboy/ui';
import { useLayoutEffect, useRef } from 'react';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';
import { MailDockTurn } from './MailDockTurn';

type Props = {
  readonly state: MailDockState;
};

export const MailDockChat = ({ state: dock }: Props) => {
  const { turns, isChatOpen } = dock;
  const viewportRef = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport !== null && isChatOpen) {
      appScrollTo({ viewport, top: viewport.scrollHeight });
    }
  }, [last, isChatOpen]);

  if (last === undefined) {
    return null;
  }
  const count = turns.length === 1 ? '1 question' : `${turns.length} questions`;
  return (
    <Disclosure
      isOpen={isChatOpen}
      onToggle={dock.toggleChat}
      label={
        <span className="min-w-0 truncate text-meta text-muted-foreground">
          {isChatOpen ? count : `${count}, last: ${last.question}`}
        </span>
      }
      actions={
        <Button variant="ghost" onClick={dock.clearChat}>
          Clear
        </Button>
      }
    >
      <ScrollFade
        className="max-h-[20vh]"
        viewportClassName="py-tight"
        viewportRef={viewportRef}
        fadeFrom="elevated"
      >
        <ol aria-label="Questions about this mail" className="flex min-w-0 flex-col gap-default">
          {turns.map((turn, index) => (
            <MailDockTurn
              key={turn.id}
              turn={turn}
              isReaderShown={turns[index + 1]?.readBy?.label !== turn.readBy?.label}
              onRetry={() => void dock.ask({ asked: turn.question })}
              onCheck={() => dock.checkCode({ turnId: turn.id })}
              onStop={() => dock.stopCheck({ turnId: turn.id })}
            />
          ))}
        </ol>
      </ScrollFade>
    </Disclosure>
  );
};
