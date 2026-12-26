import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import { ConnectSecretField } from '../ConnectFrame/ConnectSecretField';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { TokenWords } from './tokenWords';

type Phase = ConnectPhase<ConnectProof>['kind'];

type Props = {
  readonly words: TokenWords;
  readonly phase: Phase;
  readonly fieldId?: string;
  readonly fields: ReactNode;
  readonly secret: string;
  readonly hasKey: boolean;
  readonly hasFields: boolean;
  readonly isSaved: boolean;
  readonly isLocked: boolean;
  readonly onType: (value: string) => void;
  readonly onPaste: (value: string) => void;
  readonly onSubmit: () => void;
};

const WRONG: ReadonlySet<Phase> = new Set(['foreign', 'notAKey', 'refused']);

export const KeyField = ({
  words,
  phase,
  fieldId,
  fields,
  secret,
  hasKey,
  hasFields,
  isSaved,
  isLocked,
  onType,
  onPaste,
  onSubmit,
}: Props) => {
  const isWaiting = phase === 'paste';
  const isWrong = WRONG.has(phase);
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {fields}
      {isSaved ? null : (
        <ConnectSecretField
          {...(fieldId === undefined ? {} : { fieldId })}
          label={words.noun}
          value={secret}
          isChecking={isLocked}
          isInvalid={isWrong}
          canPaste={phase === 'foreign' || phase === 'notAKey' || (isWaiting && !hasKey)}
          shouldFocus={(isWaiting || isWrong) && hasFields}
          onType={onType}
          onPaste={onPaste}
          onEnter={onSubmit}
        />
      )}
      {isWaiting && hasKey ? (
        <div className="flex">
          <Button size="sm" disabled={!hasFields} onClick={onSubmit}>
            Check with {words.place}
          </Button>
        </div>
      ) : null}
    </div>
  );
};
