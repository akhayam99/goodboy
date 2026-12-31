import { Button, Input } from '@goodboy/ui';
import type { ReactNode } from 'react';
import type { DockAskedParams } from '../../../../../shared/dock/dockTypes';

type Props = {
  readonly question: string;
  readonly canAsk: boolean;
  readonly more: ReactNode;
  readonly onWrite: (params: DockAskedParams) => void;
  readonly onAsk: () => void;
};

const LABEL = 'Ask, only you see it';

export const TeamAsideField = ({ question, canAsk, more, onWrite, onAsk }: Props) => (
  <div className="flex min-w-0 items-center gap-1 rounded-lg border border-border-control bg-background p-1">
    <Input
      size="md"
      aria-label={LABEL}
      placeholder={LABEL}
      value={question}
      className="min-w-0 flex-1 border-0 bg-transparent px-2 focus-visible:ring-0"
      onChange={(event) => onWrite({ asked: event.target.value })}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onAsk();
        }
      }}
    />
    {more}
    <Button
      variant="secondary"
      size="sm"
      disabled={!canAsk || question.trim() === ''}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onAsk}
    >
      Ask
    </Button>
  </div>
);
