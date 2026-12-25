import type { CardView } from '../../cardViewOf';
import { ActLine } from '../ActLine';
import { AgentWorking } from '../AgentWorking';
import { CardRows } from './CardRows';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'working' }>;
};

export const WorkingBody = ({ view }: Props) => {
  if (view.steps !== undefined) {
    return <CardRows steps={view.steps} />;
  }
  if (view.doing !== undefined) {
    return (
      <ol className="flex min-w-0 flex-col">
        <ActLine status="running" text={view.doing} />
      </ol>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <p data-voice-words="" className="line-clamp-3 text-prose text-faint-foreground">
        {view.said}
      </p>
      <AgentWorking label={null} />
    </div>
  );
};
