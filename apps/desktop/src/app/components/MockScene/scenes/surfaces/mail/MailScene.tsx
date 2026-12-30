import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { installMailScene, type MailSceneVariant } from './mailSceneSeed';
import { useSceneSearch } from './useSceneSearch';

type Props = {
  readonly variant: MailSceneVariant;
};

const CLICK_MS = 300;

const CLICKS: Readonly<Record<MailSceneVariant, ReadonlyArray<string>>> = {
  home: [],
  open: ['Open Nora Vale'],
  letter: ['Northwind Pay'],
  'letter-question': ['Northwind Pay', 'northwindpay.example/help'],
  'letter-plain': ['Newsletters', 'Cascadia Weekly'],
  'letter-notice': ['Cascadia Registry'],
  'letter-offer': ['Newsletters', 'Northwind Shop'],
  'letter-warning': ['Newsletters', 'Northwind Shop', 'northwindshop.example/chairs'],
  draft: ['Draft a reply'],
  answer: ['Open Nora Vale', 'What do they want'],
  questions: ['Open Nora Vale', '2 questions'],
  'chat-folded': ['Open Nora Vale'],
  'chat-draft': ['Open Nora Vale', 'Draft a reply'],
  'chat-long': ['Open Nora Vale', '6 questions'],
  'chat-failed': ['Open Nora Vale', 'What do they want'],
  'code-offer': ['Open Nora Vale', 'Is this bug real?'],
  'code-found': ['Open Nora Vale', 'Is this bug real?'],
  session: ['Open Dana Ortiz', 'Start a session'],
  task: ['Open Nora Vale', 'Create a task'],
  'task-made': ['Open Nora Vale', 'Create a task', 'Choose', 'Ledger', 'Create in Linear'],
  check: ['Open Northwind Parcel', 'Check sender'],
  imitation: ['See why', 'Not cascadia'],
  unsigned: ['See why'],
  pile: ['Newsletters'],
  notices: ['Notices'],
  search: ['Search mail'],
  locked: ['Notices', 'Open Acme Search Team'],
  closed: ['Notices', 'Open Harborline sign in'],
  account: ['Open Acme Pay Developers'],
  folded: [],
  empty: [],
  connect: [],
  'connect-none': ['Use the mail of this Mac'],
  'connect-denied': [],
  'connect-exposed': [],
  'connect-address': [],
  'connect-work': [],
  'connect-make': [],
  'connect-reasons': ['Page not available?'],
  'connect-paste': [],
  'connect-trying': ['Paste'],
  'connect-refused': ['Paste'],
  'connect-other': [],
  connected: [],
  moved: [],
  'accounts-one': [],
  'accounts-three': [],
  'accounts-seven': [],
  waking: [],
  refreshing: [],
  failed: [],
  'failed-one': [],
  unread: [],
  'sent-missing': [],
  reading: [],
  busy: [],
  'busy-some': [],
  'no-mail': [],
};

export const MailScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    installMailScene({ variant });
    useAppStore.getState().navigate({ studio: { kind: 'mail' } });
    setIsReady(true);
  }, [variant]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant],
    selector: 'button:not(:disabled), [role="option"]',
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  useSceneSearch({ isReady, words: variant === 'search' ? 'acme' : null });

  if (!isReady) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <AppFrame view="mail" />
    </div>
  );
};
