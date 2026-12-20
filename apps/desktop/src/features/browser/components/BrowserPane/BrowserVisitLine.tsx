import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
};

const OPEN = 'Open';

export const BrowserVisitLine = ({ model }: Props) => {
  const visit = model.visit;
  if (visit === null) {
    return null;
  }
  return (
    <div data-browser-visit="" className="flex items-center gap-tight px-inset">
      <p role="status" className="min-w-0 flex-1 text-meta text-muted-foreground">
        {`From ${visit.ownerTitle}. Send to agent and Select an element work in that session.`}
      </p>
      <Button
        variant="ghost"
        size="sm"
        intent={actionIntentOf({ verb: OPEN })}
        onClick={visit.goTo}
      >
        {`${OPEN} ${visit.ownerTitle}`}
      </Button>
    </div>
  );
};
