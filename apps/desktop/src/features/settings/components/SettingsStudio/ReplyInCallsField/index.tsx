import { Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { hasReplyVoiceOf } from '../../../../voice/reply/hasReplyVoiceOf';
import { isReplyInCallsOn } from '../../../../voice/reply/isReplyInCallsOn';
import { isReplyVoiceOn } from '../../../../voice/reply/isReplyVoiceOn';
import { REPLY_IN_CALLS_ROW } from '../../../replyInCallsRow';
import { SettingRow } from '../SettingRow';

export const ReplyInCallsField = () => {
  const isShown = useAppStore((state) => hasReplyVoiceOf({ state }) && isReplyVoiceOn({ state }));
  const isOn = useAppStore((state) => isReplyInCallsOn({ state }));
  if (!isShown) {
    return null;
  }
  const { key, label, help } = REPLY_IN_CALLS_ROW;
  return (
    <SettingRow label={label} rowKey={key} help={help}>
      <Switch
        ariaLabel={label}
        checked={isOn}
        onChange={(isNext) => {
          void useAppStore.getState().setReplyInCalls({ isOn: isNext });
        }}
      />
    </SettingRow>
  );
};
