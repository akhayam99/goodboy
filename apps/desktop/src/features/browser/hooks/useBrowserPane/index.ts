import { useEffect, useMemo, useRef, useState } from 'react';
import { copyToClipboard } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectDockDrawer } from '../../../../store/slices/drawer/selectDockDrawer';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { openLinkOrThrow } from '../../../open/openLinkOrThrow';
import { addressOf } from '../../addressOf';
import { addressTextOf } from '../../addressTextOf';
import { browserFailureText } from '../../browserFailureText';
import { browserHost } from '../../browserHost';
import { browserPaneRequests } from '../../browserPaneRequests';
import { hostOf } from '../../hostOf';
import { isFileAddress } from '../../isFileAddress';
import { isTabGone } from '../../isTabGone';
import { openPage } from '../../openPage';
import { outsideAddressOf } from '../../outsideAddressOf';
import { showBrowserTab } from '../../showBrowserTab';
import { pinProjectOf } from '../../pinProjectOf';
import { workspaceNameOf } from '../../workspaceNameOf';
import { shownTabOf } from '../../shownTabOf';
import { dataClearedText } from '../../dataClearedText';
import { visitEndTextOf } from '../../visitEndTextOf';
import { siteHostOf } from '../../siteHostOf';
import type { BrowserPageSend, BrowserPaneModel, BrowserTarget } from '../../types';
import { useFavicon } from '../useFavicon';
import { useHistoryState } from '../useHistoryState';
import { useLiveTabFacts } from '../useLiveTabFacts';
import { useOpenedPopups } from '../useOpenedPopups';
import { useSaveLiveAddresses } from '../useSaveLiveAddresses';
import { useSendPageToAgent } from '../useSendPageToAgent';
import { useTabLoad } from '../useTabLoad';
import { isFigmaAddress } from '../../../session/figmaLink/isFigmaAddress';
import { parseFigmaFrameUrl } from '../../../session/figmaLink/parseFigmaFrameUrl';
import { linkFigmaFrame } from '../../../session/figmaLink/linkFigmaFrame';
import { useDeviceAgent } from '../useDeviceAgent';
import { useBrowserLendFacts } from '../useBrowserLendFacts';
import { useBrowserWorkspaceTabs } from '../../../../shared/hooks/useBrowserWorkspaceTabs';
import { useTabStates } from '../useTabStates';
import { useSiteTrail } from '../useSiteTrail';
import { useSiteRecords } from '../useSiteRecords';
import { usePasskeys } from '../usePasskeys';
import { recordsClearedText } from '../../recordsClearedText';
import { currentPlatform } from '../../../../shared/platform';

type Params = {
  readonly sessionId: SessionId;
};

type TargetParams = {
  readonly target: BrowserTarget;
};

type LiveParams = {
  readonly liveId: string | undefined;
};

type HostTabParams = {
  readonly tabId: string;
};

type StepParams = {
  readonly step: () => Promise<unknown>;
};

type CommandParams = {
  readonly command: (params: HostTabParams) => Promise<unknown>;
};

type TitleParams = {
  readonly tab: BrowserTab;
};

type PageSendParams = {
  readonly pageSend: BrowserPageSend;
};

type DoneParams = {
  readonly isDone: boolean;
};

type UrlParams = {
  readonly url: string;
};

const FIGMA_LINKED_NOTICE = 'Linked this frame to the session.';
const FIGMA_LINK_FAILED = "Couldn't link the frame to the session.";
const INSPECT_NOTICE = 'Open the Develop menu in Safari and pick this tab.';
const NO_TABS: ReadonlyArray<BrowserTab> = [];
const OWNER_FALLBACK = 'another session';
const FALLBACK_BOUNDS = { x: 0, y: 0, width: 1, height: 1 };

const visitPageSendOf = ({ pageSend }: PageSendParams): BrowserPageSend => ({
  ...pageSend,
  canSend: false,
  canSendTab: () => false,
  send: () => undefined,
  sendShown: () => undefined,
});

const mustBeDone = ({ isDone }: DoneParams): void => {
  if (!isDone) {
    throw new Error('tab-not-saved');
  }
};

const targetOfUrl = ({ url }: UrlParams): BrowserTarget =>
  isFileAddress({ url }) ? { kind: 'local', path: addressTextOf({ url }) } : { kind: 'web', url };

