import { cn } from '@goodboy/ui';

const PAGES = [
  'Basic Information',
  'Collaborators',
  'Socket Mode',
  'OAuth & Permissions',
  'Event Subscriptions',
] as const satisfies ReadonlyArray<string>;
const HERE = 'OAuth & Permissions';
const ROWS = [
  { name: 'User OAuth Token', start: 'xoxp', isWanted: true },
  { name: 'Bot User OAuth Token', start: 'xoxb', isWanted: false },
] as const;
const DOTS = '\u2022'.repeat(16);

export const SlackTokenPicture = () => (
  <div
    role="img"
    aria-label="The page OAuth & Permissions in Slack. Under OAuth Tokens, press Copy beside User OAuth Token."
    className="flex w-full min-w-0 max-w-[var(--form)] overflow-hidden rounded-lg border border-border bg-background text-meta select-none"
  >
    <div className="hidden shrink-0 flex-col gap-tight bg-subtle p-default text-muted-foreground sm:flex">
      {PAGES.map((page) => (
        <span key={page} className={cn(page === HERE && 'text-info')}>
          {page}
        </span>
      ))}
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-tight p-default">
      <span className="text-ui text-foreground">OAuth Tokens</span>
      {ROWS.map(({ name, start, isWanted }) => (
        <div
          key={name}
          className={cn('flex min-w-0 flex-col gap-1', !isWanted && 'text-faint-foreground')}
        >
          <span>{name}</span>
          <span
            className={cn(
              'flex min-w-0 items-center justify-between gap-tight rounded-md border px-2 py-1',
              isWanted ? 'border-info-edge' : 'border-border-soft',
            )}
          >
            <span className="min-w-0 truncate">{`${start}-${DOTS}`}</span>
            <span className="shrink-0 rounded-sm border border-border px-2">Copy</span>
          </span>
        </div>
      ))}
    </div>
  </div>
);
