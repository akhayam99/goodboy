import type { MailDraftRequest, MailMessage, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useState } from 'react';
import { requestOpenLink } from '../../../../shared/lib/requestOpenLink';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import type { MailProjectRef } from '../../inbox/mailProjectsOf';
import { mailCommands } from '../../mailCommands';
import { lastHostEventOf } from '../../view/lastHostEventOf';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailItemUrlOf } from '../../view/mailItemUrlOf';
import { mailReminderAtOf } from '../../view/mailReminderAtOf';
import { mailSessionGoalOf } from '../../view/mailSessionGoalOf';
import { mailsWithOpened } from '../../view/mailsWithOpened';
import { addMailToList } from '../../work/addMailToList';
import { askAboutMail } from '../../work/askAboutMail';
import { checkMailInCode } from '../../work/checkMailInCode';
import type { MailDeskBusy, MailDeskChange, MailDraft } from '../../work/mailDeskTypes';
import { mailDraftRefsOf } from '../../work/mailDraftRefsOf';
import { mailChatKeyOf } from '../../work/mailChatKeyOf';
import type { MailChatTurn } from '../../work/mailChatTypes';
import { mailReaderOf } from '../../work/mailReaderOf';
import { mailReplyDraftOf } from '../../work/mailReplyDraftOf';
import { mailWishOf } from '../../work/mailWishOf';
import { NO_MAIL_DESK } from '../../work/NO_MAIL_DESK';
import { openMailReview } from '../../work/openMailReview';
import { startMailSession } from '../../work/startMailSession';
import { stopMailCodeCheck } from '../../work/stopMailCodeCheck';
import { stopMailQuestion } from '../../work/stopMailQuestion';
import type { MailActions } from '../useMailActions';
import { useMailFreeTime } from '../useMailFreeTime';
import type { AskParams, DraftTextParams, MailDockState, TurnParams } from './mailDockTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly message: MailMessage;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly actions: MailActions;
  readonly takeAct: () => boolean;
};

type ChangeDeskParams = { readonly change: MailDeskChange };

type ChangeOwnDeskParams = { readonly changeOwn: (params: ChangeDeskParams) => void };

type RunParams = {
  readonly busy: MailDeskBusy;
  readonly task: (params: ChangeOwnDeskParams) => Promise<string | null>;
};

type DraftParams = { readonly goal?: string | null };

type OwnWordsParams = { readonly draft: MailDraft | null };

const NO_TURNS: ReadonlyArray<MailChatTurn> = [];
const EDITS_KEPT = 'Your edits are kept. Discard this draft to write a new one.';

const hasOwnWords = ({ draft }: OwnWordsParams): boolean =>
  draft !== null && draft.isEdited && !draft.isPut;

