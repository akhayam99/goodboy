import { useEffect } from 'react';
import {
  AnchoredPopover,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuList,
  MenuTriggerButton,
  useDockPanelMenuClaim,
  useDropdown,
  type MenuEntry,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useNow } from '../../../../shared/hooks/useNow';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { talkingAboutOf } from '../../thread/talkingAboutOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

const LABEL = 'More actions';
const TOPIC_KEY = 'voice-topic-clear';
const CLEAR_KEY = 'voice-turns-clear';
const WIDTH_KEYS: ReadonlySet<string> = new Set(['dock.maximize', 'dock.restore']);

export const AssistantMenu = () => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const thread = useAppStore((state) => state.voiceThread);
  const loadedFor = thread?.workspaceId ?? null;
  const { run } = usePendingAction({ workspaceId });
  const now = useNow(60_000);
  const panelEntries = useDockPanelMenuClaim();
  const dropdown = useDropdown({
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 120,
    expectedWidth: 240,
  });

  useEffect(() => {
    if (workspaceId === null || loadedFor === workspaceId) {
      return;
    }
    void useAppStore.getState().loadVoiceThread({ workspaceId });
  }, [workspaceId, loadedFor]);

  const hasTopic = talkingAboutOf({ thread, workspaceId, now }) !== null;
  const entries: ReadonlyArray<MenuEntry> = [
    ...(workspaceId === null || !hasTopic
      ? []
      : [
          {
            kind: 'item',
            key: 'voice.newTopic',
            label: 'New topic',
            onSelect: () =>
              void run({
                key: TOPIC_KEY,
                failureTitle: "Couldn't start a new topic",
                task: () => useAppStore.getState().startVoiceTopic({ workspaceId }),
              }),
          } satisfies MenuEntry,
        ]),
    ...(workspaceId === null
      ? []
      : [
          {
            kind: 'item',
            key: 'voice.clear',
            label: NAMES.clearConversation,
            isDestructive: true,
            confirm: {
              title: NAMES.clearConversation,
              description: 'Deletes every phrase of this workspace.',
              confirmLabel: NAMES.clearConversation,
              role: 'danger',
            },
            onSelect: () =>
              void run({
                key: CLEAR_KEY,
                failureTitle: "Couldn't clear the conversation",
                task: () => useAppStore.getState().clearVoiceTurns({ workspaceId }),
              }),
          } satisfies MenuEntry,
        ]),
    ...panelEntries.filter((entry) => !WIDTH_KEYS.has(entry.key)),
  ];

  const closeToTrigger = () => {
    dropdown.close();
    dropdown.containerRef.current?.querySelector<HTMLElement>('button')?.focus();
  };

  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <MenuTriggerButton
          label={LABEL}
          isOpen={dropdown.open}
          onClick={(event) => {
            event.stopPropagation();
            dropdown.toggle();
          }}
        >
          <CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />
        </MenuTriggerButton>
      }
    >
      <MenuList label={LABEL} entries={entries} onClose={closeToTrigger} />
    </AnchoredPopover>
  );
};
