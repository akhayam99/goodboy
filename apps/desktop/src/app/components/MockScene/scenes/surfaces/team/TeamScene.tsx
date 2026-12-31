import { useEffect, useState } from 'react';
import { SETTING_SIDEBAR_HIDDEN } from '../../../../../../features/settings/settings';
import { dispatchWindowEvent } from '../../../../../../shared/lib/dispatchWindowEvent';
import { useAppStore } from '../../../../../../store';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { installTeamScene, LOST_THREAD } from './teamSceneSeed';
import type { TeamSceneVariant } from './teamSceneTypes';

type Props = {
  readonly variant: TeamSceneVariant;
};

const CLICK_MS = 300;
const NARROW_PX = 700;
const OPEN_REFUND = 'Open Nora Vale in #payments-api';
const OPEN_BUG = 'Open Nora Vale in #bugs';
const ASK = 'Ask, only you see it';
const NO_CLICKS: ReadonlyArray<string> = [];

const CLICKS: Readonly<Partial<Record<TeamSceneVariant, ReadonlyArray<string>>>> = {
  thread: [OPEN_REFUND],
  'thread-long': ['Open Maximiliana'],
  list: ['Open Dana Ortiz: Who owns'],
  'list-one': ['Open Nora Vale: The new webhook'],
  reply: [OPEN_REFUND],
  refused: [OPEN_REFUND],
  'refused-right': [OPEN_REFUND],
  'refused-key': [OPEN_REFUND],
  'refused-place': [OPEN_REFUND],
  'read-only': [OPEN_REFUND],
  'read-only-words': [OPEN_REFUND],
  'read-only-mend': [OPEN_REFUND, 'Let it reply'],
  'read-only-draft': [OPEN_REFUND],
  unsure: [OPEN_REFUND],
  'unsure-network': [OPEN_REFUND],
  search: ['Search Team'],
  'bug-none': [OPEN_BUG],
  'bug-telling': [OPEN_BUG],
  'bug-looking': [OPEN_BUG],
  'bug-offered': [OPEN_BUG],
  'bug-looked': [OPEN_BUG],
  'bug-long': [OPEN_BUG],
  'bug-no-cause': [OPEN_BUG],
  'bug-failed': [OPEN_BUG],
  'bug-next': [OPEN_BUG],
  'bug-task': [OPEN_BUG, 'Create a task'],
  'bug-session': [OPEN_BUG, 'Start a session'],
  'ask-none': [OPEN_REFUND],
  'ask-answer': [OPEN_REFUND],
  'ask-many': ['Open Maximiliana'],
  'ask-failed': [OPEN_REFUND],
  'ask-slow': [OPEN_REFUND],
  'ask-check': [OPEN_REFUND],
  'ask-found': [OPEN_REFUND],
  'ask-wide': [OPEN_REFUND],
  'ask-limit': [OPEN_REFUND],
  'ask-missed': [OPEN_REFUND],
  'ask-looking': [OPEN_REFUND],
  'ask-empty': [OPEN_REFUND, ASK],
  'ask-marks': [OPEN_REFUND],
  'ask-linked': [OPEN_REFUND],
  'ask-task': [OPEN_REFUND, 'More actions', 'Create a task'],
  'ask-session': [OPEN_REFUND, 'More actions', 'Start a session'],
  'ask-link': [OPEN_REFUND, 'More actions', 'Link to a session'],
  'ask-draft': [OPEN_REFUND, 'Draft a reply'],
  'ask-reply': [OPEN_REFUND],
  'ask-fido': [OPEN_REFUND, 'Fido'],
  draft: [OPEN_REFUND],
  'draft-choice': [OPEN_REFUND, 'Draft a reply'],
  'draft-over': [OPEN_REFUND, 'Draft it'],
  'draft-newer': [OPEN_REFUND],
  'draft-slow': [OPEN_REFUND],
  'draft-failed': [OPEN_REFUND],
  'way-offer': [OPEN_REFUND],
  'way-learning': [OPEN_REFUND, 'Write like me'],
  'way-failed': [OPEN_REFUND, 'Write like me'],
  'way-used': [OPEN_REFUND],
  'session-private': ['The draft of the launch note', ASK, 'Start a session'],
  task: [OPEN_REFUND, ASK, 'Create a task'],
  'task-long': ['Open Maximiliana', ASK, 'Create a task'],
  'task-no-link': [OPEN_REFUND, ASK, 'Create a task'],
  'task-made': [OPEN_REFUND, ASK, 'Create a task', 'Create in Linear'],
  'task-share': [OPEN_REFUND, ASK, 'Create a task', 'Create in Linear', 'Share it in the thread'],
  talk: ['Open Nora Vale, Wrote'],
  'talk-session': ['Open Nora Vale, Wrote'],
  'talk-sessions': ['Open Nora Vale, Wrote'],
  found: ['Open Dana Ortiz in #incident-northwind'],
};

export const TeamScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const isTasks = variant === 'moved-note';
  const isLost =
    variant === 'thread-gone' || variant === 'thread-failed' || variant === 'list-none';

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    useAppStore.setState((state) => ({
      currentWorkspaceId: WORKSPACE_ID,
      settings: {
        ...state.settings,
        [SETTING_SIDEBAR_HIDDEN]: window.innerWidth < NARROW_PX ? '1' : '0',
      },
    }));
    installTeamScene({ variant });
    useAppStore.getState().navigate({
      studio: isTasks
        ? { kind: 'inbox', focus: null }
        : { kind: 'team', thread: isLost ? LOST_THREAD : null },
    });
    setIsReady(true);
  }, [variant, isTasks, isLost]);

  useEffect(() => {
    if (!isReady || variant !== 'bell') {
      return;
    }
    const timer = window.setTimeout(
      () => dispatchWindowEvent({ name: 'goodboy:open-notifications' }),
      CLICK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isReady, variant]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant] ?? NO_CLICKS,
    selector: 'button:not(:disabled)',
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <AppFrame view={isTasks ? 'inbox' : 'team'} hasPane={variant === 'ask-fido'} />
    </div>
  );
};