export const useMailDock = ({
  workspaceId,
  entry,
  message,
  projects: refs,
  actions,
  takeAct,
}: Params): MailDockState => {
  const chat = { workspaceId, rowHash: entry.hash };
  const chatKey = mailChatKeyOf(chat);
  const turns = useAppStore((state) => state.mailChats[chatKey] ?? NO_TURNS);
  const desk = useAppStore((state) => state.mailDesks[chatKey] ?? NO_MAIL_DESK);
  const { busy, error, draft, question, session } = desk;
  const [isChatOpen, setIsChatOpen] = useState(() => turns.at(-1)?.status === 'running');
  const { work } = entry.row;
  const reader = mailReaderOf({ workspaceId });
  const freeLabel = useMailFreeTime({ message, isAsked: work === 'time' });
  const mails = mailsWithOpened({ mails: entry.row.mails, opened: message });
  const item = lastHostEventOf({ mails: entry.row.mails })?.item ?? null;
  const itemProject = item === null ? undefined : refs.find(({ repo }) => item.startsWith(repo));
  const ownProject = refs.length === 1 ? refs[0] : undefined;
  const fallbackProjectId = (itemProject ?? ownProject)?.project.id ?? null;

  const accountIdsOf = () => [...new Set(mails.map(({ accountId }) => accountId))];
  const changeDesk = ({ change }: ChangeDeskParams): void =>
    useAppStore.getState().changeMailDesk({ ...chat, change });

  useEffect(() => {
    useAppStore.getState().changeMailDesk({
      workspaceId,
      rowHash: entry.hash,
      change: ({ desk: kept }) => (kept.draft?.isPut === true ? { draft: null } : null),
    });
  }, [workspaceId, entry.hash]);

  const isAsked = useAppStore((state) => state.mailAsks[workspaceId]?.rowHash === entry.hash);
  const isAnswering = turns.some(({ status }) => status === 'running');

  const run = async ({ busy: next, task }: RunParams): Promise<void> => {
    const running = useAppStore.getState().mailDesks[chatKey]?.busy ?? null;
    if (running !== null) {
      return;
    }
    const runId = crypto.randomUUID();
    const changeOwn = ({ change }: ChangeDeskParams): void =>
      changeDesk({
        change: ({ desk: now }) => (now.runId === runId ? change({ desk: now }) : null),
      });
    changeDesk({ change: () => ({ accountIds: accountIdsOf(), busy: next, runId, error: null }) });
    let failure: string | null = null;
    try {
      failure = await task({ changeOwn });
    } catch (cause) {
      failure = formatError(cause);
    }
    changeOwn({ change: () => ({ busy: null, runId: null, error: failure }) });
  };

  const writeDraft = ({ goal = null }: DraftParams = {}): Promise<void> =>
    run({
      busy: 'draft',
      task: async ({ changeOwn }) => {
        const kept = useAppStore.getState().mailDesks[chatKey]?.draft ?? null;
        if (hasOwnWords({ draft: kept })) {
          return EDITS_KEPT;
        }
        const said = [
          ...(useAppStore.getState().mailChats[chatKey] ?? NO_TURNS),
          ...(goal === null ? [] : [mailWishOf({ goal })]),
        ].filter(({ status }) => status === 'done');
        const answer = await mailReplyDraftOf({
          workspaceId,
          mails,
          turns: said,
          freeTime: freeLabel,
        });
        if (!answer.isOk) {
          return answer.message;
        }
        const written: MailDraft = {
          text: answer.text,
          readBy: answer.readBy,
          sources: [
            'this mail',
            ...(said.length === 0 ? [] : ['what you asked']),
            ...(said.some(({ check }) => check?.found != null) ? ['your code'] : []),
            ...(freeLabel === null ? [] : ['your calendar']),
          ].join(' and '),
          to: message.replyTo ?? message.from.address,
          message,
          isPut: false,
          isEdited: false,
        };
        setIsChatOpen(false);
        changeOwn({
          change: ({ desk: now }) =>
            hasOwnWords({ draft: now.draft }) ? null : { draft: written },
        });
        return null;
      },
    });

  const putDraft = (): Promise<void> =>
    run({
      busy: 'put',
      task: async ({ changeOwn }) => {
        const answered = draft?.message ?? null;
        const account = useAppStore
          .getState()
          .mailAccounts?.find(({ id }) => id === answered?.accountId);
        if (draft === null || answered === null || account === undefined) {
          return "This mailbox isn't connected.";
        }
        const request: MailDraftRequest = {
          account,
          to: draft.to,
          subject: /^re:/i.test(answered.subject) ? answered.subject : `Re: ${answered.subject}`,
          text: draft.text,
          inReplyTo: answered.id,
          inReplyToUid: answered.box === 'inbox' ? answered.uid : null,
          refs: mailDraftRefsOf({ refs: [...answered.refs, answered.id] }),
        };
        await mailCommands.putDraft({ request });
        changeOwn({
          change: ({ desk: { draft: now } }) =>
            now === null ? null : { draft: { ...now, isPut: now.text === draft.text } },
        });
        return null;
      },
    });

  const ask = async ({ asked }: AskParams): Promise<void> => {
    if (asked.trim() === '' || isAnswering) {
      return;
    }
    changeDesk({
      change: ({ desk: now }) => ({
        question: now.question === asked ? '' : now.question,
        error: null,
      }),
    });
    setIsChatOpen(true);
    const turn = await askAboutMail({ ...chat, mails, question: asked });
    if (turn?.isReplyAsked === true && message.box === 'inbox') {
      await writeDraft();
    }
  };

  const stopAnswer = async (): Promise<void> => {
    const stopped = await stopMailQuestion(chat);
    if (stopped !== null) {
      changeDesk({
        change: ({ desk: now }) =>
          now.question === '' ? { accountIds: accountIdsOf(), question: stopped } : null,
      });
    }
  };

  const startSession = (): Promise<void> =>
    run({
      busy: 'session',
      task: async ({ changeOwn }) => {
        if (session === null) {
          return null;
        }
        const answer = await startMailSession({
          workspaceId,
          projectId: fallbackProjectId,
          goal: session.goal.trim(),
          mails,
          isQuoted: session.isQuoted,
        });
        if (!answer.isOk) {
          return answer.message;
        }
        changeOwn({
          change: ({ desk: now }) => (now.session === session ? { session: null } : null),
        });
        return null;
      },
    });

  const openSessionForm = (): void => {
    changeDesk({
      change: () => ({
        accountIds: accountIdsOf(),
        error: null,
        session: { goal: mailSessionGoalOf({ work, item }), isQuoted: true },
      }),
    });
  };

  const stopCheck = ({ turnId }: TurnParams): void => {
    void stopMailCodeCheck({ ...chat, turnId });
  };

  const addToList = async (): Promise<string | null> => {
    const answer = await addMailToList({
      workspaceId,
      row: entry.row,
      remindAt: mailReminderAtOf({ due: entry.due, from: message.at }),
    });
    if (!answer.isOk) {
      return answer.message;
    }
    useAppStore.getState().undoable({ message: 'Added to Notes.', undo: answer.undo });
    await actions.done({ entry });
    return null;
  };

  const runJob = async (): Promise<void> => {
    if (work === 'reply' || work === 'time') {
      return writeDraft();
    }
    if (work === 'fix' || work === 'cause') {
      openSessionForm();
      return;
    }
    return run({
      busy: 'job',
      task: async () => {
        if (work === 'list') {
          return addToList();
        }
        if (work === 'review') {
          const answer = await openMailReview({ workspaceId, row: entry.row });
          return answer.isOk ? null : answer.message;
        }
        if (work === 'calendar') {
          openDestination({ id: 'calendar' });
          return null;
        }
        if (work === 'openSession' && entry.row.sessionId !== null) {
          const state = useAppStore.getState();
          const linked = sessionById(state.sessions, entry.row.sessionId);
          if (linked !== undefined) {
            state.navigate({ to: sessionPlace({ sessionId: linked.id }) });
          }
          return null;
        }
        const url = item === null ? null : mailItemUrlOf({ item });
        if (url !== null) {
          requestOpenLink({ url });
        }
        return null;
      },
    });
  };

  useEffect(() => {
    if (!isAsked || busy !== null) {
      return;
    }
    const ask = useAppStore.getState().takeMailAsk(chat);
    if (ask === null || message.box !== 'inbox' || entry.imitation !== null || entry.isLocked) {
      return;
    }
    void writeDraft({ goal: ask.goal });
  });

  useEffect(() => {
    if (!takeAct() || draft !== null || work === 'time' || (work === 'reply' && reader === null)) {
      return;
    }
    void runJob();
  });

  return {
    reader,
    busy,
    error,
    draft,
    session,
    turns,
    isAnswering,
    isChatOpen,
    question,
    freeLabel,
    setQuestion: ({ asked }) =>
      changeDesk({ change: () => ({ accountIds: accountIdsOf(), question: asked }) }),
    setSession: ({ form }) => changeDesk({ change: () => ({ session: form }) }),
    openSessionForm,
    ask,
    stopAnswer,
    toggleChat: () => setIsChatOpen((isOpen) => !isOpen),
    clearChat: () => {
      void stopMailQuestion(chat);
      turns.forEach(({ id }) => stopCheck({ turnId: id }));
      useAppStore.getState().clearMailChat(chat);
    },
    checkCode: ({ turnId }: TurnParams) => void checkMailInCode({ ...chat, turnId }),
    stopCheck,
    setDraftText: ({ text }: DraftTextParams) =>
      changeDesk({
        change: ({ desk: { draft: now } }) =>
          now === null ? null : { draft: { ...now, text, isPut: false, isEdited: true } },
      }),
    discard: () => changeDesk({ change: () => ({ error: null, draft: null }) }),
    writeDraft: () => writeDraft(),
    putDraft,
    startSession,
    runJob,
  };
};
