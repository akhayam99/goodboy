import type { MailDraftRequest, MailMessage, ProjectId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useRef, useState } from 'react';
import { requestOpenLink } from '../../../../shared/lib/requestOpenLink';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import type { MailProjectRef } from '../../inbox/mailProjectsOf';
import { mailCommands } from '../../mailCommands';
import { lastHostEventOf } from '../../view/lastHostEventOf';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailItemUrlOf } from '../../view/mailItemUrlOf';
import { mailReminderAtOf } from '../../view/mailReminderAtOf';
import { addMailToList } from '../../work/addMailToList';
import { mailFreeTimeOf } from '../../work/mailFreeTimeOf';
import { mailQuestionOf } from '../../work/mailQuestionOf';
import { mailReaderOf } from '../../work/mailReaderOf';
import { mailReplyDraftOf } from '../../work/mailReplyDraftOf';
import type { MailReader } from '../../work/mailWorkTypes';
import { openMailReview } from '../../work/openMailReview';
import { startMailCheck } from '../../work/startMailCheck';
import { startMailSession } from '../../work/startMailSession';
import type { MailActions } from '../useMailActions';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly message: MailMessage;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly actions: MailActions;
};

export type MailDraft = {
  readonly text: string;
  readonly readBy: MailReader;
  readonly isPut: boolean;
};

export type MailDockBusy = 'draft' | 'check' | 'session' | 'job' | 'put';

export type MailDockState = {
  readonly reader: MailReader | null;
  readonly busy: MailDockBusy | null;
  readonly error: string | null;
  readonly draft: MailDraft | null;
  readonly question: string;
  readonly freeLabel: string | null;
  readonly isChecking: boolean;
  readonly setQuestion: (question: string) => void;
  readonly setDraftText: (params: DraftTextParams) => void;
  readonly discard: () => void;
  readonly writeDraft: () => Promise<void>;
  readonly putDraft: () => Promise<void>;
  readonly check: () => Promise<void>;
  readonly startSession: () => Promise<void>;
  readonly runJob: () => Promise<void>;
};

type DraftTextParams = { readonly text: string };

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
}: Params): MailDockState => {
  const events = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const account = useAppStore(
    (state) => state.mailAccounts?.find((item) => item.id === message.accountId) ?? null,
  );
  const [busy, setBusy] = useState<MailDockBusy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<MailDraft | null>(null);
  const [question, setQuestion] = useState('');
  const [projectId, setProjectId] = useState<ProjectId | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isMounted = useRef(true);
  const { work } = entry.row;
  const reader = mailReaderOf({ workspaceId });
  const free = work === 'time' ? mailFreeTimeOf({ message, events, now: Date.now() }) : null;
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

  useEffect(() => {
    if (work !== 'check') {
      return;
    }
    let isCurrent = true;
    void mailQuestionOf({ workspaceId, message }).then((answer) => {
      if (isCurrent && answer.isOk) {
        setQuestion((typed) => (typed === '' ? answer.question : typed));
        setProjectId(answer.projectId);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [work, workspaceId, message]);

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

  const writeDraft = (): Promise<void> =>
    run({
      busy: 'draft',
      task: async () => {
        const answer = await mailReplyDraftOf({
          workspaceId,
          message,
          finding: null,
          freeTime: free?.label ?? null,
        });
        if (!answer.isOk) {
          return answer.message;
        }
        if (isMounted.current) {
          setDraft({ text: answer.text, readBy: answer.readBy, isPut: false });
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
        const request: MailDraftRequest = {
          account,
          to: message.replyTo ?? message.from.address,
          subject: /^re:/i.test(message.subject) ? message.subject : `Re: ${message.subject}`,
          text: draft.text,
          inReplyTo: message.id,
          refs: [...message.refs, message.id],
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
        if (!answer.isOk) {
          return answer.message;
        }
        if (isMounted.current) {
          setIsChecking(true);
        }
        return null;
      },
    });

  const startSession = (): Promise<void> =>
    run({
      busy: 'session',
      task: async () => {
        const goal = work === 'cause' ? `Find the cause: ${entry.subject}` : entry.subject;
        const answer = await startMailSession({
          workspaceId,
          projectId: fallbackProjectId,
          goal,
          message,
          isQuoted: false,
        });
        return answer.isOk ? null : answer.message;
      },
    });

  const addToList = async (): Promise<string | null> => {
    const answer = await addMailToList({
      workspaceId,
      row: entry.row,
      dueAt: mailReminderAtOf({ due: entry.due, from: message.at }),
    });
    if (!answer.isOk) {
      return answer.message;
    }
    useAppStore.getState().undoable({ message: 'Added to Your list.', undo: answer.undo });
    await actions.done({ entry });
    return null;
  };

  const runJob = (): Promise<void> => {
    if (work === 'reply' || work === 'time') {
      return writeDraft();
    }
    if (work === 'fix' || work === 'cause') {
      return startSession();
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
          const session = sessionById(state.sessions, entry.row.sessionId);
          if (session !== undefined) {
            state.navigate({ to: sessionPlace({ sessionId: session.id }) });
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

  return {
    reader,
    busy,
    error,
    draft,
    question,
    freeLabel: free?.label ?? null,
    isChecking,
    setQuestion,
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
