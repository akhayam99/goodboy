import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import { ConnectProofView } from '../ConnectFrame/ConnectProofView';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { ConnectStep } from '../connectStep';
import { OpenPageButton } from './OpenPageButton';
import type { TokenWords } from './tokenWords';
import { computerWord } from '../../../shared/platform/computerWord';

type ProofParams<P extends ConnectProof> = {
  readonly proof: P;
};

type Params<P extends ConnectProof> = {
  readonly phase: ConnectPhase<P>;
  readonly words: TokenWords;
  readonly previousName: string | null;
  readonly choice: ReactNode;
  readonly onOpenWider: () => void;
  readonly onKeep: (params: ProofParams<P>) => void;
  readonly onTakeOther: (params: ProofParams<P>) => void;
  readonly onSaveAgain: (params: ProofParams<P>) => void;
  readonly onCheckAgain: () => void;
  readonly onRestart: () => void;
};

const ID = 'proof';
const PROOF_TITLE = 'What Goodboy can see';

export const proofStepOf = <P extends ConnectProof>({
  phase,
  words,
  previousName,
  choice,
  onOpenWider,
  onKeep,
  onTakeOther,
  onSaveAgain,
  onCheckAgain,
  onRestart,
}: Params<P>): ConnectStep => {
  switch (phase.kind) {
    case 'denied':
      return {
        id: ID,
        status: 'broken',
        title: `This ${words.noun} can't read from ${words.label}`,
        help: words.deniedHelp,
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <OpenPageButton label={words.openLabel} onOpen={onOpenWider} />
          </div>
        ),
      };
    case 'weak':
      return {
        id: ID,
        status: 'broken',
        title: phase.proof.canRead
          ? words.weakTitle
          : `This ${words.noun} can't read from ${words.label}`,
        help: phase.proof.canRead ? words.weakHelp : (words.cantReadHelp ?? words.deniedHelp),
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <OpenPageButton label={words.weakOpenLabel} onOpen={onOpenWider} />
            {phase.proof.canRead ? (
              <Button size="sm" variant="quiet" onClick={() => onKeep({ proof: phase.proof })}>
                {words.weakKeepLabel ?? 'Keep it for reading'}
              </Button>
            ) : null}
          </div>
        ),
      };
    case 'otherAccount':
      return {
        id: ID,
        status: 'broken',
        title: `This is ${phase.proof.who}. Before it was ${previousName ?? 'another account'}`,
        help: 'Nothing changes until you say so.',
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button size="sm" onClick={() => onTakeOther({ proof: phase.proof })}>
              Use {phase.proof.who}
            </Button>
            <Button size="sm" variant="quiet" onClick={onRestart}>
              Cancel
            </Button>
          </div>
        ),
      };
    case 'empty':
      return {
        id: ID,
        status: 'broken',
        title: `${phase.proof.who} sees no project in ${words.label}`,
        help: words.emptyHelp ?? null,
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button size="sm" onClick={onCheckAgain}>
              Check again
            </Button>
            <Button size="sm" variant="quiet" onClick={onRestart}>
              Use another {words.noun}
            </Button>
          </div>
        ),
      };
    case 'changed':
      return {
        id: ID,
        status: 'broken',
        title: 'This account changed in the meantime',
        help: 'Nothing was written over it.',
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button size="sm" onClick={onCheckAgain}>
              Check again
            </Button>
          </div>
        ),
      };
    case 'choosing':
      return {
        id: ID,
        status: 'current',
        title: words.chooseTitle,
        help: words.chooseHelp,
        body: choice,
      };
    case 'saving':
      return { id: ID, status: 'working', title: 'Saving it' };
    case 'notSaved':
      return {
        id: ID,
        status: 'broken',
        title: `Couldn't save it on this ${computerWord()}`,
        help: 'Nothing was changed.',
        body: (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button size="sm" onClick={() => onSaveAgain({ proof: phase.proof })}>
              Retry
            </Button>
          </div>
        ),
      };
    case 'done':
      return {
        id: ID,
        status: 'done',
        title: PROOF_TITLE,
        body: <ConnectProofView proof={phase.proof} />,
      };
    case 'open':
    case 'paste':
    case 'checking':
    case 'foreign':
    case 'notAKey':
    case 'refused':
    case 'notFound':
    case 'insecure':
    case 'noAnswer':
    case 'hostError':
    case 'waiting':
      return { id: ID, status: 'later', title: words.proofTitle ?? PROOF_TITLE };
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
};
