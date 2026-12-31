import { useEffect, useState } from 'react';
import { AutoDelegationLines } from '../../../../../../features/auto/chat/AutoDelegationLines';
import { FIXTURE_SESSION } from '../../../../../../features/auto/testing/autoViewFixtures';
import { WorkTimeContext } from '../../../../../../features/workTreeModel/workTimeSource';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';
import { browserStepsTimeOf } from './browserStepsTimeOf';
import { seedBrowserSteps, type BrowserStepsState } from './browserStepsSeed';

const NARROW = 360;
const WIDE = 720;

type Props = {
  readonly state: BrowserStepsState;
  readonly isNarrow?: boolean;
};

const stay = (): void => undefined;

export const BrowserStepsScene = ({ state, isNarrow = false }: Props) => {
  const [view, setView] = useState<AutoTreeView | null>(null);
  useEffect(() => setView(seedBrowserSteps({ state })), [state]);
  if (view === null) {
    return null;
  }
  return (
    <div
      data-shot
      style={{ width: isNarrow ? NARROW : WIDE }}
      className="bg-background text-foreground"
    >
      <div className="p-4">
        <WorkTimeContext.Provider value={browserStepsTimeOf({ view })}>
          <AutoDelegationLines
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={view.delegations}
            agents={[]}
            onOpenChild={stay}
            onOpenArtifact={stay}
          />
        </WorkTimeContext.Provider>
      </div>
    </div>
  );
};
