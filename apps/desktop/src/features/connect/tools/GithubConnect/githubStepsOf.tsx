import { Button, CopyButton, ICON_SIZE } from '@goodboy/ui';
import type { GithubRight, GithubSignInOutcome } from '../../../integrations/github/signIn';
import { ConnectProofView } from '../../ConnectFrame/ConnectProofView';
import type { ConnectStep } from '../../connectStep';
import type { GithubPhase } from '../../githubPhase';
import { OpenPageButton } from '../../TokenConnect/OpenPageButton';
import { GithubCode } from './GithubCode';
import { toolStepOf } from './toolStepOf';
import { computerWord } from '../../../../shared/platform/computerWord';

type Params = {
  readonly phase: GithubPhase;
  readonly errorId: string;
  readonly right: GithubRight | null;
  readonly onInstall: () => void;
  readonly onOpenCliPage: () => void;
  readonly onLook: () => void;
  readonly onSignIn: () => void;
  readonly onOpenGithub: () => void;
  readonly onUseToken: () => void;
  readonly onAddRight: () => void;
};

type Steps = readonly [ConnectStep, ConnectStep, ConnectStep];

const ALLOW_LATER: ConnectStep = {
  id: 'bring',
  status: 'later',
  title: 'Allow it on github.com',
};
const SEE_LATER: ConnectStep = { id: 'proof', status: 'later', title: 'What Goodboy can see' };
const ALLOWED: ConnectStep = {
  id: 'bring',
  status: 'done',
  title: 'Allowed on github.com',
};

const RIGHT_WHY = {
  workflow: 'This branch changes a workflow file.',
  repo: 'Checks and private repositories need it.',
} as const satisfies Record<GithubRight, string>;

const END_TITLE: Readonly<Record<Exclude<GithubSignInOutcome, 'done'>, string>> = {
  expired: 'The code ran out',
  denied: 'You said no on github.com',
  otherAccount: 'That was another GitHub account',
  noAnswer: "github.com didn't answer",
  failed: "The sign in didn't finish",
  cancelled: 'The sign in was closed',
};

export const githubStepsOf = ({
  phase,
  errorId,
  right,
  onInstall,
  onOpenCliPage,
  onLook,
  onSignIn,
  onOpenGithub,
  onUseToken,
  onAddRight,
}: Params): Steps => {
  const signIn = (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <Button size="sm" onClick={onSignIn}>
        Sign in to GitHub
      </Button>
      <Button size="sm" variant="quiet" onClick={onUseToken}>
        Use a token
      </Button>
    </div>
  );
  switch (phase.kind) {
    case 'looking':
      return [
        { id: 'get', status: 'working', title: `Looking for GitHub on this ${computerWord()}` },
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'noTool':
      return [
        toolStepOf({ phase, errorId, onInstall, onOpenPage: onOpenCliPage, onLook }),
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'ask':
      return [
        {
          id: 'get',
          status: 'current',
          title: 'Sign in with your browser',
          help: 'There is no token to make.',
          body: signIn,
        },
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'asking':
      return [
        { id: 'get', status: 'working', title: 'Asking GitHub for a code' },
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'code':
      return [
        {
          id: 'get',
          status: 'current',
          title: 'Give this code to GitHub',
          help: 'GitHub shows its own tool there, GitHub CLI.',
          body: (
            <div className="flex min-w-0 flex-wrap items-center gap-default">
              <GithubCode code={phase.ticket.code} />
              <OpenPageButton label="Copy and open GitHub" onOpen={onOpenGithub} />
              <Button size="sm" variant="quiet" onClick={onUseToken}>
                Use a token
              </Button>
            </div>
          ),
        },
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'waiting':
      return [
        {
          id: 'get',
          status: 'done',
          title: phase.isCopied
            ? `Code ${phase.ticket.code} is copied`
            : `Your code is ${phase.ticket.code}`,
          end: <OpenPageButton isAgain label="Open GitHub again" onOpen={onOpenGithub} />,
        },
        {
          id: 'bring',
          status: 'working',
          title: phase.isLong ? 'Still waiting for github.com' : 'Waiting for you on github.com',
          help: 'The code works for 15 minutes.',
          body: phase.isLong ? (
            <div className="flex min-w-0 items-center gap-tight">
              <GithubCode code={phase.ticket.code} />
              <CopyButton
                value={phase.ticket.code}
                label="Copy the code"
                presentation="icon"
                size={ICON_SIZE.control}
              />
            </div>
          ) : null,
        },
        SEE_LATER,
      ];
    case 'checking':
      return [
        { id: 'get', status: 'done', title: 'Signed in' },
        ALLOWED,
        { id: 'proof', status: 'working', title: 'Looking at your repositories' },
      ];
    case 'ended':
      return [
        {
          id: 'get',
          status: 'broken',
          title: END_TITLE[phase.outcome === 'done' ? 'failed' : phase.outcome],
          help: 'Nothing was changed.',
          body: (
            <div className="flex min-w-0 flex-wrap items-center gap-tight">
              <Button size="sm" onClick={onSignIn}>
                Retry
              </Button>
              <Button size="sm" variant="quiet" onClick={onUseToken}>
                Use a token
              </Button>
            </div>
          ),
        },
        ALLOW_LATER,
        SEE_LATER,
      ];
    case 'missingRight':
      return [
        {
          id: 'get',
          status: 'done',
          title: phase.user === null ? 'Signed in' : `Signed in as ${phase.user}`,
        },
        { ...ALLOWED, title: 'The rest of your sign in is fine' },
        {
          id: 'proof',
          status: 'broken',
          title: `GitHub asks for one more right: ${right ?? ''}`,
          help: right === null ? undefined : RIGHT_WHY[right],
          body: (
            <div className="flex min-w-0 flex-wrap gap-tight">
              <Button size="sm" onClick={onAddRight}>
                Add this right on GitHub
              </Button>
            </div>
          ),
        },
      ];
    case 'unseen':
      return [
        { id: 'get', status: 'done', title: `Signed in as ${phase.user}` },
        ALLOWED,
        {
          id: 'proof',
          status: 'broken',
          title: `${phase.user} can't see ${phase.repo}`,
          help: 'Check the address, or use another account.',
          body: (
            <div className="flex min-w-0 flex-wrap gap-tight">
              <Button size="sm" onClick={onSignIn}>
                Use another account
              </Button>
              <Button size="sm" variant="quiet" onClick={onUseToken}>
                Use a token
              </Button>
            </div>
          ),
        },
      ];
    case 'done':
      return [
        { id: 'get', status: 'done', title: `Signed in as ${phase.proof.who}` },
        ALLOWED,
        {
          id: 'proof',
          status: 'done',
          title: 'What Goodboy can see',
          body: <ConnectProofView proof={phase.proof} />,
        },
      ];
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
};
