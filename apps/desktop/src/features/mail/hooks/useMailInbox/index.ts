import type { MailAccount, MailMessage, WorkspaceId } from '@goodboy/types';
import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import { shownMailAccountsOf } from '../../../../store/slices/mail/shownMailAccountsOf';
import { SETTING_PROFILE_NAME } from '../../../settings/settings';
import { isMainOrOnlyWindow } from '../../../workspace/isMainOrOnlyWindow';
import { mailContextOf } from '../../inbox/mailContextOf';
import { mailOpenWorkOf } from '../../inbox/mailOpenWorkOf';
import { mailProjectsOf, type MailProjectRef } from '../../inbox/mailProjectsOf';
import { mailCommands } from '../../mailCommands';
import { reportMailWatch } from '../../reportMailWatch';
import { imitatedMailsOf } from '../../view/imitatedMailsOf';
import { mailViewOf } from '../../view/mailViewOf';
import type { MailView } from '../../view/mailViewTypes';

type Params = { readonly workspaceId: WorkspaceId };

type Computed = {
  readonly workspaceId: WorkspaceId;
  readonly view: MailView;
};

export type MailInboxRead = {
  readonly accounts: ReadonlyArray<MailAccount> | null;
  readonly shownCount: number;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly view: MailView | null;
  readonly now: number;
  readonly reload: () => Promise<void>;
};

const CLOCK_MS = 60_000;
const NO_MESSAGES: ReadonlyArray<MailMessage> = [];

export const useMailInbox = ({ workspaceId }: Params): MailInboxRead => {
  const now = useNow(CLOCK_MS);
  const [isMain] = useState(isMainOrOnlyWindow);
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
  const messages = inbox?.list?.items ?? NO_MESSAGES;
  const isListRead = inbox !== undefined && inbox.list !== null;
  const shownKey = shownIds.join(' ');

  useEffect(() => {
    void useAppStore.getState().loadMailAccounts();
  }, []);

  useEffect(() => {
    void useAppStore.getState().loadMail({ workspaceId });
  }, [workspaceId, shownKey]);

  useEffect(() => {
    if (!isMain || shownKey === '') {
      return;
    }
    let isLive = true;
    void shownMailAccountsOf({ workspaceId }).then(async (shown) => {
      if (isLive) {
        await mailCommands
          .watch({ accounts: shown })
          .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
      }
    });
    return () => {
      isLive = false;
      void mailCommands
        .watch({ accounts: [] })
        .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
    };
  }, [workspaceId, shownKey, isMain]);

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    const reload = (): void => void useAppStore.getState().loadMail({ workspaceId });
    void mailCommands.listenChanged({ onChanged: reload }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    window.addEventListener('focus', reload);
    return () => {
      isLive = false;
      unlisten?.();
      window.removeEventListener('focus', reload);
    };
  }, [workspaceId]);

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
        setComputed({ workspaceId, view });
      }
    });
    return () => {
      isLatest = false;
    };
  }, [workspaceId, isListRead, messages, context, marks, hides, now, imitated]);

  return {
    accounts,
    shownCount: shownIds.length,
    messages,
    projects,
    view: computed?.workspaceId === workspaceId ? computed.view : null,
    now,
    reload: () => useAppStore.getState().loadMail({ workspaceId }),
  };
};
