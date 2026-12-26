import { useMemo, useState } from 'react';
import type { ReminderEntry, ReminderId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatSpan } from '../../../../shared/utils/time/formatSpan';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import type { ReminderActionTarget } from '../../../actions/types';
import { dueSinceOf } from '../../../capture/dueSinceOf';
import { openReminderOwner } from '../openReminderOwner';
import { reminderOwnerOf } from '../reminderOwnerOf';
import { ReminderNeedsYouCard } from './ReminderNeedsYouCard';
import { ReminderOpenCard } from './ReminderOpenCard';

type Props = {
  readonly reminders: ReadonlyArray<ReminderEntry>;
};

type WaitParams = {
  readonly reminder: ReminderEntry;
  readonly now: number;
};

const AGE_MS = 30_000;

const waitLineOf = ({ reminder, now }: WaitParams): string => {
  const age = formatSpan({ from: dueSinceOf({ entry: reminder }), to: now });
  return age === '' ? 'Reminder' : `Waiting ${age}. Reminder`;
};

export const ReminderNeedsYouCards = ({ reminders }: Props) => {
  const now = useNow(AGE_MS);
  const [openId, setOpenId] = useState<ReminderId | null>(null);
  const sessions = useAppStore((state) => state.sessions);
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId);
  const archived = useAppStore((state) =>
    currentWorkspaceId === null
      ? EMPTY_ARRAY
      : (state.archivedSessions[currentWorkspaceId] ?? EMPTY_ARRAY),
  );
  const workspaces = useAppStore((state) => state.workspaces);
  const calendarDay = useAppStore((state) => state.calendarDay);
  const calendarRoles = useAppStore((state) => state.calendarRoles);
  const owners = useMemo(
    () =>
      reminders.map((reminder) => {
        const owner = reminderOwnerOf({
          state: {
            sessions,
            archivedSessions: currentWorkspaceId === null ? {} : { [currentWorkspaceId]: archived },
            calendarDay,
            calendarRoles,
          },
          reminder,
        });
        if (owner.context !== null || reminder.workspaceId === currentWorkspaceId) {
          return owner;
        }
        const workspace = workspaces.find((candidate) => candidate.id === reminder.workspaceId);
        return { ...owner, context: workspace?.name ?? null };
      }),
    [reminders, sessions, archived, currentWorkspaceId, workspaces, calendarDay, calendarRoles],
  );

  return owners.map((owner) => {
    const target: ReminderActionTarget = {
      kind: 'reminder',
      workspaceId: owner.reminder.workspaceId,
      reminderId: owner.reminder.id,
    };
    return (
      <ObjectMenuArea key={owner.reminder.id} target={target} anchorKey={owner.reminder.id}>
        {owner.reminder.id === openId ? (
          <ReminderOpenCard reminder={owner.reminder} now={now} onClose={() => setOpenId(null)} />
        ) : (
          <ReminderNeedsYouCard
            reminderId={owner.reminder.id}
            title={owner.reminder.text}
            context={owner.context}
            words={waitLineOf({ reminder: owner.reminder, now })}
            onOpen={() =>
              owner.place === null ? setOpenId(owner.reminder.id) : openReminderOwner({ owner })
            }
          />
        )}
      </ObjectMenuArea>
    );
  });
};
