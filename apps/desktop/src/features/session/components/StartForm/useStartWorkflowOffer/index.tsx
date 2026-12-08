import { useCallback, type KeyboardEvent, type ReactNode } from 'react';
import { useEscapeLayer, type MenuEntry } from '@goodboy/ui';
import type { Workflow } from '@goodboy/types';
import { startWorkflowPlusOf } from '../startWorkflowPlusOf';
import { useWorkflowSuggestion } from '../useWorkflowSuggestion';
import { WorkflowSuggestion } from '../WorkflowSuggestion';

type UseParams = {
  readonly workflow: Workflow;
};

type Params = {
  readonly text: string;
  readonly presets: ReadonlyArray<Workflow>;
  readonly candidate: Workflow | null;
  readonly takenId: string | null;
  readonly isDisabled: boolean;
  readonly isOffered: boolean;
  readonly onTake: (params: UseParams) => void;
};

export type StartWorkflowOffer = Readonly<{
  suggestion: ReactNode;
  plus: ReadonlyArray<MenuEntry> | undefined;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}>;

export const useStartWorkflowOffer = ({
  text,
  presets,
  candidate,
  takenId,
  isDisabled,
  isOffered,
  onTake,
}: Params): StartWorkflowOffer => {
  const { suggestion, hide } = useWorkflowSuggestion({
    text,
    presets,
    candidate: isOffered ? candidate : null,
    isTaken: takenId !== null,
  });

  const use = useCallback(
    ({ workflow }: UseParams): void => {
      hide({ workflowId: workflow.id });
      onTake({ workflow });
    },
    [hide, onTake],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>): void => {
      if (suggestion === null || event.nativeEvent.isComposing) {
        return;
      }
      const isPlain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
      if (event.key === 'Tab' && isPlain) {
        event.preventDefault();
        use({ workflow: suggestion });
      }
    },
    [suggestion, use],
  );

  useEscapeLayer(() => {
    if (suggestion !== null) {
      hide({ workflowId: suggestion.id });
    }
  }, suggestion !== null);

  if (!isOffered) {
    return { suggestion: null, plus: undefined, onKeyDown };
  }

  return {
    suggestion:
      suggestion === null ? null : (
        <WorkflowSuggestion
          workflow={suggestion}
          isDisabled={isDisabled}
          onUse={() => use({ workflow: suggestion })}
          onHide={() => hide({ workflowId: suggestion.id })}
        />
      ),
    plus: startWorkflowPlusOf({ presets, takenId, onUse: use }),
    onKeyDown,
  };
};