export const useBrowserPane = ({ sessionId }: Params): BrowserPaneModel => {
  const tabs = useAppStore((state) => state.browserSessionTabs[sessionId] ?? NO_TABS);
  const activeId = useAppStore((state) => state.browserActiveTab[sessionId] ?? null);
  const pinId = useAppStore((state) => state.browserShownPin[sessionId] ?? null);
  const projectId = useAppStore((state) => pinProjectOf({ state, sessionId }));
  const projectName = useAppStore((state) =>
    projectId === null ? null : (projectById(state.projects, projectId)?.name ?? null),
  );
  const pins = useAppStore((state) =>
    projectId === null ? NO_TABS : (state.browserProjectPins[projectId] ?? NO_TABS),
  );
  const workspaceName = useAppStore((state) => workspaceNameOf({ state, sessionId }));
  const live = useAppStore((state) => state.browserLiveTabs[sessionId]);
  const visited = useAppStore((state) => state.browserVisitedTab[sessionId] ?? null);
  const visitOwnerId = visited === null || visited.end !== null ? null : visited.ownerSessionId;
  const ownerTabs = useAppStore((state) =>
    visitOwnerId === null ? NO_TABS : (state.browserSessionTabs[visitOwnerId] ?? NO_TABS),
  );
  const visitLive = useAppStore((state) =>
    visitOwnerId === null ? undefined : state.browserLiveTabs[visitOwnerId],
  );
  const hasOwnerRows = useAppStore(
    (state) => visitOwnerId !== null && state.browserSessionTabs[visitOwnerId] !== undefined,
  );
  const visitedTab = ownerTabs.find((tab) => tab.id === visited?.tabId) ?? null;
  const ownerSessionId = visitedTab === null ? null : visitOwnerId;
  const liveSessionId = ownerSessionId ?? sessionId;
  const ownerTitle = visited?.ownerTitle ?? OWNER_FALLBACK;
  const shownLive = visitedTab === null ? live : visitLive;
  const liveOf = ({ tab }: TitleParams) => (tab.id === visitedTab?.id ? visitLive : live)?.[tab.id];
  const draftEnds = useAppStore((state) => state.browserDraftEnds[sessionId] ?? 0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { states, reconcile } = useTabStates();
  const isOnScreen = useAppStore((state) => selectDockDrawer({ state })?.kind === 'browser');
  const hasAwakeTab = Object.values(shownLive ?? {}).some((liveId) => {
    const state = states.get(liveId);
    return state !== 'asleep' && state !== 'closed';
  });
  const { facts, refresh } = useLiveTabFacts({
    sessionId: liveSessionId,
    isWatching: isOnScreen && hasAwakeTab,
    onPolled: ({ facts: told }) => {
      reconcile({ facts: told });
      told.forEach((fact) => {
        if (fact.state !== 'closed') {
          return;
        }
        const state = useAppStore.getState();
        state.unmarkBrowserTabElsewhere({ tabId: fact.id });
        Object.entries(state.browserLiveTabs[fact.sessionId] ?? {}).forEach(([rowId, liveId]) => {
          if (liveId === fact.id) {
            state.unmarkBrowserTabElsewhere({ tabId: rowId });
          }
        });
      });
    },
    onError: ({ error: failure }) => setError(browserFailureText({ error: failure })),
  });
  const [isDrafting, setIsDrafting] = useState(false);
  const [wakeAttempt, setWakeAttempt] = useState(0);
  const shown = isDrafting
    ? null
    : visitedTab === null
      ? shownTabOf({ tabs, pins, activeId, pinId })
      : { tab: visitedTab, isPin: false };
  const shownLiveId = shown === null ? undefined : liveOf({ tab: shown.tab });
  const factOf = ({ liveId }: LiveParams) =>
    liveId === undefined ? undefined : facts.find((fact) => fact.id === liveId);
  const isLiveAsleep = ({ liveId }: LiveParams): boolean => {
    const state = liveId === undefined ? undefined : states.get(liveId);
    return state === 'asleep' || state === 'closed';
  };
  const hasShownView = shownLiveId !== undefined && states.get(shownLiveId) !== 'closed';
  const shownFact = factOf({ liveId: shownLiveId });
  const url = shownFact?.url ?? shown?.tab.url ?? '';
  const isPasskeyBlocked = shownFact?.isPasskeyBlocked === true;
  const passkeyAsk = shownFact?.passkeyAsk ?? null;
  const address = addressTextOf({ url });
  const canOpenOutside =
    outsideAddressOf({ url }) !== null && passkeyAsk === null && !isPasskeyBlocked;
  const siteHost = siteHostOf({ url });
  const titleOfTab = ({ tab }: TitleParams): string => {
    const fact = factOf({ liveId: liveOf({ tab }) });
    if (fact !== undefined && fact.title !== '') {
      return fact.title;
    }
    return tab.title === '' ? hostOf({ url: fact?.url ?? tab.url }) : tab.title;
  };
  const device = useDeviceAgent({
    tabId: shown?.tab.id ?? null,
    liveId: shownLiveId,
    title: shown === null ? '' : titleOfTab({ tab: shown.tab }),
    onNote: ({ note }) => setNotice(note),
    onError: ({ error: text }) => setError(text),
  });
  const shownLiveIdRef = useRef(shownLiveId);
  shownLiveIdRef.current = shownLiveId;
  const isLoading = useAppStore(
    (state) => shownLiveId !== undefined && state.browserLoads[shownLiveId] !== undefined,
  );
  const history = useHistoryState({ tabId: shownLiveId, signal: `${url}|${isLoading}` });
  const [loadMark, setLoadMark] = useState(0);
  const siteTrail = useSiteTrail({
    tabId: shownLiveId,
    host: siteHost,
    isReadable: hasShownView && currentPlatform() === 'darwin',
    mark: loadMark,
  });
  const siteRecords = useSiteRecords({
    tabId: hasShownView ? shownLiveId : undefined,
    isReadable: currentPlatform() === 'darwin',
    onClearing: () => {
      setError(null);
      setNotice(null);
    },
    onCleared: ({ tabId, cleared }) => {
      refresh();
      if (shownLiveIdRef.current === tabId) {
        setNotice(recordsClearedText({ cleared, workspace: workspaceName }));
      }
    },
    onFailed: ({ tabId, error: failure }) => {
      if (shownLiveIdRef.current === tabId) {
        setError(browserFailureText({ error: failure }));
      }
    },
  });
  const passkeys = usePasskeys({
    onFailed: ({ error: failure }) => setError(browserFailureText({ error: failure })),
  });
  const allTabs = useMemo(() => [...tabs, ...pins], [tabs, pins]);
  const pageSend = useSendPageToAgent({
    sessionId,
    shown: shown?.tab ?? null,
    tabs: allTabs,
    resolve: ({ tab }) => {
      const liveId = liveOf({ tab });
      if (liveId === undefined || isLiveAsleep({ liveId })) {
        return null;
      }
      return { liveId, url: factOf({ liveId })?.url ?? tab.url };
    },
  });

  const lends = useBrowserLendFacts({
    liveSessionId,
    hostSessionId: sessionId,
    visitedTabId: visitedTab?.id ?? null,
    isVisiting: visitedTab !== null,
    shown: shown?.tab ?? null,
    liveIdOf: liveOf,
    urlOf: ({ tab }) => factOf({ liveId: liveOf({ tab }) })?.url ?? tab.url,
    isAsleep: ({ tab }) => isLiveAsleep({ liveId: liveOf({ tab }) }),
    setError: ({ text }) => setError(text),
  });

  const [isFigmaBusy, setIsFigmaBusy] = useState(false);
  const isFigmaTab = isFigmaAddress({ url }) && visitedTab === null;
  const figmaFrame = parseFigmaFrameUrl({ text: url });

  useSaveLiveAddresses({
    sessionId: liveSessionId,
    tabs: visitedTab === null ? tabs : ownerTabs,
    live: shownLive,
    facts,
  });
  useOpenedPopups({ sessionId: liveSessionId });
  useFavicon({ liveId: shownLiveId, url });
  useTabLoad({
    sessionId: liveSessionId,
    onFinished: () => {
      refresh();
      setLoadMark((count) => count + 1);
    },
  });

  useEffect(() => {
    return () => {
      browserPaneRequests.opens.cancel({ key: browserPaneRequests.openKey({ sessionId }) });
    };
  }, [sessionId]);

  useEffect(() => {
    setIsDrafting(false);
  }, [activeId, pinId, draftEnds, visitedTab?.id]);

  const shownTabId = shown?.tab.id;
  useEffect(() => {
    setNotice(null);
  }, [shownTabId]);

  const isVisitLost =
    visited !== null && visited.end === null && hasOwnerRows && visitedTab === null;
  useEffect(() => {
    if (!isVisitLost) {
      return;
    }
    useAppStore.getState().endBrowserVisit({ sessionId });
  }, [isVisitLost, sessionId]);

  const visitEnd = visited?.end ?? null;
  useEffect(() => {
    if (visitEnd === null) {
      return;
    }
    setNotice(visitEndTextOf({ end: visitEnd, ownerTitle }));
    useAppStore.getState().endBrowserVisit({ sessionId });
  }, [visitEnd, ownerTitle, sessionId]);

  useBrowserWorkspaceTabs({ isReload: true });

  const run = async ({ step }: StepParams): Promise<boolean> => {
    setError(null);
    setNotice(null);
    try {
      await step();
      refresh();
      return true;
    } catch (failure) {
      setError(browserFailureText({ error: failure }));
      return false;
    }
  };

  const onShown = ({ command }: CommandParams): void => {
    if (shownLiveId === undefined) {
      return;
    }
    void run({ step: () => command({ tabId: shownLiveId }) });
  };

  const reloadWith = ({ command }: CommandParams): void => {
    if (shown !== null && shownLiveId === undefined) {
      setError(null);
      setWakeAttempt((count) => count + 1);
      return;
    }
    onShown({ command });
  };

  const openNew = async ({ target }: TargetParams): Promise<void> => {
    const outcome = await openPage({ sessionId, target, bounds: FALLBACK_BOUNDS });
    mustBeDone({ isDone: outcome !== 'failed' });
    setIsDrafting(false);
  };

  const navigate = ({ target }: TargetParams): Promise<unknown> => {
    if (shown === null || (shown.isPin && shownLiveId === undefined)) {
      return openNew({ target });
    }
    if (shownLiveId !== undefined) {
      return target.kind === 'local'
        ? browserHost.navigateLocal({ tabId: shownLiveId, path: target.path })
        : browserHost.navigate({ tabId: shownLiveId, url: target.url });
    }
    if (target.kind === 'local') {
      return openNew({ target });
    }
    return useAppStore
      .getState()
      .updateBrowserTab({
        sessionId: liveSessionId,
        tabId: shown.tab.id,
        url: target.url,
        title: shown.tab.title,
      })
      .then((isDone) => mustBeDone({ isDone }));
  };

  return {
    sessionId,
    liveSessionId,
    visit:
      ownerSessionId === null || visitedTab === null
        ? null
        : {
            ownerSessionId,
            ownerTitle,
            goTo: () => {
              const state = useAppStore.getState();
              state.endBrowserVisit({ sessionId });
              showBrowserTab({
                sessionId: ownerSessionId,
                tabId: visitedTab.id,
                canVisit: false,
              });
            },
          },
    tabs,
    pins,
    projectName,
    workspaceName,
    shown,
    address,
    canOpenOutside,
    titleOf: titleOfTab,
    isAsleep: ({ tab }) => isLiveAsleep({ liveId: liveOf({ tab }) }),
    isClosed: ({ tab }) => states.get(liveOf({ tab }) ?? '') === 'closed',
    isLiveAsleep,
    error,
    notice,
    dismissNotice: () => setNotice(null),
    isDrafting,
    isLoading,
    canGoBack: history.canGoBack,
    canGoForward: history.canGoForward,
    wakeAttempt,
    submit: async ({ text }) => {
      const parsed = addressOf({ text });
      if (parsed.kind === 'refused') {
        setError(parsed.reason);
        return false;
      }
      const target: BrowserTarget =
        parsed.kind === 'local'
          ? { kind: 'local', path: parsed.path }
          : { kind: 'web', url: parsed.url };
      const isDone = await run({ step: () => navigate({ target }) });
      if (isDone) {
        setWakeAttempt((count) => count + 1);
      }
      return isDone;
    },
    back: () => onShown({ command: browserHost.back }),
    forward: () => onShown({ command: browserHost.forward }),
    reload: () => reloadWith({ command: browserHost.reload }),
    reloadFromOrigin: () => reloadWith({ command: browserHost.reloadFromOrigin }),
    siteHost,
    siteTrail,
    hasShownView,
    clearData: ({ scope }) => {
      if (shownLiveId === undefined || !hasShownView) {
        return;
      }
      if (scope === 'site' && siteHost === null) {
        return;
      }
      const tabId = shownLiveId;
      setError(null);
      setNotice(null);
      const isSite = scope === 'site';
      void browserHost
        .clearData({
          tabId,
          scope,
          host: isSite ? (siteHost ?? '') : '',
          extraHosts: isSite ? siteTrail : [],
        })
        .then(
          (cleared) => {
            refresh();
            if (shownLiveIdRef.current === tabId) {
              setNotice(dataClearedText({ cleared, workspace: workspaceName }));
            }
          },
          (failure: unknown) => {
            if (shownLiveIdRef.current === tabId) {
              setError(browserFailureText({ error: failure }));
            }
          },
        );
    },
    siteRecords,
    stop: () => {
      if (shownLiveId === undefined) {
        return;
      }
      void run({
        step: async () => {
          await browserHost.stop({ tabId: shownLiveId });
          useAppStore.getState().forgetBrowserLoad({ tabId: shownLiveId });
        },
      });
    },
    select: ({ tab }) => {
      setIsDrafting(false);
      setError(null);
      const state = useAppStore.getState();
      if (tabs.some((candidate) => candidate.id === tab.id)) {
        state.activateBrowserTab({ sessionId, tabId: tab.id });
        return;
      }
      state.showBrowserPin({ sessionId, tabId: tab.id });
    },
    close: ({ tab }) => {
      const liveId = liveOf({ tab });
      const closingSessionId = tab.id === visitedTab?.id ? liveSessionId : sessionId;
      void run({
        step: async () => {
          if (liveId !== undefined) {
            await browserHost.close({ tabId: liveId }).catch((failure: unknown) => {
              if (!isTabGone({ error: failure })) {
                throw failure;
              }
            });
          }
          const isDone = await useAppStore
            .getState()
            .closeBrowserTab({ sessionId: closingSessionId, tabId: tab.id });
          mustBeDone({ isDone });
        },
      });
    },
    reopen: () => {
      const closed = useAppStore.getState().browserClosedTabs[sessionId]?.[0];
      if (closed === undefined) {
        return;
      }
      const target = targetOfUrl({ url: closed.url });
      void run({ step: () => openNew({ target }) }).then((isDone) => {
        if (!isDone) {
          return;
        }
        useAppStore.getState().forgetClosedBrowserTab({ sessionId });
        setWakeAttempt((count) => count + 1);
      });
    },
    togglePin: () => {
      if (shown === null || projectId === null || visitedTab !== null) {
        return;
      }
      const target = { sessionId, projectId, tabId: shown.tab.id };
      void run({
        step: async () => {
          const state = useAppStore.getState();
          const isDone = shown.isPin
            ? await state.unpinBrowserTab(target)
            : await state.pinBrowserTab(target);
          mustBeDone({ isDone });
        },
      });
    },
    startDraft: () => {
      setError(null);
      setIsDrafting(true);
    },
    openOutside: () => {
      if (!canOpenOutside) {
        return;
      }
      openLinkOrThrow({ url, sessionId: null, place: 'outside' }).catch((failure: unknown) =>
        setError(browserFailureText({ error: failure })),
      );
    },
    copyAddress: () => {
      if (address === '') {
        return;
      }
      void copyToClipboard({ text: address }).catch((failure: unknown) =>
        setError(browserFailureText({ error: failure })),
      );
    },
    duplicate: () => {
      if (url === '') {
        return;
      }
      const target = targetOfUrl({ url });
      void run({ step: () => openNew({ target }) }).then((isDone) => {
        if (isDone) {
          setWakeAttempt((count) => count + 1);
        }
      });
    },
    isPasskeyBlocked,
    passkeyAsk,
    dismissPasskey: () => onShown({ command: browserHost.dismissPasskey }),
    askPasskeyAgain: () => onShown({ command: browserHost.askPasskeyAgain }),
    choosePasskey: ({ credentialId }) =>
      onShown({ command: ({ tabId }) => browserHost.choosePasskey({ tabId, credentialId }) }),
    passkeys,
    find: async ({ text, isBackwards }) => {
      if (shownLiveId === undefined) {
        throw new Error('tab-gone');
      }
      return browserHost.find({ tabId: shownLiveId, needle: text, isBackwards });
    },
    clearFind: async () => {
      if (shownLiveId === undefined) {
        return;
      }
      await browserHost.find({ tabId: shownLiveId, needle: '', isBackwards: false });
    },
    inspect: () => {
      if (shownLiveId === undefined) {
        return;
      }
      void run({ step: () => browserHost.inspectable({ tabId: shownLiveId }) }).then((isDone) => {
        if (isDone) {
          setNotice(INSPECT_NOTICE);
        }
      });
    },
    devicePreset: device.preset,
    setDevicePreset: device.change,
    pageSend: visitedTab === null ? pageSend : visitPageSendOf({ pageSend }),
    figmaLink: {
      isShown: isFigmaTab,
      canLink: figmaFrame.kind === 'ok' && !isFigmaBusy,
      isBusy: isFigmaBusy,
      link: () => {
        setIsFigmaBusy(true);
        void linkFigmaFrame({ sessionId, text: url }).then((result) => {
          setIsFigmaBusy(false);
          setNotice(result.isSaved ? FIGMA_LINKED_NOTICE : null);
          if (!result.isSaved) {
            setError(FIGMA_LINK_FAILED);
          }
        });
      },
    },
    lends,
    showError: ({ error: failure }) => setError(browserFailureText({ error: failure })),
    shownLiveId:
      shownLiveId === undefined || isLiveAsleep({ liveId: shownLiveId }) ? null : shownLiveId,
  };
};
