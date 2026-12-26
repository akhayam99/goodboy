import { useEffect, useState, type ReactNode } from 'react';
import type {
  IntegrationCredential,
  IntegrationCredentialId,
  IntegrationBindingProvider,
} from '@goodboy/types';
import { IntegrationGlyph } from '../../../shared/components/IntegrationGlyph';
import { openLink } from '../../open/openLink';
import { ConnectFrame } from '../ConnectFrame';
import { ConnectSecretField } from '../ConnectFrame/ConnectSecretField';
import type { ConnectKey } from '../connectKey';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { ConnectRight } from '../connectRight';
import { useSavedAccounts } from '../hooks/useSavedAccounts';
import { useTokenConnect } from '../hooks/useTokenConnect';
import type { TokenOwner } from '../tokenShapes';
import { bringStepOf } from './bringStepOf';
import { getStepOf } from './getStepOf';
import { proofStepOf } from './proofStepOf';
import { SavedAccounts } from './SavedAccounts';
import type { TokenWords } from './tokenWords';

type CheckParams = {
  readonly key: ConnectKey;
};

type SaveParams<P extends ConnectProof> = CheckParams & {
  readonly proof: P;
};

type FieldsParams = {
  readonly isLocked: boolean;
};

type ProofParams<P extends ConnectProof> = {
  readonly proof: P;
};

type ChoiceParams<P extends ConnectProof> = ProofParams<P> & {
  readonly onChoose: (params: ProofParams<P>) => void;
};

type PreviousAccount = {
  readonly key: string;
  readonly name: string;
  readonly credentialId: IntegrationCredentialId;
};

type Props<P extends ConnectProof> = {
  readonly tool: IntegrationBindingProvider;
  readonly owner: TokenOwner | null;
  readonly words: TokenWords;
  readonly rights: ReadonlyArray<ConnectRight>;
  readonly canCopyRights?: boolean;
  readonly pageUrl: string | null;
  readonly endedTitle: string | null;
  readonly previous: PreviousAccount | null;
  readonly why: string | null;
  readonly fieldId?: string;
  readonly headAction?: ReactNode;
  readonly more?: ReactNode;
  readonly address?: ReactNode;
  readonly fieldsKey?: string;
  readonly hasFields?: boolean;
  readonly fieldsOf?: (params: FieldsParams) => ReactNode;
  readonly isEmpty?: (params: ProofParams<P>) => boolean;
  readonly isChoiceOpen?: (params: ProofParams<P>) => boolean;
  readonly choiceOf?: (params: ChoiceParams<P>) => ReactNode;
  readonly hasHead: boolean;
  readonly isFlat: boolean;
  readonly shouldTakeFocus: boolean;
  readonly isElsewhere: boolean;
  readonly check: (params: CheckParams) => Promise<P>;
  readonly save: (params: SaveParams<P>) => Promise<void>;
  readonly onPickSaved?: (credential: IntegrationCredential) => void;
  readonly onDone: () => void;
  readonly onClose: (() => void) | null;
};

const FIELD_FOCUS: ReadonlySet<ConnectPhase<ConnectProof>['kind']> = new Set([
  'paste',
  'foreign',
  'refused',
]);

const IDLE: ReadonlySet<ConnectPhase<ConnectProof>['kind']> = new Set(['open', 'paste']);

export const TokenConnect = <P extends ConnectProof>({
  tool,
  owner,
  words,
  rights,
  canCopyRights = false,
  pageUrl,
  endedTitle,
  previous,
  why,
  fieldId,
  headAction,
  more = null,
  address = null,
  fieldsKey = '',
  hasFields = true,
  fieldsOf,
  isEmpty,
  isChoiceOpen,
  choiceOf,
  hasHead,
  isFlat,
  shouldTakeFocus,
  isElsewhere,
  check,
  save,
  onPickSaved,
  onDone,
  onClose,
}: Props<P>) => {
  const connect = useTokenConnect<P>({
    owner,
    fieldsKey,
    hasFields,
    previousAccount: previous?.key ?? null,
    isEmpty: ({ proof }) => isEmpty?.({ proof }) ?? false,
    shouldChoose: ({ proof }) => isChoiceOpen?.({ proof }) ?? false,
    check,
    save,
    onDone,
  });
  const { phase, secret, isLocked } = connect;
  const accounts = useSavedAccounts({ provider: tool, heldId: previous?.credentialId ?? null });
  const [isMakingNew, setIsMakingNew] = useState(false);
  const hasSaved = accounts.length > 0 && !isMakingNew;
  const isIdle = IDLE.has(phase.kind) && secret === '';
  const shouldFollow = isElsewhere && isIdle;

  useEffect(() => {
    if (shouldFollow) {
      onDone();
    }
  }, [shouldFollow, onDone]);

  const openPage = (): void => {
    if (pageUrl === null) {
      return;
    }
    openLink({ url: pageUrl, sessionId: null, place: 'outside' });
    connect.restart();
  };

  const field = (
    <div className="flex min-w-0 flex-col gap-tight">
      {fieldsOf?.({ isLocked }) ?? null}
      {connect.savedId === null ? (
        <ConnectSecretField
          {...(fieldId === undefined ? {} : { fieldId })}
          label={words.noun}
          value={secret}
          isChecking={isLocked}
          isInvalid={phase.kind === 'foreign' || phase.kind === 'refused'}
          canPaste={phase.kind === 'paste' || phase.kind === 'foreign'}
          shouldFocus={FIELD_FOCUS.has(phase.kind) && hasFields}
          onType={(value) => connect.type({ value })}
          onPaste={(value) => connect.paste({ value })}
        />
      ) : null}
    </div>
  );

  return (
    <ConnectFrame
      label={words.label}
      glyph={<IntegrationGlyph provider={tool} />}
      why={why ?? words.place}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      onClose={onClose}
      headAction={phase.kind === 'open' ? headAction : null}
      onPasteText={(text) => {
        if (!isLocked) {
          connect.paste({ value: text });
        }
      }}
      steps={[
        getStepOf({
          phase,
          words,
          rights,
          canCopyRights,
          endedTitle,
          more,
          address,
          saved: hasSaved ? (
            <SavedAccounts
              accounts={accounts}
              noun={words.noun}
              onMakeNew={() => setIsMakingNew(true)}
              onUse={(credential) => {
                onPickSaved?.(credential);
                connect.pickSaved({ credentialId: credential.id });
              }}
            />
          ) : null,
          isSaved: connect.savedId !== null,
          canOpen: pageUrl !== null,
          onOpen: openPage,
          onHave: connect.restart,
        }),
        bringStepOf({
          phase,
          words,
          field,
          isSaved: connect.savedId !== null,
          onOpen: openPage,
          onRetry: connect.retry,
        }),
        proofStepOf({
          phase,
          words,
          previousName: previous?.name ?? null,
          choice:
            phase.kind === 'choosing'
              ? (choiceOf?.({
                  proof: phase.proof,
                  onChoose: connect.choose,
                }) ?? null)
              : null,
          onOpenWider: openPage,
          onKeep: connect.keep,
          onTakeOther: connect.takeOther,
          onSaveAgain: connect.saveAgain,
          onCheckAgain: connect.retry,
          onRestart: connect.restart,
        }),
      ]}
    />
  );
};
