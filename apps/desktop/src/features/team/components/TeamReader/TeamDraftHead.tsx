import { Button } from '@goodboy/ui';
import { DockDraftBy } from '../../../../shared/dock/DockDraftBy';
import type { TeamDraft } from '../../../../store/slices/team/state';

type Props = {
  readonly draft: TeamDraft;
  readonly isEmpty: boolean;
  readonly isBehind: boolean;
  readonly canUndo: boolean;
  readonly onUndo: () => void;
};

export const TeamDraftHead = ({ draft, isEmpty, isBehind, canUndo, onUndo }: Props) => (
  <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight px-3 pt-tight">
    <div role="status" className="flex min-w-0 flex-1 basis-48 flex-col">
      {isEmpty ? null : <DockDraftBy readBy={draft.readBy} sources={draft.sources} />}
      {isBehind ? (
        <span className="text-meta text-warning">Newer messages came after this draft</span>
      ) : null}
    </div>
    {canUndo ? (
      <Button variant="ghost" size="sm" onClick={onUndo}>
        Undo
      </Button>
    ) : null}
  </div>
);
