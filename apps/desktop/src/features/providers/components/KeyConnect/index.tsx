import { useEffect, useRef, useState } from 'react';
import { ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { KEY_STORAGE_NOTE } from '../../../../shared/copy/storageNotes';
import { useAppStore } from '../../../../store';
import { ConnectFrame } from '../../../connect/ConnectFrame';
import { ConnectSecretField } from '../../../connect/ConnectFrame/ConnectSecretField';
import { OpenPageButton } from '../../../connect/TokenConnect/OpenPageButton';
import type { ConnectStep } from '../../../connect/connectStep';
import { openLink } from '../../../open/openLink';
import { KEY_PAGES } from '../../keyPages';
import { PROVIDER_LABEL } from '../../providerLabel';
import { InlineTerminal } from '../InlineTerminal';
import { installStepOf } from '../ProviderConnect/installStepOf';
import { useAgentFacts } from '../ProviderConnect/useAgentFacts';

const TYPING_REST_MS = 500;
const SHORTEST_KEY = 16;

type Phase = 'field' | 'checking' | 'refused' | 'saved';

type Props = {
  readonly providerId: ProviderId;
  readonly hasHead?: boolean;
  readonly onDone: () => void;
};

type SaveParams = {
  readonly key: string;
};

export const KeyConnect = ({ providerId, hasHead = true, onDone }: Props) => {
  const connectProvider = useAppStore((state) => state.connectProvider);
  const cancelProviderConnect = useAppStore((state) => state.cancelProviderConnect);
  const updateProviderCli = useAppStore((state) => state.updateProviderCli);
  const refreshProviders = useAppStore((state) => state.refreshProviders);
  const createCredential = useAppStore((state) => state.createCredential);
  const facts = useAgentFacts({ providerId });
  const [phase, setPhase] = useState<Phase>('field');
  const [value, setValue] = useState('');
  const label = PROVIDER_LABEL[providerId];
  const page = KEY_PAGES[providerId] ?? null;

  const save = async ({ key }: SaveParams): Promise<void> => {
    const trimmed = key.trim();
    if (trimmed === '' || phase === 'checking') {
      return;
    }
    setValue(trimmed);
    setPhase('checking');
    try {
      await createCredential(providerId, '', trimmed);
    } catch {
      setPhase('refused');
      return;
    }
    setValue('');
    setPhase('saved');
    await Promise.allSettled([refreshProviders({ isFresh: true })]);
    onDone();
  };

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (phase !== 'field' || value.trim().length < SHORTEST_KEY) {
      return;
    }
    const timer = window.setTimeout(() => void saveRef.current({ key: value }), TYPING_REST_MS);
    return () => window.clearTimeout(timer);
  }, [phase, value]);

  const install = installStepOf({
    facts: { ...facts, label: 'OpenCode' },
    why: 'Your key runs through it.',
    terminal:
      facts.connect.runId === null ? null : (
        <InlineTerminal runId={facts.connect.runId} isActive heightClass="h-44" />
      ),
    onRun: () => void connectProvider({ providerId, step: 'install' }),
    onCancel: () => void cancelProviderConnect(providerId),
    onUpdate: () => void updateProviderCli(providerId),
    onCheck: () => void refreshProviders({ isFresh: true }),
  });
  const isInstalled = install.status === 'done';

  const pasteStep = (): ConnectStep => {
    const id = 'key';
    if (!isInstalled) {
      return { id, status: 'later', title: 'Paste your key' };
    }
    if (phase === 'saved') {
      return { id, status: 'done', title: 'Your key is saved' };
    }
    return {
      id,
      status: phase === 'checking' ? 'working' : phase === 'refused' ? 'broken' : 'current',
      title:
        phase === 'checking'
          ? `Checking it with ${label}`
          : phase === 'refused'
            ? `${label} didn't take this key`
            : 'Paste your key',
      help:
        phase === 'refused'
          ? 'Nothing is saved. Check the key and the network, then paste it again.'
          : `Checked as soon as it lands. ${KEY_STORAGE_NOTE}`,
      end:
        page === null ? null : (
          <OpenPageButton
            isAgain
            label={`Open ${label}`}
            onOpen={() => openLink({ url: page.url, sessionId: null, place: 'outside' })}
          />
        ),
      body: (
        <ConnectSecretField
          label="key"
          value={value}
          isChecking={phase === 'checking'}
          isInvalid={phase === 'refused'}
          shouldFocus={phase === 'field'}
          canPaste
          onType={(next) => {
            setValue(next);
            setPhase('field');
          }}
          onPaste={(text) => void save({ key: text })}
        />
      ),
    };
  };

  return (
    <ConnectFrame
      label={label}
      glyph={<ProviderGlyph id={providerId} size={ICON_SIZE.hero} />}
      hasHead={hasHead}
      onPasteText={
        isInstalled && phase !== 'saved' ? (text) => void save({ key: text }) : undefined
      }
      steps={[
        install,
        pasteStep(),
        phase === 'saved'
          ? { id: 'ready', status: 'done', title: 'Ready to work' }
          : { id: 'ready', status: 'later', title: 'You pay for what you use' },
      ]}
    />
  );
};
