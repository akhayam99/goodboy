import { Notice, ScrollFade } from '@goodboy/ui';
import { heldKeyOf } from '../heldKeyOf';
import type { LookedAtModel } from '../useLookedAt';
import { KeysNotice } from './KeysNotice';
import { SecretRow } from './SecretRow';

type Props = {
  readonly rootPath: string;
  readonly looked: LookedAtModel;
  readonly isDisabled: boolean;
};

export const HistorySecrets = ({ rootPath, looked, isDisabled }: Props) => {
  const keys = looked.secrets.filter((secret) => heldKeyOf({ secret }) !== null);
  const open = looked.secrets.filter((secret) => heldKeyOf({ secret }) === null);
  const count = open.length;
  const ticked = open.filter((secret) => looked.isTicked({ secret })).length;
  return (
    <>
      {keys.length === 0 ? null : <KeysNotice secrets={keys} />}
      {count === 0 ? null : (
        <Notice
          tone="warning"
          placement="inline"
          role="status"
          title={`${count} ${count === 1 ? 'file' : 'files'} in earlier commits may hold a secret`}
          body={`Publishing sends earlier commits too, so anyone who can open the repository can read ${count === 1 ? 'it' : 'them'}. Look inside, then tick what is safe.`}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <ScrollFade
              fadeFrom="muted"
              className="rounded-md bg-nested ring-1 ring-inset ring-border-soft"
              viewportClassName="max-h-64"
            >
              <ul aria-label="Files to look at" className="flex flex-col gap-1 py-1">
                {open.map((secret) => (
                  <SecretRow
                    key={secret.path}
                    rootPath={rootPath}
                    secret={secret}
                    isTicked={looked.isTicked({ secret })}
                    isDisabled={isDisabled}
                    onToggle={() => looked.toggle({ secret })}
                  />
                ))}
              </ul>
            </ScrollFade>
            {count === 1 ? null : (
              <span className="text-meta text-muted-foreground">{`${ticked} of ${count} ticked`}</span>
            )}
          </div>
        </Notice>
      )}
    </>
  );
};
