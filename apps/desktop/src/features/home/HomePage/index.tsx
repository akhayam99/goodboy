import { useEffect, useMemo, useState } from 'react';
import { Button, EmptyLine, PaneShell, ScrollFade } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { NAMES } from '../../../shared/utils/names';
import { PageGuideButton } from '../../../shared/components/PageGuideButton';
import { HomeGrid } from '../grid/HomeGrid';
import { visibleWidgetsOf } from '../grid/visibleWidgetsOf';
import { useHomeFacts } from '../hooks/useHomeFacts';
import { useLongRunning } from '../hooks/useLongRunning';
import { useMergedWeek } from '../hooks/useMergedWeek';
import { HiddenTray } from '../layout/HiddenTray';
import { sizesOf } from '../layout/sizesOf';
import { useFocusAfterGesture } from '../hooks/useFocusAfterGesture';
import { useHomeEditing } from '../hooks/useHomeEditing';
import { useHomeLayout } from '../hooks/useHomeLayout';
import { useHomeWidgetVerbs } from '../hooks/useHomeWidgetVerbs';
import { StartFirstSession } from '../StartFirstSession';
import { HomeTipBar } from '../tips/HomeTipBar';
import { useHomeTip } from '../hooks/useHomeTip';
import { LongRunning } from '../widgets/LongRunning';
import { MergedThisWeek } from '../widgets/MergedThisWeek';
import { NeedsYou } from '../widgets/NeedsYou';
import { NextUp } from '../widgets/NextUp';
import { ProviderLimits } from '../widgets/ProviderLimits';
import { RunningNow } from '../widgets/RunningNow';
import { SessionsToFinish } from '../widgets/SessionsToFinish';
import { Spend } from '../widgets/Spend';
import { TasksInbox } from '../widgets/TasksInbox';
import { WorkflowRules } from '../widgets/WorkflowRules';
import { WorkspaceSetup } from '../widgets/WorkspaceSetup';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomePage = ({ workspaceId }: Props) => {
  const layout = useHomeLayout({ workspaceId });
  const [isCustomizing, setIsCustomizing] = useState(false);
  const hasCalendar = useAppStore((state) => state.calendarSources.length > 0);
  useEffect(() => {
    void useAppStore.getState().loadCalendarSources();
  }, []);
  const { tip, failedTipId, dismiss } = useHomeTip();
  const { focusAfter } = useFocusAfterGesture();
  const layoutIds = useMemo(() => layout.entries.map((entry) => entry.id), [layout.entries]);
  const sizes = useMemo(() => sizesOf({ entries: layout.entries }), [layout.entries]);
  const facts = useHomeFacts({ workspaceId });
  const long = useLongRunning({ facts });
  const merged = useMergedWeek();
  const longIds = useMemo(() => new Set<string>(long.map((row) => row.session.id)), [long]);
  const ids = visibleWidgetsOf({
    facts,
    layout: layoutIds,
    mergedCount: merged.rows.length,
    longRunningCount: long.length,
    hasCalendar,
  });
  const isLongShown = ids.includes('longRunning');
  const isEmpty = !facts.isLoading && !facts.hasSessions;
  const { editing, hide, show } = useHomeEditing({ layout, ids, focusAfter });
  useHomeWidgetVerbs({ isEnabled: layout.isLoaded, onHide: hide, onShow: show });
  return (
    <PaneShell
      page="home"
      scroll="body"
      title={NAMES.home}
      actions={
        <>
          <Button size="sm" variant="quiet" onClick={() => setIsCustomizing((isOn) => !isOn)}>
            {isCustomizing ? 'Done' : 'Customize'}
          </Button>
          <PageGuideButton place="home" />
        </>
      }
    >
      <ScrollFade viewportClassName="flex flex-col gap-default pb-section">
        {isEmpty ? <StartFirstSession /> : null}
        {isCustomizing && tip !== null ? (
          <HomeTipBar tip={tip} isFailed={failedTipId === tip.id} onDismiss={dismiss} />
        ) : null}
        {layout.isLoaded && ids.length === 0 ? (
          <EmptyLine>Every card is hidden. Customize brings one back.</EmptyLine>
        ) : null}
        <HomeGrid
          ids={ids}
          sizes={sizes}
          editing={layout.isLoaded && isCustomizing ? editing : undefined}
          render={({ id, size }) => {
            switch (id) {
              case 'sessionsToFinish':
                return <SessionsToFinish facts={facts} size={size} />;
              case 'needsYou':
                return <NeedsYou facts={facts} size={size} />;
              case 'runningNow':
                return (
                  <RunningNow
                    facts={facts}
                    size={size}
                    longIds={longIds}
                    isLongShown={isLongShown}
                  />
                );
              case 'providerLimits':
                return <ProviderLimits facts={facts} size={size} />;
              case 'spend':
                return <Spend facts={facts} size={size} />;
              case 'tasksInbox':
                return <TasksInbox facts={facts} size={size} />;
              case 'mergedThisWeek':
                return <MergedThisWeek facts={facts} size={size} />;
              case 'longRunning':
                return <LongRunning facts={facts} size={size} />;
              case 'workflowRules':
                return <WorkflowRules facts={facts} size={size} />;
              case 'workspaceSetup':
                return <WorkspaceSetup facts={facts} size={size} />;
              case 'nextUp':
                return <NextUp facts={facts} />;
              default: {
                const exhaustive: never = id;
                return exhaustive;
              }
            }
          }}
        />
        {layout.isLoaded && (isCustomizing || layout.isSaveFailed) ? (
          <HiddenTray
            tray={layout.tray}
            isSaveFailed={layout.isSaveFailed}
            onShow={show}
            onRetry={layout.retry}
          />
        ) : null}
      </ScrollFade>
    </PaneShell>
  );
};
