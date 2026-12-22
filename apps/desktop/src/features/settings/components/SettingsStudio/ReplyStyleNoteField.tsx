import { useEffect, useId, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import {
  Button,
  FieldError,
  fieldErrorAriaOf,
  formatError,
  ICON_SIZE,
  Textarea,
} from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useGithubProjectRoots } from '../../hooks/useGithubProjectRoots';
import { useResolution } from '../../../providers/hooks/useResolution';
import { resolutionAsTask } from '../../../providers/resolutionAsTask';
import { learnWorkspaceReplyStyle } from '../../../resolve/learnWorkspaceReplyStyle';
import type { SettingSave } from '../../hooks/useSettingSave';
import { SaveErrorHelp } from './SaveErrorHelp';

const LearnIcon = CONCEPT_ICONS.enhance;
const LEARNS_ON_GITHUB = 'Learns from your replies on GitHub.';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly value: string | null;
  readonly isDisabled: boolean;
  readonly save: Pick<SettingSave<unknown>, 'error' | 'isSaving' | 'retry'>;
  readonly onSave: (note: string | null) => void;
};

export const ReplyStyleNoteField = ({ workspaceId, value, isDisabled, save, onSave }: Props) => {
  const id = useId();
  const errorId = `${id}-error`;
  const saveErrorId = useId();
  const [draft, setDraft] = useState(value ?? '');
  const [isLearning, setIsLearning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const githubRoots = useGithubProjectRoots({ workspaceId });
  const canLearn = githubRoots !== null && githubRoots.length > 0;
  const resolution = useResolution({ task: 'prose_polish', workspaceId });

  useEffect(() => {
    setDraft(value ?? '');
  }, [value]);

  const learn = async () => {
    if (githubRoots === null) {
      return;
    }
    setError(null);
    setIsLearning(true);
    try {
      const note = await learnWorkspaceReplyStyle({
        workspaceId,
        githubRoots,
        taskModel: resolutionAsTask({ resolution }),
      });
      setDraft(note);
      onSave(note);
    } catch (learnError) {
      setError(formatError(learnError));
    } finally {
      setIsLearning(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-meta text-foreground">
        Style note
      </label>
      {canLearn ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            isBusy={isLearning}
            disabled={isDisabled}
            onClick={() => void learn()}
          >
            <LearnIcon size={ICON_SIZE.row} aria-hidden />
            {isLearning ? 'Reading your replies' : 'Learn from your replies'}
          </Button>
          <span className="text-meta text-faint-foreground">{LEARNS_ON_GITHUB}</span>
        </div>
      ) : null}
      <Textarea
        id={id}
        {...fieldErrorAriaOf(
          error === null ? { id: saveErrorId, error: save.error } : { id: errorId, error },
        )}
        value={draft}
        autoGrow
        minRows={2}
        disabled={isDisabled || isLearning}
        placeholder="Short. Starts lowercase. Never thanks."
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== (value ?? '')) {
            onSave(draft.trim() === '' ? null : draft);
          }
        }}
      />
      <FieldError id={errorId} error={error} />
      {save.error === null ? null : <SaveErrorHelp id={saveErrorId} save={save} />}
      <p className="text-meta text-muted-foreground">
        You can edit this note. Agents follow it instead of a preset, and replies stay terse until
        it has text.
      </p>
    </div>
  );
};
