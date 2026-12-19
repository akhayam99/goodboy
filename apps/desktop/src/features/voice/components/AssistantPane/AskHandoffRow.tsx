import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { AskHandoff } from '../../askHandoffOf';

const ASK_ABOUT_SESSION = 'Ask about this session';

type Props = {
  readonly handoff: AskHandoff;
};

export const AskHandoffRow = ({ handoff }: Props) => (
  <div data-assistant-handoff="" className="flex min-w-0 items-center">
    <Button
      variant="quiet"
      size="sm"
      onClick={() => {
        const state = useAppStore.getState();
        state.setAskDraft({
          sessionId: handoff.sessionId,
          threadId: null,
          text: handoff.question,
        });
        state.openAsk({ sessionId: handoff.sessionId });
      }}
    >
      {ASK_ABOUT_SESSION}
    </Button>
  </div>
);
