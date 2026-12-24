import { Button, Markdown } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'done' | 'answer' | 'unheard' }>;
};

export const LineBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  return (
    <div className="flex min-w-0 flex-col items-start gap-default">
      {view.kind === 'answer' ? (
        <div className="line-clamp-3 min-w-0 text-prose text-foreground">
          <Markdown text={view.markdown} />
        </div>
      ) : (
        <p className="line-clamp-3 text-prose text-foreground">{view.line}</p>
      )}
      {view.kind === 'done' && view.canUndo ? (
        <Button
          variant="quiet"
          size="sm"
          aria-label={NAMES.undoVoiceCommand}
          onClick={() => void useAppStore.getState().undoHistoryEntry({ entryId: view.id, ports })}
        >
          Undo
        </Button>
      ) : null}
    </div>
  );
};
