import { useEffect, useState } from 'react';
import { Undo2 } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { Band, Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PromptField } from '../../../../shared/components/PromptField';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { SettingAnchor } from '../../../settings/settingRowAnchor';
import { saveWorkspaceInstructions } from '../../../session/startRun/saveWorkspaceInstructions';
import { usePolishGuidance } from '../../hooks/usePolishGuidance';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type TextParams = {
  readonly text: string;
};

export const InstructionsBand = ({ workspaceId }: Props) => {
  const saved = useAppStore((state) => workspaceInstructionsOf({ state, workspaceId }));
  const reportError = useAppStore((state) => state.reportError);
  const [draft, setDraft] = useState(saved);
  const [undo, setUndo] = useState<string | null>(null);
  const { polish, isPolishing } = usePolishGuidance({ workspaceId });

  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const write = async ({ text }: TextParams): Promise<boolean> => {
    if (text.trim() === saved) {
      return true;
    }
    try {
      await saveWorkspaceInstructions({ workspaceId, text });
      return true;
    } catch (error) {
      void reportError({
        title: "Couldn't save the instructions",
        error,
        workspaceId,
        recovery: NOTHING_CHANGED,
        retry: () => write({ text }),
      });
      return false;
    }
  };

  const onPolish = async () => {
    const polished = await polish(draft);
    if (polished === null || polished === draft) {
      return;
    }
    setUndo(draft);
    setDraft(polished);
    void write({ text: polished });
  };

  return (
    <Band ariaLabel="Instructions" inset="content">
      <SettingAnchor rowKey="instructions">
        <PromptField
          kind="document"
          label="Instructions"
          value={draft}
          onChange={setDraft}
          onBlur={() => void write({ text: draft })}
          onSubmit={() => void write({ text: draft })}
          keyLabels={{ send: 'saves' }}
          placeholder="One rule per line. Ask before touching migrations."
          disabled={isPolishing}
          minRows={8}
          maxRows={24}
          actions={
            <div className="flex shrink-0 items-center gap-1">
              {undo === null ? null : (
                <Button
                  size="xs"
                  variant="ghost"
                  aria-label="Undo the rewrite"
                  onClick={() => {
                    setDraft(undo);
                    void write({ text: undo });
                    setUndo(null);
                  }}
                >
                  <Undo2 size={ICON_SIZE.row} aria-hidden /> Undo
                </Button>
              )}
              <Button
                size="xs"
                variant="ghost"
                aria-label="Polish the instructions"
                isBusy={isPolishing}
                disabled={draft.trim() === ''}
                onClick={() => void onPolish()}
              >
                <CONCEPT_ICONS.enhance size={ICON_SIZE.row} aria-hidden />
                Polish
              </Button>
            </div>
          }
        />
      </SettingAnchor>
      <p className="text-meta text-muted-foreground">
        They reach the Lead, every agent of a run and new chats.
      </p>
    </Band>
  );
};
