import { Button, Markdown } from '@goodboy/ui';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { ActLine } from '../ActLine';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'done' | 'answer' | 'unheard' }>;
};

export const LineBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  const { pendingKeys, run } = usePendingAction();
  if (view.kind === 'unheard') {
    return <p className="line-clamp-3 text-prose text-foreground">{view.line}</p>;
  }
  const standIn =
    view.standIn === undefined ? null : (
      <p className="text-meta text-muted-foreground">{view.standIn}</p>
    );
  if (view.kind === 'answer') {
    return (
      <div className="flex min-w-0 flex-col gap-default">
        <div className="line-clamp-3 min-w-0 text-prose text-foreground">
          <Markdown text={view.markdown} />
        </div>
        {standIn}
      </div>
    );
  }
  const undo = view.canUndo ? (
    <Button
      variant="quiet"
      size="sm"
      isFlush
      aria-label={NAMES.undoVoiceCommand}
      isBusy={pendingKeys.has(view.id)}
      onClick={() => {
        void run({
          key: view.id,
          failureTitle: NAMES.undoVoiceCommand,
          task: () => useAppStore.getState().undoHistoryEntry({ entryId: view.id, ports }),
        });
      }}
    >
      Undo
    </Button>
  ) : null;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <ol className="flex min-w-0 flex-col">
        <ActLine status="done" text={view.line} action={undo} />
      </ol>
      {standIn}
    </div>
  );
};
