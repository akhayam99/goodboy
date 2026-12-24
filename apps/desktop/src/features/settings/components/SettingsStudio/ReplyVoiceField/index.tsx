import { useMemo } from 'react';
import { Button, Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { isReplyVoiceOn } from '../../../../voice/reply/isReplyVoiceOn';
import { replyVoiceRowOf, type ReplyVoiceAction } from '../../../../voice/reply/replyVoiceRowOf';
import { replyVoicesOfferedOf } from '../../../../voice/reply/replyVoicesOfferedOf';
import { writtenRepliesLineOf } from '../../../../voice/reply/writtenRepliesLineOf';
import { REPLY_VOICE_ROW } from '../../../replyVoiceRow';
import { SettingRow } from '../SettingRow';
import { SilentReplyLine } from './SilentReplyLine';

const ACTION_LABELS = {
  cancel: 'Cancel download',
  retry: 'Retry download',
  download: 'Download voice',
  remove: 'Remove voice',
} as const satisfies Readonly<Record<ReplyVoiceAction, string>>;

type ActionParams = {
  readonly action: ReplyVoiceAction;
};

const runAction = ({ action }: ActionParams): void => {
  const state = useAppStore.getState();
  if (action === 'cancel') {
    void state.cancelReplyVoices();
    return;
  }
  if (action === 'remove') {
    void state.removeReplyVoices();
    return;
  }
  void state.downloadReplyVoices();
};

export const ReplyVoiceField = () => {
  const voices = useAppStore((state) => state.voiceReplyVoices);
  const spoken = useAppStore((state) => state.voiceLanguage.spoken);
  const choice = useAppStore((state) => state.voiceLanguage.choice);
  const isOn = useAppStore((state) => isReplyVoiceOn({ state }));
  const row = useMemo(
    () => replyVoiceRowOf({ voices: replyVoicesOfferedOf({ voices, spoken }), isOn }),
    [voices, spoken, isOn],
  );
  if (row === null) {
    return null;
  }
  const { action } = row;
  const written = writtenRepliesLineOf({ voices, spoken, choice });
  return (
    <SettingRow
      label={NAMES.replyVoice}
      rowKey={REPLY_VOICE_ROW}
      help={
        <span className="flex flex-col">
          <span role="status" className={row.isProblem ? 'text-foreground' : ''}>
            {row.line}
          </span>
          {written === null ? null : <span>{written}</span>}
          {isOn ? <SilentReplyLine /> : null}
        </span>
      }
    >
      <div className="flex items-center gap-default">
        {action === null ? null : (
          <Button size="sm" variant="secondary" onClick={() => runAction({ action })}>
            {ACTION_LABELS[action]}
          </Button>
        )}
        <Switch
          ariaLabel={NAMES.replyVoice}
          checked={isOn}
          onChange={(isNext) => {
            void useAppStore.getState().setReplyVoice({ isOn: isNext });
          }}
        />
      </div>
    </SettingRow>
  );
};
