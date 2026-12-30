import type { AssistantInput as AssistantInputState } from '../../hooks/useAssistantInput';
import { useBoxEnter } from '../../hooks/useBoxEnter';
import { AssistantComposer } from './AssistantComposer';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly input: AssistantInputState;
};

export const AssistantInput = ({ input }: Props) => {
  const onKeyDownCapture = useBoxEnter();
  return (
    <div
      ref={input.composerRef}
      data-voice-card="composer"
      {...NO_DICTATION}
      onKeyDownCapture={onKeyDownCapture}
      className="flex min-w-0 flex-col"
    >
      <AssistantComposer
        text={input.draft}
        isRunning={input.isRunning}
        onTextChange={input.setDraft}
        onSend={input.send}
        onStop={input.stop}
      />
    </div>
  );
};
