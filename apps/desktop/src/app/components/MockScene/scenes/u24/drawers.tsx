import { useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { selectDrawerPanel } from '../../../../../store/slices/drawer/selectDrawerPanel';
import { selectDrawerSizing } from '../../../../../store/slices/drawer/testing/selectDrawerSizing';
import { DrawerHost } from '../../../DrawerHost';
import { ScenePlacesRail } from '../ScenePlacesRail';
import { PlanDrawerRunStub } from '../u21/PlanDrawerRunStub';
import { seedPlanDrawerScene } from '../u21/planDrawerSeed';

const WIDE_WIDTH_PX = 1920;

type StageProps = {
  readonly width: number;
  readonly prepare: () => void;
  readonly main: ReactNode;
};

const DrawerSplitStage = ({ width, prepare, main }: StageProps) => {
  const [isReady, setIsReady] = useState(false);
  const isDrawerOpen = useAppStore((state) => selectDrawerPanel(state) !== null);
  const sizing = useAppStore(selectDrawerSizing);

  useEffect(() => {
    prepare();
    setIsReady(true);
  }, [prepare]);

  if (!isReady) {
    return null;
  }

  return (
    <div data-testid="drawer-split-stage" className="[&>div]:w-full" style={{ width }}>
      <AppShell
        leftRail={<ScenePlacesRail />}
        main={main}
        drawer={isDrawerOpen ? <DrawerHost /> : null}
        drawerSizing={sizing}
      />
    </div>
  );
};

const preparePlan = (): void => {
  seedPlanDrawerScene({ variant: 'follow' });
};

export const U24_DRAWERS_SCENES = {
  'drawer-split-plan': () => (
    <DrawerSplitStage width={WIDE_WIDTH_PX} prepare={preparePlan} main={<PlanDrawerRunStub />} />
  ),
};
