import type { AssistantInput as AssistantInputState } from '../../hooks/useAssistantInput';
import { AssistantComposer } from './AssistantComposer';
import { PinnedBlock } from './PinnedBlock';

type Props = {
  readonly input: AssistantInputState;
};

export const AssistantInput = ({ input }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    <PinnedBlock ports={input.ports} />
    <div ref={input.composerRef} data-voice-card="composer" className="flex min-w-0 flex-col">
      <AssistantComposer
        text={input.draft}
        isRunning={input.isRunning}
        onTextChange={input.setDraft}
        onSend={input.send}
        onStop={input.stop}
      />
    </div>
  </div>
);
