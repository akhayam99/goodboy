import { SquareTerminal } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { runOriginOf } from '../../runOriginOf';

type Props = {
  readonly sessionId: SessionId;
  readonly address: string;
};

export const BrowserRunChip = ({ sessionId, address }: Props) => {
  const run = useAppStore((state) => runOriginOf({ runs: state.terminalRuns, sessionId, address }));
  if (run === null) {
    return null;
  }
  return (
    <span className="flex min-w-0 max-w-48 shrink items-center gap-1 text-meta text-muted-foreground">
      <SquareTerminal className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{`from ${run.scriptName} in ${run.projectName}`}</span>
    </span>
  );
};
