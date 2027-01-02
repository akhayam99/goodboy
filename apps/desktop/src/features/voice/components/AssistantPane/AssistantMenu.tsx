import { useEffect } from 'react';
import { ICON_SIZE, useDockPanelMenuClaim } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { hasTopicOf } from '../../thread/hasTopicOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

const LABEL = 'More actions';
const WIDTH_KEYS: ReadonlySet<string> = new Set(['dock.maximize', 'dock.restore']);

export const AssistantMenu = () => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const loadedFor = useAppStore((state) => state.voiceThread?.workspaceId ?? null);
  const hasTopic = useAppStore((state) =>
    hasTopicOf({ thread: state.voiceThread, workspaceId: voiceWorkspaceOf({ state }) }),
  );

  useEffect(() => {
    if (workspaceId === null || loadedFor === workspaceId) {
      return;
    }
    void useAppStore.getState().loadVoiceThread({ workspaceId });
  }, [workspaceId, loadedFor]);

  const hasPanelRows = useDockPanelMenuClaim().some(
    (entry) => entry.kind === 'item' && !WIDTH_KEYS.has(entry.key),
  );

  return (
    <ObjectOverflowMenu
      label={LABEL}
      target={{ kind: 'voice', facts: { workspaceId, hasTopic } }}
      omitPanel={WIDTH_KEYS}
      isVerbWhenLone={!hasPanelRows}
      trigger={<CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />}
    />
  );
};
