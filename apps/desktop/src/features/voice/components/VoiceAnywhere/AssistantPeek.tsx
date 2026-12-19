import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import type { FloatView } from '../../floatViewOf';
import { PeekAnswer } from './PeekAnswer';
import { PeekBlock } from './PeekBlock';
import { PeekLine } from './PeekLine';

const OPEN_CHAT = 'Open chat';

type Props = {
  readonly peekId: string;
  readonly view: FloatView;
  readonly ports: VoicePorts;
};

type OpenChatParams = {
  readonly peekId: string;
};

const openChat = ({ peekId }: OpenChatParams): void => {
  const state = useAppStore.getState();
  state.voiceSinkPeek({ peekId });
  state.openDrawer({ kind: 'assistant', sessionId: null, payload: null });
};

export const AssistantPeek = ({ peekId, view, ports }: Props) => (
  <div data-assistant-peek="" className="flex min-w-0 flex-col">
    {view.kind === 'plan' ? <PeekBlock plan={view.plan} turnId={null} ports={ports} /> : null}
    {view.kind === 'choice' ? <PeekBlock plan={null} turnId={view.turnId} ports={ports} /> : null}
    {view.kind === 'answer' ? (
      <PeekAnswer key={peekId} peekId={peekId} answer={view.answer} />
    ) : null}
    {view.kind === 'line' ? (
      <PeekLine
        key={peekId}
        peekId={peekId}
        tone={view.tone}
        text={view.text}
        action={view.action}
        miss={view.miss ?? null}
        ports={ports}
      />
    ) : null}
    <div className="flex min-w-0 items-center justify-end px-2 pb-2">
      <Button variant="quiet" size="sm" onClick={() => openChat({ peekId })}>
        {OPEN_CHAT}
      </Button>
    </div>
  </div>
);
