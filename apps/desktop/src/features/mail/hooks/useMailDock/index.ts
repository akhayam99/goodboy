import type { MailDraftRequest, MailMessage, ProjectId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useRef, useState } from 'react';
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
import { addMailToList } from '../../work/addMailToList';
import { mailDraftRefsOf } from '../../work/mailDraftRefsOf';
import { mailQuestionOf } from '../../work/mailQuestionOf';
import { mailReaderOf } from '../../work/mailReaderOf';
import { mailReplyDraftOf } from '../../work/mailReplyDraftOf';
import { openMailReview } from '../../work/openMailReview';
import { startMailCheck } from '../../work/startMailCheck';
import { startMailSession } from '../../work/startMailSession';
import type { MailActions } from '../useMailActions';
import { useMailFreeTime } from '../useMailFreeTime';
import type {
  DraftTextParams,
  MailDockBusy,
  MailDockState,
  MailDraft,
  MailSessionForm,
} from './mailDockTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly message: MailMessage;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly actions: MailActions;
  readonly takeAct: () => boolean;
};

type RunParams = {
  readonly busy: MailDockBusy;
  readonly task: () => Promise<string | null>;
};

export const useMailDock = ({
  workspaceId,
  entry,
  message,
  projects: refs,
  actions,
  takeAct,
}: Params): MailDockState => {
  const checked = useAppStore((state) => state.mailChecks[entry.hash] ?? null);
  const account = useAppStore(
    (state) => state.mailAccounts?.find((item) => item.id === message.accountId) ?? null,
  );
  const [busy, setBusy] = useState<MailDockBusy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<MailDraft | null>(null);
  const [question, setQuestion] = useState('');
  const [projectId, setProjectId] = useState<ProjectId | null>(null);
  const [session, setSession] = useState<MailSessionForm | null>(null);
  const isMounted = useRef(true);
  const { work } = entry.row;
  const reader = mailReaderOf({ workspaceId });
  const freeLabel = useMailFreeTime({ message, isAsked: work === 'time' });
  const finding = checked?.status === 'done' ? checked.finding : null;
  const item = lastHostEventOf({ mails: entry.row.mails })?.item ?? null;
  const itemProject = item === null ? undefined : refs.find(({ repo }) => item.startsWith(repo));
  const ownProject = refs.length === 1 ? refs[0] : undefined;
  const fallbackProjectId = (itemProject ?? ownProject)?.project.id ?? null;

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const run = async ({ busy: next, task }: RunParams): Promise<void> => {
    if (busy !== null) {
      return;
    }
    setBusy(next);
    setError(null);
    let failure: string | null = null;
    try {
      failure = await task();
    } catch (cause) {
      failure = formatError(cause);
    }
    if (isMounted.current) {
      setError(failure);
      setBusy(null);
    }
  };

  const suggestQuestion = (): Promise<void> =>
    run({
      busy: 'question',
      task: async () => {
        const answer = await mailQuestionOf({ workspaceId, message });
        if (!answer.isOk) {
          return answer.message;
        }
        if (isMounted.current) {
          setQuestion((typed) => (typed === '' ? answer.question : typed));
          setProjectId(answer.projectId);
        }
        return null;
      },
    });

  const writeDraft = (): Promise<void> =>
    run({
      busy: 'draft',
      task: async () => {
        const answer = await mailReplyDraftOf({
          workspaceId,
          message,
          finding,
          freeTime: freeLabel,
        });
        if (!answer.isOk) {
          return answer.message;
        }
        if (isMounted.current) {
          setDraft({
            text: answer.text,
            readBy: answer.readBy,
            sources: [
              'this mail',
              ...(finding === null ? [] : ['the check']),
              ...(freeLabel === null ? [] : ['your calendar']),
            ].join(' and '),
            to: message.replyTo ?? message.from.address,
            message,
            isPut: false,
          });
        }
        return null;
      },
    });

  const putDraft = (): Promise<void> =>
    run({
      busy: 'put',
      task: async () => {
        if (draft === null || account === null) {
          return "This mailbox isn't connected.";
        }
        const { message: answered } = draft;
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
        if (isMounted.current) {
          setDraft({ ...draft, isPut: true });
        }
        return null;
      },
    });

  const check = (): Promise<void> =>
    run({
      busy: 'check',
      task: async () => {
        const answer = await startMailCheck({
          workspaceId,
          rowHash: entry.hash,
          projectId: projectId ?? fallbackProjectId,
          question: question.trim(),
        });
        return answer.isOk ? null : answer.message;
      },
    });

  const startSession = (): Promise<void> =>
    run({
      busy: 'session',
      task: async () => {
        if (session === null) {
          return null;
        }
        const answer = await startMailSession({
          workspaceId,
          projectId: fallbackProjectId,
          goal: session.goal.trim(),
          message,
          isQuoted: session.isQuoted,
        });
        return answer.isOk ? null : answer.message;
      },
    });

  const openSessionForm = (): void => {
    setError(null);
    setSession({ goal: mailSessionGoalOf({ work, item }), isQuoted: false });
  };

  const openCheck = (): void => {
    const state = useAppStore.getState();
    const found = checked === null ? undefined : sessionById(state.sessions, checked.sessionId);
    if (found !== undefined) {
      state.navigate({ to: sessionPlace({ sessionId: found.id }) });
    }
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
    const isReading = work === 'check' || work === 'reply';
    if (!takeAct() || work === 'time' || (isReading && reader === null)) {
      return;
    }
    void (work === 'check' ? suggestQuestion() : runJob());
  });

  return {
    reader,
    busy,
    error,
    draft,
    session,
    question,
    freeLabel,
    checked,
    setQuestion,
    setSession,
    openSessionForm,
    suggestQuestion,
    openCheck,
    setDraftText: ({ text }: DraftTextParams) =>
      setDraft((current) => (current === null ? null : { ...current, text, isPut: false })),
    discard: () => setDraft(null),
    writeDraft,
    putDraft,
    check,
    startSession,
    runJob,
  };
};
