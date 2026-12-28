import type { ComponentType } from 'react';
import { ReplyInCallsScene } from './ReplyInCallsScene';
import { REPLY_NOTES } from './replyNotes';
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
  'reply-voice-row-calls': () => <ReplyVoiceRowScene seed="calls" theme="light" />,
  'reply-voice-row-calls-dark': () => <ReplyVoiceRowScene seed="calls" theme="dark" />,
  'reply-voice-call-silent': () => <ReplyInCallsScene note={REPLY_NOTES.silent} theme="light" />,
  'reply-voice-call-silent-dark': () => (
    <ReplyInCallsScene note={REPLY_NOTES.silent} theme="dark" />
  ),
  'reply-voice-call-recording': () => (
    <ReplyInCallsScene note={REPLY_NOTES.recording} theme="light" />
  ),
  'reply-voice-call-recording-dark': () => (
    <ReplyInCallsScene note={REPLY_NOTES.recording} theme="dark" />
  ),
  'reply-voice-call-question': () => (
    <ReplyInCallsScene note={REPLY_NOTES.question} theme="light" />
  ),
  'reply-voice-call-question-dark': () => (
    <ReplyInCallsScene note={REPLY_NOTES.question} theme="dark" />
  ),
  'reply-voice-call-heard': () => <ReplyInCallsScene note={REPLY_NOTES.heard} theme="light" />,
  'reply-voice-call-heard-dark': () => <ReplyInCallsScene note={REPLY_NOTES.heard} theme="dark" />,
  'reply-voice-call-speakers': () => (
    <ReplyInCallsScene note={REPLY_NOTES.speakers} theme="light" />
  ),
  'reply-voice-call-speakers-dark': () => (
    <ReplyInCallsScene note={REPLY_NOTES.speakers} theme="dark" />
  ),
  'reply-voice-head-on': () => <ReplyVoiceHeadScene isOn theme="light" />,
  'reply-voice-head-on-dark': () => <ReplyVoiceHeadScene isOn theme="dark" />,
  'reply-voice-head-off': () => <ReplyVoiceHeadScene isOn={false} theme="light" />,
  'reply-voice-head-off-dark': () => <ReplyVoiceHeadScene isOn={false} theme="dark" />,
} satisfies Readonly<Record<string, ComponentType>>;
