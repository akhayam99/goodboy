import { useState } from 'react';
import { Undo2 } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { Band, Button, ICON_SIZE, Notice } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PromptField } from '../../../../shared/components/PromptField';
import { SettingAnchor } from '../../../settings/settingRowAnchor';
import { useInstructionsDraft } from '../../hooks/useInstructionsDraft';
import { usePolishGuidance } from '../../hooks/usePolishGuidance';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const InstructionsBand = ({ workspaceId }: Props) => {
  const { draft, isSaving, isChangedElsewhere, edit, save, keepMine, takeOther } =
    useInstructionsDraft({ workspaceId });
  const [undo, setUndo] = useState<string | null>(null);
  const { polish, isPolishing } = usePolishGuidance({ workspaceId });

  const onTakeOther = (): void => {
    setUndo(draft);
    takeOther();
  };

  const onPolish = async () => {
    const polished = await polish(draft);
    if (polished === null || polished === draft) {
      return;
    }
    setUndo(draft);
    edit({ text: polished });
    void save({ text: polished });
  };

  return (
    <Band ariaLabel="Instructions" inset="content">
      <SettingAnchor rowKey="instructions">
        <PromptField
          kind="document"
          label="Instructions"
          value={draft}
          onChange={(text) => edit({ text })}
          onBlur={() => void save({ text: draft })}
          onSubmit={() => void save({ text: draft })}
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
                    edit({ text: undo });
                    void save({ text: undo });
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
      {isChangedElsewhere ? (
        <Notice
          tone="warning"
          placement="inline"
          role="status"
          title="Another window changed the instructions."
          body="What you wrote here isn't saved yet."
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={onTakeOther}>
                Use the other text
              </Button>
              <Button
                size="sm"
                variant="secondary"
                isBusy={isSaving}
                onClick={() => void keepMine()}
              >
                Keep mine
              </Button>
            </>
          }
        />
      ) : null}
      <p className="text-meta text-muted-foreground">
        They reach the Lead, every agent of a run and new chats.
      </p>
    </Band>
  );
};
