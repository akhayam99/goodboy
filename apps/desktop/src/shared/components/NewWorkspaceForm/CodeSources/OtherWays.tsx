import { Button } from '@goodboy/ui';
import type { NewWorkspace } from '../useNewWorkspace';

type Props = {
  readonly model: NewWorkspace;
};

export const OtherWays = ({ model }: Props) => {
  const { draft, clone, isBusy } = model;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <span className="min-w-0 flex-1 text-meta text-faint-foreground">Something else?</span>
      <Button
        size="sm"
        variant="quiet"
        isBusy={draft.isPicking}
        disabled={isBusy}
        onClick={() => void draft.choose()}
      >
        Choose a folder
      </Button>
      <Button size="sm" variant="quiet" disabled={isBusy} onClick={clone.open}>
        Clone
      </Button>
      <Button size="sm" variant="quiet" isFlush disabled={isBusy} onClick={draft.startScratch}>
        Start a new one
      </Button>
    </div>
  );
};
