import { useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  IntegrationCredential,
  IntegrationCredentialId,
  IntegrationBindingProvider,
} from '@goodboy/types';
import { IntegrationGlyph } from '../../../shared/components/IntegrationGlyph';
import { openLink } from '../../open/openLink';
import { ConnectFrame } from '../ConnectFrame';
import type { ConnectKey } from '../connectKey';
import type { ConnectPhase } from '../connectPhase';
import type { ConnectProof } from '../connectProof';
import type { ConnectRight } from '../connectRight';
import { useSavedAccounts } from '../hooks/useSavedAccounts';
import { useTokenConnect } from '../hooks/useTokenConnect';
import type { TokenOwner } from '../tokenShapes';
import { bringStepOf } from './bringStepOf';
import { getStepOf } from './getStepOf';
import { KeyField } from './KeyField';
import { proofStepOf } from './proofStepOf';
import { SavedAccounts } from './SavedAccounts';
import type { TokenWords } from './tokenWords';

type CheckParams = {
  readonly key: ConnectKey;
};

type SaveParams<P extends ConnectProof> = CheckParams & {
  readonly proof: P;
};

type PickParams = {
  readonly credential: IntegrationCredential;
};

type FieldsParams = {
  readonly isLocked: boolean;
  readonly isSaved: boolean;
  readonly onEnter: () => void;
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
  readonly owner: TokenOwner;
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
  readonly picture?: ReactNode;
  readonly fieldsKey?: string;
  readonly hasFields?: boolean;
  readonly hasSettledFields?: boolean;
  readonly onSettleFields?: () => void;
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
  readonly onPickSaved?: (credential: IntegrationCredential) => Promise<void>;
  readonly onDone: () => void;
  readonly onClose: (() => void) | null;
};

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
  picture = null,
  fieldsKey = '',
  hasFields = true,
  hasSettledFields = hasFields,
  onSettleFields,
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
    hasSettledFields,
    previousAccount: previous?.key ?? null,
    isEmpty: ({ proof }) => isEmpty?.({ proof }) ?? false,
    shouldChoose: ({ proof }) => isChoiceOpen?.({ proof }) ?? false,
    check,
    save,
    onDone,
  });
  const { phase, secret, isLocked } = connect;
  const accounts = useSavedAccounts({ provider: tool, heldId: previous?.credentialId ?? null });
  const isPicking = useRef(false);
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
    onSettleFields?.();
    connect.restart();
  };

  const submit = (): void => {
    if (hasFields) {
      onSettleFields?.();
      connect.submit();
    }
  };

  const pick = async ({ credential }: PickParams): Promise<void> => {
    if (isPicking.current) {
      return;
    }
    isPicking.current = true;
    await onPickSaved?.(credential);
    isPicking.current = false;
    connect.pickSaved({ credentialId: credential.id });
  };

  const isSaved = connect.savedId !== null;
  const field = (
    <KeyField
      words={words}
      phase={phase.kind}
      {...(fieldId === undefined ? {} : { fieldId })}
      fields={fieldsOf?.({ isLocked, isSaved, onEnter: submit }) ?? null}
      secret={secret}
      hasKey={connect.hasKey}
      hasFields={hasFields}
      isSaved={isSaved}
      isLocked={isLocked}
      onType={(value) => connect.type({ value })}
      onPaste={(value) => connect.paste({ value })}
      onSubmit={submit}
    />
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
                void pick({ credential });
              }}
            />
          ) : null,
          isSaved,
          canOpen: pageUrl !== null,
          onOpen: openPage,
          onHave: connect.restart,
        }),
        bringStepOf({
          phase,
          words,
          field,
          picture,
          isSaved,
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
