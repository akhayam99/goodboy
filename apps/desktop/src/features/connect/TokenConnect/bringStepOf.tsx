import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import { KEY_STORAGE_NOTE } from '../../../shared/copy/storageNotes';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { ConnectStep } from '../connectStep';
import { OpenPageButton } from './OpenPageButton';
import type { TokenWords } from './tokenWords';

type Params<P extends ConnectProof> = {
  readonly phase: ConnectPhase<P>;
  readonly words: TokenWords;
  readonly field: ReactNode;
  readonly picture: ReactNode;
  readonly isSaved: boolean;
  readonly onOpen: () => void;
  readonly onRetry: () => void;
};

type SecondsParams = {
  readonly seconds: number;
};

type ActionParams = {
  readonly action: ReactNode;
  readonly isLooking?: boolean;
};

const ID = 'bring';

const secondsOf = ({ seconds }: SecondsParams): string =>
  `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;

export const bringStepOf = <P extends ConnectProof>({
  phase,
  words,
  field,
  picture,
  isSaved,
  onOpen,
  onRetry,
}: Params<P>): ConnectStep => {
  const { label, noun, place } = words;
  const reopen = <OpenPageButton label={words.openLabel} onOpen={onOpen} />;
  const again = (
    <Button size="sm" onClick={onRetry}>
      Retry
    </Button>
  );
  const withField = ({ action, isLooking = false }: ActionParams) => (
    <div className="flex min-w-0 flex-col items-start gap-tight">
      {isLooking && !isSaved ? picture : null}
      <div className="w-full min-w-0">{field}</div>
      {action}
    </div>
  );
  switch (phase.kind) {
    case 'open':
      return { id: ID, status: 'later', title: 'Paste it here' };
    case 'paste':
      return {
        id: ID,
        status: 'current',
        title: isSaved ? 'Fill in the rest' : 'Paste it here',
        help: KEY_STORAGE_NOTE,
        body: withField({ action: null, isLooking: true }),
      };
    case 'checking':
      return {
        id: ID,
        status: 'working',
        title: `Checking it with ${label}`,
        body: withField({ action: null }),
      };
    case 'foreign':
      return {
        id: ID,
        status: 'broken',
        title: phase.shape.refusal?.title ?? `This isn't a ${label} ${noun}`,
        help:
          phase.shape.refusal?.help ??
          `It starts with ${phase.shape.start}, so it is from ${phase.shape.from}.`,
        body: withField({ action: null, isLooking: true }),
      };
    case 'notAKey':
      return {
        id: ID,
        status: 'broken',
        title: `This isn't a ${label} ${noun}`,
        help: 'It has spaces or line breaks, so nothing was sent.',
        body: withField({ action: null, isLooking: true }),
      };
    case 'refused':
      return {
        id: ID,
        status: 'broken',
        title: `${label} doesn't know this ${noun}`,
        help: 'Copy it again, or create a new one.',
        body: withField({ action: reopen, isLooking: true }),
      };
    case 'notFound':
      return {
        id: ID,
        status: 'broken',
        title: `${label} takes the ${noun}, but something else is missing`,
        help: words.notFoundHelp,
        body: withField({ action: again }),
      };
    case 'insecure':
      return {
        id: ID,
        status: 'broken',
        title: 'This address needs https',
        help: 'Plain http would send it in the open.',
        body: withField({ action: null }),
      };
    case 'noAnswer':
      return {
        id: ID,
        status: 'broken',
        title: `${place} didn't answer`,
        help: `Your ${noun} is still here.`,
        body: withField({ action: again }),
      };
    case 'hostError':
      return {
        id: ID,
        status: 'broken',
        title: `${place} answered with an error`,
        help: `Your ${noun} is still here.`,
        body: withField({ action: again }),
      };
    case 'waiting':
      return {
        id: ID,
        status: 'working',
        title: `${label} asks to wait ${secondsOf({ seconds: phase.seconds })}`,
        help: 'It tries again by itself.',
        body: withField({ action: null }),
      };
    case 'denied':
    case 'weak':
    case 'otherAccount':
    case 'empty':
    case 'changed':
    case 'choosing':
    case 'saving':
    case 'notSaved':
      return { id: ID, status: 'done', title: 'Checked, and it works' };
    case 'done':
      return { id: ID, status: 'done', title: 'Checked and saved' };
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
};
