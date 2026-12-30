import { useCallback, useEffect, useState } from 'react';
import {
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
  type DropdownController,
} from '@goodboy/ui';
import type { SessionExternalTaskProvider, SessionId } from '@goodboy/types';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { useAppStore } from '../../../../store';
import { linkIssueEventName } from '../../../actions/kinds/session';
import { linkDetailOf, type LinkDetail } from '../../components/SessionOverviewPane/linkDetailOf';

type Params = {
  readonly sessionId: SessionId;
  readonly canLink?: boolean;
  readonly onOpenRequest?: () => void;
};

type LinkWorkPopover = {
  readonly dropdown: DropdownController;
  readonly query: string;
  readonly source: SessionExternalTaskProvider | null;
  readonly openFresh: () => void;
  readonly closeToTrigger: () => void;
};

const FRESH: LinkDetail = { query: '', source: null };

const OPEN_TRIGGER = '[aria-expanded="true"]';

export const useLinkWorkPopover = ({
  sessionId,
  canLink = true,
  onOpenRequest,
}: Params): LinkWorkPopover => {
  const isUnderPage = useAppStore((state) => state.appStudio != null);
  const [detail, setDetail] = useState<LinkDetail>(FRESH);
  const dropdown = useDropdown({
    expectedHeight: 440,
    expectedWidth: POPOVER_WIDTH_PX.studio,
    width: POPOVER_WIDTH_CLASS.studio,
    ...(canLink ? { openEvent: linkIssueEventName({ sessionId }) } : {}),
  });
  const { open: isOpen, toggle, close, containerRef } = dropdown;

  useEffect(() => {
    if (!canLink) {
      return;
    }
    const listening = new AbortController();
    window.addEventListener(
      linkIssueEventName({ sessionId }),
      (event) => {
        setDetail(linkDetailOf({ detail: event instanceof CustomEvent ? event.detail : null }));
        onOpenRequest?.();
      },
      { signal: listening.signal },
    );
    return () => listening.abort();
  }, [canLink, onOpenRequest, sessionId]);

  const openFresh = useCallback(() => {
    setDetail(FRESH);
    toggle();
  }, [toggle]);

  const closeToTrigger = useCallback(() => {
    const trigger = containerRef.current?.querySelector<HTMLElement>(OPEN_TRIGGER);
    close();
    trigger?.focus();
  }, [close, containerRef]);

  useShortcut(
    'session.linkWork',
    (event) => {
      if (event.repeat) {
        return;
      }
      onOpenRequest?.();
      openFresh();
    },
    !isUnderPage && canLink && !isOpen,
  );

  return { dropdown, query: detail.query, source: detail.source, openFresh, closeToTrigger };
};
