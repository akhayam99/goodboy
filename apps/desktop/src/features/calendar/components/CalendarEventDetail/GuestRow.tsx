import { Avatar, TruncatedText, cn } from '@goodboy/ui';
import type { CalendarGuest } from '@goodboy/types';
import { guestOf } from '../../guestOf';

type Props = {
  readonly guest: CalendarGuest;
  readonly photo: string | null;
};

export const GuestRow = ({ guest, photo }: Props) => {
  const { name, email } = guestOf({ guest: guest.name });
  const isDeclined = guest.status === 'declined';
  const shownName = guest.isYou ? 'You' : name;
  const shownEmail = guest.isYou ? null : email;
  return (
    <li data-guest-status={guest.status} className="flex min-h-7 min-w-0 items-center gap-tight">
      {photo === null ? (
        <Avatar url={null} alt={shownName} size="xs" initialsSource={name} />
      ) : (
        <img src={photo} alt="" className="h-4 w-4 shrink-0 rounded-full object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <TruncatedText
          className={cn(
            'min-w-0 text-meta',
            isDeclined ? 'text-faint-foreground line-through' : 'text-foreground',
          )}
        >
          {shownName}
        </TruncatedText>
        {shownEmail === null ? null : (
          <TruncatedText className="min-w-0 text-chip text-faint-foreground">
            {shownEmail}
          </TruncatedText>
        )}
      </div>
      {isDeclined ? <span className="sr-only">Declined</span> : null}
      {guest.isOrganizer ? (
        <span className="shrink-0 text-chip text-faint-foreground">Organizer</span>
      ) : null}
    </li>
  );
};
