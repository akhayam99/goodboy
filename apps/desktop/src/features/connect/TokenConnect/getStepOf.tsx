import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import { ConnectRights } from '../ConnectFrame/ConnectRights';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { ConnectRight } from '../connectRight';
import type { ConnectStep } from '../connectStep';
import { OpenPageButton } from './OpenPageButton';
import type { TokenWords } from './tokenWords';
import { computerWord } from '../../../shared/platform/computerWord';

type Params<P extends ConnectProof> = {
  readonly phase: ConnectPhase<P>;
  readonly words: TokenWords;
  readonly rights: ReadonlyArray<ConnectRight>;
  readonly canCopyRights: boolean;
  readonly endedTitle: string | null;
  readonly more: ReactNode;
  readonly address: ReactNode;
  readonly saved: ReactNode;
  readonly isSaved: boolean;
  readonly canOpen: boolean;
  readonly onOpen: () => void;
  readonly onHave: () => void;
};

export const getStepOf = <P extends ConnectProof>({
  phase,
  words,
  rights,
  canCopyRights,
  endedTitle,
  more,
  address,
  saved,
  isSaved,
  canOpen,
  onOpen,
  onHave,
}: Params<P>): ConnectStep => {
  if (phase.kind === 'open' && saved !== null) {
    return {
      id: 'get',
      status: endedTitle === null ? 'current' : 'broken',
      title: endedTitle ?? `Use a ${words.label} account you already have here`,
      body: saved,
    };
  }
  if (phase.kind !== 'open') {
    const canOpenAgain =
      canOpen && (phase.kind === 'paste' || phase.kind === 'foreign' || phase.kind === 'notAKey');
    return {
      id: 'get',
      status: 'done',
      title: isSaved ? `An account saved on this ${computerWord()}` : words.gotTitle,
      end: canOpenAgain ? (
        <OpenPageButton isAgain label={`${words.openLabel} again`} onOpen={onOpen} />
      ) : null,
    };
  }
  return {
    id: 'get',
    status: endedTitle === null ? 'current' : 'broken',
    title: endedTitle ?? words.getTitle,
    help: words.getHelp,
    body: (
      <>
        {address}
        {rights.length === 0 ? null : <ConnectRights rights={rights} canCopy={canCopyRights} />}
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
          <OpenPageButton label={words.openLabel} canOpen={canOpen} onOpen={onOpen} />
          <Button size="sm" variant="quiet" onClick={onHave}>
            I have a {words.noun}
          </Button>
          {more}
        </div>
      </>
    ),
  };
};
