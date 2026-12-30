import type { MailAccount, MailAccountId, MailMessage, WorkspaceId } from '@goodboy/types';
import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import { movedMailMarksOf } from '../../../../store/slices/mail/movedMailMarksOf';
import { SETTING_PROFILE_NAME } from '../../../settings/settings';
import { mailContextOf } from '../../inbox/mailContextOf';
import { mailOpenLinksOf } from '../../inbox/mailOpenLinksOf';
import { mailOpenWorkOf } from '../../inbox/mailOpenWorkOf';
import { mailProjectsOf, type MailProjectRef } from '../../inbox/mailProjectsOf';
import { trustedHostMailsOf } from '../../inbox/trustedHostMailsOf';
import { imitatedMailsOf } from '../../view/imitatedMailsOf';
import { mailRowsIn } from '../../view/mailRowsIn';
import { mailViewOf } from '../../view/mailViewOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';
import type { MailView } from '../../view/mailViewTypes';
import { sealedMailViewOf } from '../../view/sealedMailViewOf';

type Params = { readonly workspaceId: WorkspaceId };

type Computed = {
  readonly workspaceId: WorkspaceId;
  readonly view: MailView;
  readonly isListWhole: boolean;
  readonly isListReading: boolean;
};

export type MailInboxRead = {
  readonly accounts: ReadonlyArray<MailAccount> | null;
  readonly shownAddresses: ReadonlyArray<string>;
  readonly shownCount: number;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly view: MailView | null;
  readonly now: number;
  readonly isCut: boolean;
  readonly isStopped: boolean;
  readonly missed: number;
  readonly isWaking: boolean;
  readonly isBusy: boolean;
  readonly waitMs: number;
  readonly isReading: boolean;
  readonly isAsking: boolean;
  readonly isSlow: boolean;
  readonly listedAt: number | null;
  readonly isReadWhole: boolean;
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
  const isAsking = useAppStore((state) => state.mailReading[workspaceId] === true);
  const isSlow = useAppStore((state) => state.mailSlow[workspaceId] === true);
  const marks = useAppStore((state) => state.mailMarks);
  const hides = useAppStore((state) => state.mailHides);
  const moves = useAppStore((state) => state.mailMoves);
  const sealed = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        (state.mailInboxes[workspaceId]?.list?.items ?? NO_MESSAGES).flatMap((message) => {
          const key = mailUidKeyOf({ message });
          const lock = state.mailSealed[key];
          return lock === undefined ? [] : [[key, lock] as const];
        }),
      ),
    ),
  );
  const profileName = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '');
  const workspaceProjects = useAppStore(
    useShallow((state) => state.projects.filter((project) => project.workspaceId === workspaceId)),
  );
  const links = useAppStore(useShallow((state) => mailOpenLinksOf({ state, workspaceId })));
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

  const isStopped = inbox?.isStopped === true;
  const hasStopped = isStopped || (inbox?.error ?? null) !== null;
  const isListReading =
    !hasStopped &&
    (inbox === undefined || inbox.list === null || inbox.list.isPartial || inbox.list.isWaking);
  const shownAddresses = useMemo(
    () =>
      (accounts ?? [])
        .filter((account) => shownIds.includes(account.id))
        .map((account) => account.address),
    [accounts, shownIds],
  );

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
    void mailViewOf({ messages, context, marks, hides, now, imitated }).then(async (view) => {
      const moved = movedMailMarksOf({ moves, marks, rows: mailRowsIn({ view }) });
      if (isLatest && moved.length > 0) {
        await useAppStore.getState().keepMailMarks({ marks: moved });
      }
      const isMarked = useAppStore.getState().mailMarks !== marks;
      if (isLatest && !isMarked) {
        setComputed({ workspaceId, view, isListWhole, isListReading });
      }
    });
    return () => {
      isLatest = false;
    };
  }, [
    workspaceId,
    isListRead,
    isListWhole,
    isListReading,
    messages,
    context,
    marks,
    moves,
    hides,
    now,
    imitated,
  ]);

  const drawn = computed?.workspaceId === workspaceId ? computed : null;
  const ownView = drawn?.view ?? null;
  const view = useMemo(
    () => (ownView === null ? null : sealedMailViewOf({ view: ownView, sealed })),
    [ownView, sealed],
  );

  return {
    accounts,
    shownAddresses,
    shownCount: shownIds.length,
    messages,
    projects,
    view,
    now,
    isCut: inbox?.list?.isCut === true && !inbox.list.isPartial,
    isStopped,
    isWaking: inbox?.list?.isWaking === true,
    isBusy: isSlow || inbox?.list?.isBusy === true,
    waitMs: isSlow ? 0 : (inbox?.list?.waitMs ?? 0),
    isReading: isListReading || drawn?.isListReading === true,
    isAsking: isAsking && !isSlow,
    isSlow,
    listedAt: inbox?.list?.listedAt ?? null,
    isReadWhole: isListWhole && drawn?.isListWhole === true,
    hasFailed,
    sentMissing: inbox?.list?.sentMissing ?? NO_ACCOUNTS,
    missed,
    reload: () =>
      useAppStore
        .getState()
        .loadMail({ workspaceId, canOpenMail: true, isFresh: true, isPressed: true }),
  };
};
