import { heldKeyOf } from '../heldKeyOf';
import { isKeyCommitted } from '../isKeyCommitted';
import type { LookedAtModel } from '../useLookedAt';
import { CommittedKeysNotice } from './CommittedKeysNotice';
import { SecretsToLookAt } from './SecretsToLookAt';
import { UncommittedKeysNotice } from './UncommittedKeysNotice';

type Props = {
  readonly rootPath: string;
  readonly looked: LookedAtModel;
  readonly isDisabled: boolean;
  readonly isChecking: boolean;
  readonly onCheck: () => void;
};

export const HistorySecrets = ({ rootPath, looked, isDisabled, isChecking, onCheck }: Props) => {
  const keys = looked.secrets.filter((secret) => heldKeyOf({ secret }) !== null);
  const committed = keys.filter((secret) => isKeyCommitted({ secret }));
  const uncommitted = keys.filter((secret) => !isKeyCommitted({ secret }));
  if (looked.secrets.length === 0) {
    return null;
  }
  if (keys.length === 0) {
    return <SecretsToLookAt rootPath={rootPath} looked={looked} isDisabled={isDisabled} />;
  }
  return (
    <>
      {committed.length === 0 ? null : <CommittedKeysNotice secrets={committed} />}
      {uncommitted.length === 0 ? null : (
        <UncommittedKeysNotice secrets={uncommitted} isChecking={isChecking} onCheck={onCheck} />
      )}
    </>
  );
};
