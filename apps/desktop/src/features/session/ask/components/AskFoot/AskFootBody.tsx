import { useCallback } from 'react';
import { Button } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { requestAskFocus } from '../../askFocusEvent';

type Props = {
  readonly session: Session;
};

const FOOT_LABEL = 'Ask about this session';

export const AskFootBody = ({ session }: Props) => {
  const sessionId = session.id;
  const openAsk = useAppStore((state) => state.openAsk);
  const open = useCallback(() => {
    openAsk({ sessionId });
    requestAskFocus();
  }, [openAsk, sessionId]);
  return (
    <div className="flex min-w-0 flex-col gap-2 pb-tight pt-tight">
      <Button
        variant="secondary"
        size="sm"
        className="w-full justify-start text-muted-foreground"
        onClick={open}
      >
        {FOOT_LABEL}
      </Button>
    </div>
  );
};
