import { useState } from 'react';
import { Lightbulb } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, POPOVER_WIDTH_CLASS, POPOVER_WIDTH_PX, useDropdown } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { ComposerSetting } from '../../../../shared/components/ComposerSurface/ComposerSetting';
import { PromptField } from '../../../../shared/components/PromptField';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { saveWorkspaceInstructions } from '../../startRun/saveWorkspaceInstructions';
import { hintStateOf } from './hintStateOf';

type PickParams = {
  readonly next: string | null;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly value: string;
  readonly workspaceText: string;
  readonly workspaceName: string;
  readonly isDisabled: boolean;
  readonly onPick: (params: PickParams) => void;
};

const COPY = START_KIND_COPY.guidance;

export const StartGuidanceChip = ({
  workspaceId,
  value,
  workspaceText,
  workspaceName,
  isDisabled,
  onPick,
}: Props) => {
  const dropdown = useDropdown({
    expectedHeight: 420,
    expectedWidth: POPOVER_WIDTH_PX.standard,
    width: POPOVER_WIDTH_CLASS.standard,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hint = hintStateOf({ text: value, defaultText: workspaceText, workspaceName });
  const canMakeDefault = hint.isCustom && hint.isSet;

  const makeDefault = async (): Promise<void> => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const outcome = await saveWorkspaceInstructions({
        workspaceId,
        text: value,
        base: workspaceText,
      });
      if (outcome === 'changed') {
        setError(COPY.changedElsewhere);
        return;
      }
      onPick({ next: null });
    } catch {
      setError(COPY.saveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ComposerSetting
      dropdown={dropdown}
      name={hint.label}
      title={COPY.title}
      icon={<Lightbulb size={ICON_SIZE.row} aria-hidden />}
      value={COPY.label}
      isMarked={hint.isSet}
      isChanged={hint.isCustom}
      isDisabled={isDisabled}
      tooltip={value.trim() === '' ? COPY.reader : value.trim()}
      error={error}
    >
      <div className="flex min-w-0 flex-col gap-default px-3 py-default">
        <p className="text-meta text-muted-foreground">{COPY.reader}</p>
        <section
          aria-label={COPY.defaultBlock}
          className="flex min-w-0 flex-col gap-tight"
          data-hint-block="default"
        >
          <div className="flex min-w-0 items-baseline justify-between gap-tight">
            <span className="text-ui text-foreground">{COPY.defaultBlock}</span>
            <span className="text-meta text-faint-foreground">
              {COPY.defaultSource({ name: workspaceName })}
            </span>
          </div>
          <p className="line-clamp-3 whitespace-pre-wrap text-meta text-muted-foreground">
            {workspaceText.trim() === ''
              ? COPY.defaultEmpty({ name: workspaceName })
              : workspaceText.trim()}
          </p>
        </section>
        <section
          aria-label={COPY.sessionBlock}
          className="flex min-w-0 flex-col gap-tight"
          data-hint-block="session"
        >
          <div className="flex min-w-0 items-baseline justify-between gap-tight">
            <span className="text-ui text-foreground">{COPY.sessionBlock}</span>
            {hint.status === null ? null : (
              <span className="text-meta text-faint-foreground">{hint.status}</span>
            )}
          </div>
          <PromptField
            kind="document"
            label={COPY.field}
            value={value}
            onChange={(next) => onPick({ next })}
            placeholder={COPY.placeholder}
            disabled={isDisabled}
            minRows={3}
            maxRows={8}
          />
        </section>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-tight">
          <span className="flex min-w-0 items-center gap-tight">
            <Button
              variant="ghost"
              size="sm"
              disabled={isDisabled || !hint.isCustom}
              onClick={() => onPick({ next: null })}
            >
              {COPY.useDefault}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isDisabled || !hint.isSet}
              onClick={() => onPick({ next: '' })}
            >
              {COPY.none}
            </Button>
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={isDisabled || !canMakeDefault}
            isBusy={isSaving}
            busyLabel={COPY.makeDefault}
            onClick={() => void makeDefault()}
          >
            {COPY.makeDefault}
          </Button>
        </div>
      </div>
    </ComposerSetting>
  );
};
