import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { isTextEntryTarget } from '../../../../shared/keyboard/isTypingTarget';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { hasFieldFocus } from '../../../../shared/utils/hasFieldFocus';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { TaskShareParams } from '../../../tracker-create/trackerCreateTypes';
import type { TeamSheet } from '../../components/TeamReader/TeamAside/teamSheetTypes';
import { useColumnFocus } from '../useColumnFocus';
import { useLastControl } from '../useLastControl';
import type { TeamAsideDoor } from '../useTeamAside';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly aside: TeamAsideDoor;
  readonly isNarrow: boolean | null;
  readonly canAsk: boolean;
  readonly replyAsks: number;
  readonly askAsks: number;
  readonly threadRef: RefObject<HTMLElement | null>;
  readonly articleRef: RefObject<HTMLElement | null>;
};

type DraftParams = { readonly turnId: string };

type SheetParams = {
  readonly sheet: TeamSheet | null;
  readonly turnId?: string | null;
};

export type TeamColumn = {
  readonly sheet: TeamSheet | null;
  readonly sheetTurnId: string | null;
  readonly isFormOpen: boolean;
  readonly mendAsks: number;
  readonly replyFocus: number;
  readonly askRef: RefObject<HTMLButtonElement | null>;
  readonly columnRef: RefObject<HTMLElement | null>;
  readonly open: () => void;
  readonly close: () => void;
  readonly park: () => void;
  readonly putSheet: (params: SheetParams) => void;
  readonly noteMade: () => void;
  readonly draftFrom: (params: DraftParams) => void;
  readonly followDraft: () => void;
  readonly share: (params: TaskShareParams) => void;
};

export const useTeamColumn = ({
  workspaceId,
  thread: { channelId, threadTs },
  aside,
  isNarrow,
  canAsk,
  replyAsks,
  askAsks,
  threadRef,
  articleRef,
}: Params): TeamColumn => {
  const place = { workspaceId, channelId, threadTs };
  const [sheet, setSheet] = useState<TeamSheet | null>(null);
  const [sheetTurnId, setSheetTurnId] = useState<string | null>(null);
  const [isMade, setIsMade] = useState(false);
  const [askFocus, setAskFocus] = useState(0);
  const [mendAsks, setMendAsks] = useState(0);
  const [replyFocus, setReplyFocus] = useState(0);
  const askRef = useRef<HTMLButtonElement>(null);
  const columnRef = useRef<HTMLElement>(null);
  const isLeaving = useRef(false);
  const isReplyNext = useRef(false);
  const takenAsks = useRef(0);
  const lastControlRef = useLastControl({ columnRef });
  useColumnFocus({ columnRef, lastControlRef, isShown: aside.isOpen, sheet, asks: askFocus });

  const isCovering = isNarrow === true && aside.isOpen;
  const open = (): void => {
    aside.open();
    setAskFocus((count) => count + 1);
  };
  const close = (): void => {
    isLeaving.current = true;
    aside.close();
  };
  const goToReply = (): void => {
    if (isCovering) {
      aside.close();
    }
    setReplyFocus((count) => count + 1);
  };
  const hasQuestion = (): boolean =>
    (useAppStore.getState().teamAsides[teamThreadKeyOf(place)]?.question ?? '').trim() !== '';
  const putSheet = ({ sheet: next, turnId = null }: SheetParams): void => {
    setIsMade(false);
    setSheetTurnId(turnId);
    setSheet(next);
  };
  const uncoverReply = (): void => {
    const last = lastControlRef.current?.control ?? null;
    const isInReply = threadRef.current?.contains(last) === true && isTextEntryTarget(last);
    if (isCovering && (isReplyNext.current || isInReply)) {
      goToReply();
    }
    isReplyNext.current = false;
  };
  const now = useRef({ open, goToReply, uncoverReply, isNarrow });
  now.current = { open, goToReply, uncoverReply, isNarrow };

  useEffect(() => {
    if (replyAsks > 0) {
      isReplyNext.current = now.current.isNarrow === null;
      now.current.goToReply();
      setMendAsks(replyAsks);
    }
  }, [replyAsks]);
  useEffect(() => {
    if (isNarrow !== null) {
      now.current.uncoverReply();
    }
  }, [isNarrow]);
  useEffect(() => {
    if (!canAsk) {
      return;
    }
    const isAsked = askAsks > takenAsks.current;
    takenAsks.current = askAsks;
    if (isAsked && !hasFieldFocus({ besides: null })) {
      now.current.open();
    }
  }, [askAsks, canAsk]);
  useEffect(() => {
    if (!aside.isOpen && isLeaving.current) {
      askRef.current?.focus();
      if (focusedElement() === null) {
        articleRef.current?.focus();
      }
    }
    isLeaving.current = false;
  }, [aside.isOpen, articleRef]);

  return {
    sheet,
    sheetTurnId,
    isFormOpen: aside.isOpen && sheet !== null && !isMade,
    mendAsks,
    replyFocus,
    askRef,
    columnRef,
    open,
    close,
    park: aside.close,
    putSheet,
    noteMade: () => setIsMade(true),
    draftFrom: ({ turnId }) => {
      useAppStore.getState().askTeamDraft({ ...place, goal: null, turnId });
      goToReply();
    },
    followDraft: () => {
      const isBusyThere = isCovering
        ? sheet !== null || hasQuestion()
        : hasFieldFocus({ besides: null });
      if (!isBusyThere) {
        goToReply();
      }
    },
    share: ({ text }) => {
      const { teamReplies, writeTeamReply } = useAppStore.getState();
      const typed = teamReplies[teamThreadKeyOf(place)]?.text.trimEnd() ?? '';
      writeTeamReply({ ...place, text: typed === '' ? text : `${typed}\n${text}` });
      putSheet({ sheet: null });
      goToReply();
    },
  };
};
