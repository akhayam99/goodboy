import type { ReactNode } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import type { ConnectStep } from '../../../connect/connectStep';
import type { AgentFacts } from './agentFacts';
import { signInSiteOf } from './signInSiteOf';

type Params = {
  readonly facts: AgentFacts;
  readonly isInstalled: boolean;
  readonly isPageButtonShown: boolean;
  readonly terminal: ReactNode;
  readonly escape: ReactNode;
  readonly onSignIn: () => void;
  readonly onCancel: () => void;
  readonly onOpenPage: () => void;
};

const ID = 'sign-in';
const LATER_TITLE = 'Sign in with your browser';

export const signInStepOf = ({
  facts,
  isInstalled,
  isPageButtonShown,
  terminal,
  escape,
  onSignIn,
  onCancel,
  onOpenPage,
}: Params): ConnectStep => {
  const { label, connect, proof, willSignOutFirst } = facts;
  if (!isInstalled) {
    return { id: ID, status: 'later', title: LATER_TITLE };
  }
  const site = signInSiteOf({ url: connect.authUrl });
  const where = site === null ? 'in your browser' : `on ${site}`;
  const cancel = (
    <Button size="xs" variant="quiet" aria-label={`Cancel ${label}`} onClick={onCancel}>
      Cancel
    </Button>
  );
  const ends = (
    <span className="flex shrink-0 items-center gap-1">
      {isPageButtonShown ? (
        <Button size="xs" variant="quiet" onClick={onOpenPage}>
          Open the page again
        </Button>
      ) : null}
      {cancel}
    </span>
  );
  const signIn = (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <Button
        size="sm"
        aria-label={`Sign in to ${label}`}
        onClick={onSignIn}
        data-demo-anchor="setup-agent-signin"
      >
        Sign in
        <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />
      </Button>
    </div>
  );
  switch (connect.phase) {
    case 'working':
      return { id: ID, status: 'working', title: 'Opening the sign in', end: cancel };
    case 'handoff':
    case 'waiting-long':
      return { id: ID, status: 'working', title: `Finish the sign in ${where}`, end: ends };
    case 'fallback-offered':
      return {
        id: ID,
        status: 'working',
        title: `The sign in is still open ${where}`,
        help: 'Open the page again, or sign in from a terminal.',
        end: ends,
        body: escape,
      };
    case 'stall':
      return {
        id: ID,
        status: 'current',
        title: 'The sign in asks you something',
        help: 'Answer in the terminal here.',
        end: cancel,
        body: terminal,
      };
    case 'failed':
      return {
        id: ID,
        status: 'broken',
        title: "The sign in didn't finish",
        help: connect.errorTail ?? 'It stopped without printing a reason.',
        body: (
          <div className="flex min-w-0 flex-col gap-tight">
            {signIn}
            {escape}
          </div>
        ),
      };
    case 'blocked':
      return {
        id: ID,
        status: 'working',
        title: `Another window is signing in to ${label}`,
        help: 'Finish there, then come back.',
        end: (
          <Button size="xs" variant="quiet" onClick={onSignIn}>
            Check again
          </Button>
        ),
      };
    case 'finished-unverified':
      return { id: ID, status: 'done', title: 'The sign in finished' };
    case 'success':
    case 'idle':
    case 'cancelled':
      break;
    default: {
      const unreachable: never = connect.phase;
      return unreachable;
    }
  }
  if (proof.isSignedIn && !proof.isVerified && connect.phase !== 'success') {
    return { id: ID, status: 'done', title: `${label} keeps its own sign in` };
  }
  if (proof.isSignedIn) {
    return {
      id: ID,
      status: 'done',
      title: proof.identity === null ? 'Signed in' : `Signed in as ${proof.identity}`,
    };
  }
  return {
    id: ID,
    status: proof.hasEnded ? 'broken' : 'current',
    title: proof.hasEnded ? `Your ${label} sign in ended` : LATER_TITLE,
    help: willSignOutFirst
      ? 'You are signed out first, so finish the new sign in.'
      : 'Your password never reaches this app.',
    body: signIn,
  };
};
