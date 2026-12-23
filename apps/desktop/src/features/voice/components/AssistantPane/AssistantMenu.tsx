import { useEffect } from 'react';
import { ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useNow } from '../../../../shared/hooks/useNow';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { talkingAboutOf } from '../../thread/talkingAboutOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

const LABEL = 'More actions';
const WIDTH_KEYS: ReadonlySet<string> = new Set(['dock.maximize', 'dock.restore']);

export const AssistantMenu = () => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const thread = useAppStore((state) => state.voiceThread);
  const loadedFor = thread?.workspaceId ?? null;
  const now = useNow(60_000);

  useEffect(() => {
    if (workspaceId === null || loadedFor === workspaceId) {
      return;
    }
    void useAppStore.getState().loadVoiceThread({ workspaceId });
  }, [workspaceId, loadedFor]);

  const hasTopic = talkingAboutOf({ thread, workspaceId, now }) !== null;

  return (
    <ObjectOverflowMenu
      label={LABEL}
      target={{ kind: 'voice', facts: { workspaceId, hasTopic } }}
      omitPanel={WIDTH_KEYS}
      trigger={<CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />}
    />
  );
};
