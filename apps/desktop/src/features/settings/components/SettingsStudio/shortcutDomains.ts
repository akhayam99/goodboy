export type ShortcutDomain =
  'everywhere' | 'pages' | 'sessions' | 'lists' | 'terminal' | 'review' | 'windows';

export type ShortcutDomainEntry = {
  readonly domain: ShortcutDomain;
  readonly label: string;
  readonly hint: string;
};

export const SHORTCUT_DOMAINS: ReadonlyArray<ShortcutDomainEntry> = [
  { domain: 'everywhere', label: 'Everywhere', hint: 'Works on every page' },
  { domain: 'pages', label: 'Go to a page', hint: 'Hold Control and press a number' },
  { domain: 'sessions', label: 'Sessions', hint: 'On a session' },
  { domain: 'lists', label: 'Lists', hint: 'In a list or the calendar' },
  { domain: 'terminal', label: 'Terminal', hint: 'When the terminal has focus' },
  { domain: 'review', label: 'Review', hint: 'In the review of a diff' },
  { domain: 'windows', label: 'Windows', hint: 'The app window' },
];
