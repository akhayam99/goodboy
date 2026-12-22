import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Project } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly project: Project;
  readonly busy: boolean;
  readonly shouldFocus?: boolean;
};

const DESCRIPTION_MAX_LENGTH = 120;
const COUNTER_THRESHOLD = 20;
const SAVED_FEEDBACK_MS = 1500;

export const ProjectDescriptionField = ({ project, busy, shouldFocus = false }: Props) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const describeProject = useAppStore((state) => state.describeProject);
  const reportError = useAppStore((state) => state.reportError);
  const description = project.description ?? '';
  const [draft, setDraft] = useState(description);
  const [showSaved, setShowSaved] = useState(false);
  const remaining = DESCRIPTION_MAX_LENGTH - draft.length;
  const label = `Description of ${project.name}`;

  useEffect(() => {
    if (shouldFocus) {
      inputRef.current?.focus();
    }
  }, [shouldFocus]);

  const save = async () => {
    const trimmed = draft.trim();
    setDraft(trimmed);
    if (trimmed === description) {
      return;
    }
    try {
      await describeProject({ projectId: project.id, description: trimmed });
      setShowSaved(true);
      window.setTimeout(() => setShowSaved(false), SAVED_FEEDBACK_MS);
    } catch (error) {
      void reportError({
        title: `Couldn't save the description of ${project.name}`,
        error,
        recovery: CHECK_STATE,
      });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void save();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setDraft(description);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <textarea
        ref={inputRef}
        rows={1}
        value={draft}
        aria-label={label}
        maxLength={DESCRIPTION_MAX_LENGTH}
        placeholder="Add a one-line description"
        disabled={busy}
        onChange={(event) => setDraft(event.target.value.replace(/\n+/g, ' '))}
        onBlur={() => void save()}
        onKeyDown={onKeyDown}
        className="min-h-8 w-full min-w-0 resize-none rounded-md field-sizing-content border border-border-soft bg-background px-2 py-1 text-ui text-foreground outline-none placeholder:text-faint-foreground focus:border-border"
      />
      <div className="flex items-center gap-2 text-meta text-faint-foreground">
        <span className="flex-1">Every agent reads this next to the project name.</span>
        {showSaved ? <span className="text-success">Saved</span> : null}
        {remaining <= COUNTER_THRESHOLD ? <span>{remaining}</span> : null}
      </div>
    </div>
  );
};
