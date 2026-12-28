import type { MailAccount, MailAccountId, MailMessage, WorkspaceId } from '@goodboy/types';
import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import { SETTING_PROFILE_NAME } from '../../../settings/settings';
import { mailContextOf } from '../../inbox/mailContextOf';
import { mailOpenWorkOf } from '../../inbox/mailOpenWorkOf';
import { mailProjectsOf, type MailProjectRef } from '../../inbox/mailProjectsOf';
import { trustedHostMailsOf } from '../../inbox/trustedHostMailsOf';
import { imitatedMailsOf } from '../../view/imitatedMailsOf';
import { mailViewOf } from '../../view/mailViewOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';
import type { MailView } from '../../view/mailViewTypes';
import { sealedMailViewOf } from '../../view/sealedMailViewOf';

type Params = { readonly workspaceId: WorkspaceId };

type Computed = {
  readonly workspaceId: WorkspaceId;
  readonly view: MailView;
  readonly isListWhole: boolean;
};

export type MailInboxRead = {
  readonly accounts: ReadonlyArray<MailAccount> | null;
  readonly shownCount: number;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly view: MailView | null;
  readonly now: number;
  readonly isCut: boolean;
  readonly missed: number;
  readonly isWaking: boolean;
  readonly isBusy: boolean;
  readonly isReadWhole: boolean;
  readonly isPartial: boolean;
  readonly hasFailed: boolean;
  readonly sentMissing: ReadonlyArray<MailAccountId>;
  readonly reload: () => Promise<void>;
};

const CLOCK_MS = 60_000;
const NO_MESSAGES: ReadonlyArray<MailMessage> = [];
const NO_ACCOUNTS: ReadonlyArray<MailAccountId> = [];

export const useMailInbox = ({ workspaceId }: Params): MailInboxRead => {
  const now = useNow(CLOCK_MS);
  const accounts = useAppStore((state) => state.mailAccounts);
  const shownIds = useAppStore(
    useShallow((state) =>
      state.mailWorkspaceAccounts
        .filter((row) => row.workspaceId === workspaceId)
        .map((row) => row.accountId),
    ),
  );
  const inbox = useAppStore((state) => state.mailInboxes[workspaceId]);
  const marks = useAppStore((state) => state.mailMarks);
  const hides = useAppStore((state) => state.mailHides);
  const sealedKeys = useAppStore(
    useShallow((state) =>
      (state.mailInboxes[workspaceId]?.list?.items ?? NO_MESSAGES)
        .map((message) => mailUidKeyOf({ message }))
        .filter((key) => state.mailSealed[key] === true),
    ),
  );
  const profileName = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '');
  const workspaceProjects = useAppStore(
    useShallow((state) => state.projects.filter((project) => project.workspaceId === workspaceId)),
  );
  const links = useAppStore(
    useShallow((state) =>
      state.sessions
        .filter((session) => session.workspaceId === workspaceId && session.archivedAt == null)
        .flatMap((session) =>
          (state.sessionExternalTasks[session.id] ?? []).map(
            (task) => `${session.id}\n${task.identifier}\n${task.url}`,
          ),
        ),
    ),
  );
  const projects = useMemo(
    () => mailProjectsOf({ projects: workspaceProjects }),
    [workspaceProjects],
  );
  const items = inbox?.list?.items ?? NO_MESSAGES;
  const messages = useMemo(
    () => trustedHostMailsOf({ messages: items, projects: workspaceProjects }),
    [items, workspaceProjects],
  );
  const isListRead = inbox !== undefined && inbox.list !== null;

  const missed = inbox?.list?.isPartial === false ? inbox.list.missed : 0;
  const hasFailed =
    (inbox?.error ?? null) !== null || (inbox?.list?.failedAccounts.length ?? 0) > 0;
  const isListWhole =
    !hasFailed && inbox?.list?.isPartial === false && !inbox.list.isWaking && missed === 0;

  const [computed, setComputed] = useState<Computed | null>(null);
  const imitated = useMemo(() => imitatedMailsOf({ messages }), [messages]);
  const context = useMemo(
    () =>
      mailContextOf({
        accounts: accounts ?? [],
        profileName,
        messages,
        projects: projects.map((entry) => entry.repo),
        openWork: mailOpenWorkOf({ links }),
      }),
    [accounts, profileName, messages, projects, links],
  );

  useEffect(() => {
    if (!isListRead) {
      return;
    }
    let isLatest = true;
    void mailViewOf({ messages, context, marks, hides, now, imitated }).then((view) => {
      if (isLatest) {
        setComputed({ workspaceId, view, isListWhole });
      }
    });
    return () => {
      isLatest = false;
    };
  }, [workspaceId, isListRead, isListWhole, messages, context, marks, hides, now, imitated]);

  const ownView = computed?.workspaceId === workspaceId ? computed.view : null;
  const view = useMemo(
    () => (ownView === null ? null : sealedMailViewOf({ view: ownView, sealedKeys })),
    [ownView, sealedKeys],
  );
  const hasInboxMail = messages.some((message) => message.box === 'inbox');

  return {
    accounts,
    shownCount: shownIds.length,
    messages,
    projects,
    view,
    now,
    isCut: inbox?.list?.isCut === true && !inbox.list.isPartial,
    isWaking: inbox?.list?.isWaking === true && !hasInboxMail && !hasFailed,
    isBusy: inbox?.list?.isBusy === true,
    isReadWhole: isListWhole && computed?.workspaceId === workspaceId && computed.isListWhole,
    isPartial: inbox?.list?.isPartial === true,
    hasFailed,
    sentMissing: inbox?.list?.sentMissing ?? NO_ACCOUNTS,
    missed,
    reload: () => useAppStore.getState().loadMail({ workspaceId, canOpenMail: true }),
  };
};
