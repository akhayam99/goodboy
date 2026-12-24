import type { ComponentType } from 'react';
import { ReplyVoiceHeadScene } from './ReplyVoiceHeadScene';
import { ReplyVoiceRowScene } from './ReplyVoiceRowScene';

export const REPLY_VOICE_SCENES = {
  'reply-voice-row-off': () => <ReplyVoiceRowScene seed="off" theme="light" />,
  'reply-voice-row-off-dark': () => <ReplyVoiceRowScene seed="off" theme="dark" />,
  'reply-voice-row-downloading': () => <ReplyVoiceRowScene seed="downloading" theme="light" />,
  'reply-voice-row-downloading-dark': () => <ReplyVoiceRowScene seed="downloading" theme="dark" />,
  'reply-voice-row-failed': () => <ReplyVoiceRowScene seed="failed" theme="light" />,
  'reply-voice-row-failed-dark': () => <ReplyVoiceRowScene seed="failed" theme="dark" />,
  'reply-voice-row-missing': () => <ReplyVoiceRowScene seed="missing" theme="light" />,
  'reply-voice-row-missing-dark': () => <ReplyVoiceRowScene seed="missing" theme="dark" />,
  'reply-voice-row-ready': () => <ReplyVoiceRowScene seed="ready" theme="light" />,
  'reply-voice-row-ready-dark': () => <ReplyVoiceRowScene seed="ready" theme="dark" />,
  'reply-voice-head-on': () => <ReplyVoiceHeadScene isOn theme="light" />,
  'reply-voice-head-on-dark': () => <ReplyVoiceHeadScene isOn theme="dark" />,
  'reply-voice-head-off': () => <ReplyVoiceHeadScene isOn={false} theme="light" />,
  'reply-voice-head-off-dark': () => <ReplyVoiceHeadScene isOn={false} theme="dark" />,
} satisfies Readonly<Record<string, ComponentType>>;
