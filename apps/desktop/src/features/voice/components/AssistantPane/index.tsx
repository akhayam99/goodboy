import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useToolScope } from '../../../../shared/hooks/useToolScope';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { useAssistantInput } from '../../hooks/useAssistantInput';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { openChoiceOf } from '../../openChoiceOf';
import { AssistantEmpty } from './AssistantEmpty';
import { AssistantInput } from './AssistantInput';
import { AssistantThread } from './AssistantThread';

type Props = {
  readonly onClose: () => void;
};

export const AssistantPane = ({ onClose }: Props) => {
  const input = useAssistantInput();
  const scope = useToolScope({ sessionId: null });
  const plan = useAppStore((state) => state.voicePlan);
  const hasTurns = useAppStore((state) => state.voiceTurnIds.length > 0);
  const isLive = useAppStore((state) => state.voiceMic === 'listening');
  const openChoiceTurnId = useAppStore((state) => {
    const id = state.voiceTurnIds[0];
    const latest = id === undefined ? undefined : state.voiceTurns[id];
    return latest !== undefined && openChoiceOf({ items: latest.items }) !== null
      ? latest.id
      : null;
  });
  useAssistantKeys({ plan, openChoiceTurnId, ports: input.ports });

  const composer = <AssistantInput input={input} />;

  return (
    <DrawerFrame
      isDock
      title={ASSISTANT_NAME}
      icon={CONCEPT_ICONS.voice}
      count={scope}
      onClose={onClose}
      action={<PageGuideButton />}
      dock={composer}
    >
      {hasTurns || isLive ? (
        <AssistantThread ports={input.ports} />
      ) : (
        <AssistantEmpty commands={input.ports.commands} onExample={input.fill} />
      )}
    </DrawerFrame>
  );
};
