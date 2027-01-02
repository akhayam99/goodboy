import { useCallback, useRef, useState } from 'react';
import { DrawerFrame, type TitleSlotParams } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useReloadSurface } from '../../../../shared/hooks/useReloadSurface';
import { selectDockDrawer } from '../../../../store/slices/drawer/selectDockDrawer';
import { useBrowserPage } from '../../hooks/useBrowserPage';
import { useBrowserPane } from '../../hooks/useBrowserPane';
import { useBrowserTools } from '../../hooks/useBrowserTools';
import { useConsoleEntries } from '../../hooks/useConsoleEntries';
import { useElementPick } from '../../hooks/useElementPick';
import { useNativePlacement } from '../../hooks/useNativePlacement';
import { useParkedTab } from '../../hooks/useParkedTab';
import { usePasskeyOffer } from '../../hooks/usePasskeyOffer';
import { consoleCounts } from '../../consoleCounts';
import { devicePresetOf } from '../../devicePresets';
import { isOtherWindow } from '../../isOtherWindow';
import { tabListCountOf } from '../../tabListCountOf';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { BrowserAddressRow } from './BrowserAddressRow';
import { BrowserTabStrip } from './BrowserTabStrip';
import { BrowserToolsDock } from '../BrowserToolsDock';
import { browserStripGroupsOf } from './browserStripGroupsOf';
import { BrowserNotice } from './BrowserNotice';
import { BrowserPasskeyNotice } from './BrowserPasskeyNotice';
import { BrowserPasskeyOffer } from './BrowserPasskeyOffer';
import { BrowserSignInNotice } from './BrowserSignInNotice';
import { BrowserLeadLine } from './BrowserLeadLine';
import { BrowserLendLine } from './BrowserLendLine';
import { BrowserPickComposer } from './BrowserPickComposer';
import { BrowserSendLine } from './BrowserSendLine';
import { BrowserView } from './BrowserView';
import { BrowserVisitLine } from './BrowserVisitLine';
import { useToolScope } from '../../../../shared/hooks/useToolScope';

type Props = {
  readonly sessionId: SessionId;
  readonly onClose: () => void;
};

export const BrowserPane = ({ sessionId, onClose }: Props) => {
  const model = useBrowserPane({ sessionId });
  const scope = useToolScope({ sessionId });
  const frame = useRef<HTMLDivElement | null>(null);
  const view = useRef<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const [isTabsInHead, setIsTabsInHead] = useState(true);
  const onTitleSlot = useCallback(({ isInHead }: TitleSlotParams) => setIsTabsInHead(isInHead), []);
  const shownTab = model.shown?.tab ?? null;
  const title = shownTab === null ? '' : model.titleOf({ tab: shownTab });
  const isOnScreen = useAppStore((state) => selectDockDrawer({ state })?.kind === 'browser');
  const boundLiveId = useAppStore((state) =>
    shownTab === null ? undefined : state.browserLiveTabs[model.liveSessionId]?.[shownTab.id],
  );
  const parked = useParkedTab({ sessionId: model.liveSessionId, liveId: boundLiveId });
  const consoleLog = useConsoleEntries({
    sessionId: model.liveSessionId,
    liveId: model.shownLiveId,
    isOpen: isOnScreen,
  });
  const tools = useBrowserTools({
    errorCount: consoleCounts({ entries: consoleLog.entries }).errors,
  });

  useReloadSurface({
    isEnabled: isOnScreen,
    isMain: false,
    hasNativeView: true,
    root,
    reload: model.reload,
    reloadFromOrigin: model.reloadFromOrigin,
  });

  const pick = useElementPick({
    sessionId,
    liveId: model.visit === null ? model.shownLiveId : null,
    pageTitle: title,
    isShown: isOnScreen,
    onError: model.showError,
  });

  const cover = useNativePlacement({
    sessionId: model.liveSessionId,
    frame,
    view,
    tab: parked.isParked || parked.isChecking ? null : shownTab,
    attempt: model.wakeAttempt,
    maxWidth: devicePresetOf({ id: model.devicePreset }).width,
    onError: ({ error, tabId }) => {
      if (tabId !== null && tabId !== shownTab?.id) {
        return;
      }
      const state = useAppStore.getState();
      if (model.visit !== null && shownTab !== null && isOtherWindow({ error })) {
        state.markBrowserTabElsewhere({ tabId: shownTab.id });
        state.endBrowserVisit({ sessionId });
        return;
      }
      model.failView({ error });
    },
    onRecovered: model.settleView,
  });

  const { shown: lend } = model.lends;
  const isLent = lend !== null;
  const hasAsk = lend !== null && lend.ask !== null;
  const hasPasskeyLine = model.passkeyAsk !== null || model.isPasskeyBlocked;
  const isPasskeyFirst = !hasAsk && hasPasskeyLine;
  const passkeyOffer = usePasskeyOffer({ offer: model.passkeyOffer });
  const hasOffer = passkeyOffer.isShown && !isLent && !hasPasskeyLine;

  const page = useBrowserPage({ sessionId: model.sessionId, isReload: false });
  const hasTabsInHead =
    isTabsInHead &&
    (model.isDrafting ||
      browserStripGroupsOf({ model }).some((group) => group.tabs.length > 0) ||
      tabListCountOf({ groups: page.groups, sessionId: model.sessionId }).hasOthers);

  return (
    <DrawerFrame
      isDock
      title="Browser"
      titleContent={
        hasTabsInHead ? <BrowserTabStrip model={model} scope={scope} placement="head" /> : undefined
      }
      onTitleSlot={onTitleSlot}
      icon={CONCEPT_ICONS.browser}
      count={hasTabsInHead ? undefined : scope}
      onClose={onClose}
      scroll="self"
    >
      <div ref={root} className="flex min-h-0 flex-1 flex-col gap-1">
        <BrowserAddressRow
          model={model}
          isAddressShortcutOn={isOnScreen}
          isTabsInRow={!isTabsInHead}
          scope={scope}
          tools={tools}
          pick={model.visit === null ? pick : undefined}
        />
        {pick.picks.length > 0 ? <BrowserPickComposer sessionId={sessionId} pick={pick} /> : null}
        {isLent ? null : <BrowserVisitLine model={model} />}
        {isPasskeyFirst ? null : <BrowserLendLine lends={model.lends} tab={model.shown?.tab} />}
        <BrowserLeadLine sessionId={sessionId} />
        {model.error === null ? null : (
          <p role="alert" className="px-4 text-meta text-danger">
            {model.error}
          </p>
        )}
        <BrowserNotice notice={model.notice} onDismiss={model.dismissNotice} />
        <BrowserSendLine pageSend={model.pageSend} />
        {hasAsk ? null : <BrowserPasskeyNotice model={model} />}
        {hasOffer ? (
          <BrowserPasskeyOffer onAdd={model.addPasskey} onDismiss={passkeyOffer.dismiss} />
        ) : null}
        {isLent || hasPasskeyLine || hasOffer ? null : (
          <BrowserSignInNotice model={model} entries={consoleLog.entries} />
        )}
        <BrowserToolsDock
          tools={tools}
          hasTab={shownTab !== null}
          model={model}
          title={title}
          log={consoleLog}
        >
          <BrowserView
            frame={frame}
            view={view}
            shown={model.shown}
            title={title}
            cover={cover}
            devicePreset={model.devicePreset}
            onNew={model.isDrafting ? undefined : model.startDraft}
            onWake={parked.isParked ? parked.wake : undefined}
          />
        </BrowserToolsDock>
      </div>
    </DrawerFrame>
  );
};
