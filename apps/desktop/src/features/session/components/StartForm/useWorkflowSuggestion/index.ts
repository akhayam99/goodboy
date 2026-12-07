import { useCallback, useEffect, useState } from 'react';
import type { Workflow, WorkflowId } from '@goodboy/types';

const PAUSE_MS = 500;

const NO_HIDDEN: ReadonlyArray<WorkflowId> = [];

type Params = {
  readonly text: string;
  readonly presets: ReadonlyArray<Workflow>;
  readonly candidate: Workflow | null;
  readonly isTaken: boolean;
};

type Settled = Readonly<{
  text: string;
  workflowId: WorkflowId;
}>;

type HideParams = {
  readonly workflowId: WorkflowId;
};

export type WorkflowSuggestionModel = Readonly<{
  suggestion: Workflow | null;
  hide: (params: HideParams) => void;
}>;

export const useWorkflowSuggestion = ({
  text,
  presets,
  candidate,
  isTaken,
}: Params): WorkflowSuggestionModel => {
  const asked = text.trim();
  const candidateId = candidate === null ? null : candidate.id;
  const [settled, setSettled] = useState<Settled | null>(null);
  const [hidden, setHidden] = useState<ReadonlyArray<WorkflowId>>(NO_HIDDEN);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSettled(candidateId === null ? null : { text: asked, workflowId: candidateId }),
      PAUSE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [asked, candidateId]);

  useEffect(() => {
    if (asked === '') {
      setHidden(NO_HIDDEN);
    }
  }, [asked]);

  const hide = useCallback(({ workflowId }: HideParams): void => {
    setHidden((current) => (current.includes(workflowId) ? current : [...current, workflowId]));
  }, []);

  const suggestion =
    settled !== null &&
    settled.text === asked &&
    settled.workflowId === candidateId &&
    !hidden.includes(settled.workflowId) &&
    !isTaken
      ? (presets.find((preset) => preset.id === settled.workflowId) ?? null)
      : null;

  return { suggestion, hide };
};
