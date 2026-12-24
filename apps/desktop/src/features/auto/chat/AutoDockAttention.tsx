import { Button, type Tone } from '@goodboy/ui';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DockStateLine } from '../../../shared/components/DockStateLine';
import type { TailActionId, TailFacts } from '../../live-state/tailFacts';
import { autoLimitOpenEvent } from './autoLimitOpenEvent';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly view: AutoTreeView;
  readonly facts: TailFacts;
  readonly tone: Tone;
  readonly actions: AutoTreeActions;
};

export const AutoDockAttention = ({ view, facts, tone, actions }: Props) => {
  const handlers: Partial<Record<TailActionId, () => void>> = {
    retry: () => void actions.retry({ view }),
    changeLimit: () =>
      window.dispatchEvent(new Event(autoLimitOpenEvent({ treeId: view.tree.id }))),
  };
  const moves = facts.actions.filter((action) => handlers[action.id] !== undefined);

  return (
    <DockStateLine state={facts.state} tone={tone} sentence={facts.phrase}>
      {moves.map((action) => (
        <Button
          key={action.id}
          variant={action.id === 'retry' ? 'primary' : 'quiet'}
          size={action.id === 'retry' ? 'sm' : 'xs'}
          onClick={() => handlers[action.id]?.()}
        >
          {action.label}
        </Button>
      ))}
    </DockStateLine>
  );
};
