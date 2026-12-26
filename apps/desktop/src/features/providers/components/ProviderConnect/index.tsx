import { useEffect, useRef, useState } from 'react';
import { PROVIDER_CONNECT_CAPABILITIES } from '@goodboy/core/providers';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAppStore } from '../../../../store';
import { ConnectFrame } from '../../../connect/ConnectFrame';
import { openLink } from '../../../open/openLink';
import { PROVIDER_LABEL } from '../../providerLabel';
import { InlineTerminal } from '../InlineTerminal';
import { EscapeHatch } from './EscapeHatch';
import { installStepOf } from './installStepOf';
import { readyStepOf } from './readyStepOf';
import { signInStepOf } from './signInStepOf';
import { useAgentFacts } from './useAgentFacts';
import { AUTH_LINK_REVEAL_MS, useDelayedReveal } from './useDelayedReveal';

const PROOF_SHOWN_MS = 1_500;

type Props = {
  readonly providerId: ProviderId;
  readonly autoStart?: boolean;
  readonly hasHead?: boolean;
  readonly isFlat?: boolean;
  readonly onDone: () => void;
  readonly onClose?: (() => void) | null;
};

export const ProviderConnect = ({
  providerId,
  autoStart = false,
  hasHead = true,
  isFlat = false,
  onDone,
  onClose = null,
}: Props) => {
  const connectProvider = useAppStore((state) => state.connectProvider);
  const cancelProviderConnect = useAppStore((state) => state.cancelProviderConnect);
  const dismissProviderConnect = useAppStore((state) => state.dismissProviderConnect);
  const updateProviderCli = useAppStore((state) => state.updateProviderCli);
  const refreshProviders = useAppStore((state) => state.refreshProviders);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const facts = useAgentFacts({ providerId });
  const { connect, proof } = facts;
  const capability = PROVIDER_CONNECT_CAPABILITIES[providerId];
  const isManual = capability.tier === 'manual';
  const startedRef = useRef<ProviderId | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const canStart = facts.install.kind === 'ready';
  useEffect(() => {
    if (!autoStart || !canStart || isManual || startedRef.current === providerId) {
      return;
    }
    if (connect.phase !== 'idle' && connect.phase !== 'cancelled') {
      return;
    }
    startedRef.current = providerId;
    void connectProvider({ providerId, step: 'login' });
  }, [autoStart, canStart, connect.phase, connectProvider, isManual, providerId]);

  const isProven = connect.phase === 'success' && proof.canWork;
  useEffect(() => {
    if (!isProven) {
      return;
    }
    const timer = window.setTimeout(() => {
      dismissProviderConnect(providerId);
      onDoneRef.current();
    }, PROOF_SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [dismissProviderConnect, isProven, providerId]);

  const { authUrl, runId, command, step } = connect;
  const isPageButtonShown = useDelayedReveal({
    isActive:
      authUrl !== null &&
      (connect.phase === 'handoff' ||
        connect.phase === 'waiting-long' ||
        connect.phase === 'fallback-offered'),
    delayMs: AUTH_LINK_REVEAL_MS,
  });

  if (isManual) {
    return <p className="max-w-prose text-meta text-muted-foreground">{capability.manualReason}</p>;
  }

  const signInAgent = () => void connectProvider({ providerId, step: 'login' });
  const installAgent = () => void connectProvider({ providerId, step: 'install' });
  const cancel = () => void cancelProviderConnect(providerId);
  const check = () => {
    if (connect.brokenPath !== null) {
      dismissProviderConnect(providerId);
    }
    void refreshProviders({ isFresh: true });
  };
  const useAnyway = () => {
    dismissProviderConnect(providerId);
    onDone();
  };
  const isInstalled =
    facts.install.kind === 'ready' &&
    (step !== 'install' || connect.phase === 'idle' || connect.phase === 'cancelled');
  const isSignInStarted = step === 'login';
  const terminal =
    runId === null ? null : <InlineTerminal runId={runId} isActive heightClass="h-44" />;
  const signIn = signInStepOf({
    facts,
    isInstalled: isInstalled || isSignInStarted,
    isPageButtonShown,
    terminal,
    escape: (
      <div className="flex min-w-0 flex-col gap-tight">
        {command === null || step === null ? null : (
          <EscapeHatch command={command} providerId={providerId} action={step} />
        )}
        {runId === null ? null : (
          <Button
            size="xs"
            variant="quiet"
            className="self-start"
            aria-expanded={isTerminalOpen}
            onClick={() => setIsTerminalOpen((isOpen) => !isOpen)}
          >
            {isTerminalOpen ? 'Hide output' : 'Show output'}
          </Button>
        )}
        {isTerminalOpen ? terminal : null}
      </div>
    ),
    onSignIn: signInAgent,
    onCancel: cancel,
    onOpenPage: () => {
      if (authUrl !== null) {
        openLink({ url: authUrl, sessionId: null, place: 'outside' });
      }
    },
  });

  return (
    <ConnectFrame
      label={PROVIDER_LABEL[providerId]}
      glyph={<ProviderGlyph id={providerId} size={ICON_SIZE.hero} />}
      hasHead={hasHead}
      isFlat={isFlat}
      onClose={onClose}
      steps={[
        installStepOf({
          facts: isSignInStarted ? { ...facts, install: { kind: 'ready' } } : facts,
          terminal,
          onRun: installAgent,
          onCancel: cancel,
          onUpdate: () => void updateProviderCli(providerId),
          onCheck: check,
        }),
        signIn,
        readyStepOf({
          facts,
          isReached: signIn.status === 'done',
          onUseAnyway: useAnyway,
          onSignIn: signInAgent,
          onCheck: check,
        }),
      ]}
    />
  );
};
