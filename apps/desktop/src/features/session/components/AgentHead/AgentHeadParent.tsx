import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { parentCrumbOf } from './parentCrumbOf';

type Props = {
  readonly sessionId: SessionId;
};

export const AgentHeadParent = ({ sessionId }: Props) => {
  const label = useAppStore((state) => parentCrumbOf({ state, sessionId })?.label ?? null);
  if (label === null) {
    return null;
  }
  const open = () => {
    const state = useAppStore.getState();
    const crumb = parentCrumbOf({ state, sessionId });
    if (crumb === null) {
      return;
    }
    state.upTo({ to: crumb.place });
  };
  return (
    <>
      <Button
        variant="quiet"
        size="xs"
        data-head-parent=""
        className="min-w-0 max-w-48 shrink px-1"
        onClick={open}
      >
        <span className="min-w-0 truncate">{label}</span>
      </Button>
      <span aria-hidden className="shrink-0 text-faint-foreground">
        /
      </span>
    </>
  );
};
