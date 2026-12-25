import type { ComponentType } from 'react';
import { VoiceAssistantScene } from './VoiceAssistantScene';
import { VoiceCardScene } from './VoiceCardScene';
import { VOICE_CARD_VIEWS } from './voiceCardViews';

export const VOICE_CARD_SCENES = {
  'voice-card-listening': () => <VoiceCardScene view={VOICE_CARD_VIEWS.listening} theme="light" />,
  'voice-card-listening-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.listening} theme="dark" />
  ),
  'voice-card-live': () => <VoiceCardScene view={VOICE_CARD_VIEWS.live} theme="light" />,
  'voice-card-live-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.live} theme="dark" />,
  'voice-card-working': () => <VoiceCardScene view={VOICE_CARD_VIEWS.working} theme="light" />,
  'voice-card-working-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.working} theme="dark" />,
  'voice-card-question': () => <VoiceCardScene view={VOICE_CARD_VIEWS.question} theme="light" />,
  'voice-card-question-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.question} theme="dark" />
  ),
  'voice-card-confirm': () => <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="light" />,
  'voice-card-confirm-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="dark" />,
  'voice-card-steps': () => <VoiceCardScene view={VOICE_CARD_VIEWS.steps} theme="light" />,
  'voice-card-steps-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.steps} theme="dark" />,
  'voice-card-steps-running': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.stepsRunning} theme="light" />
  ),
  'voice-card-steps-running-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.stepsRunning} theme="dark" />
  ),
  'voice-card-doing': () => <VoiceCardScene view={VOICE_CARD_VIEWS.doing} theme="light" />,
  'voice-card-doing-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.doing} theme="dark" />,
  'voice-card-confirm-spoken': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="light" talk="spoken" />
  ),
  'voice-card-confirm-spoken-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="dark" talk="spoken" />
  ),
  'voice-card-confirm-refused': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="light" talk="refused" />
  ),
  'voice-card-confirm-refused-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.confirm} theme="dark" talk="refused" />
  ),
  'voice-card-question-spoken': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.question} theme="light" talk="spoken" />
  ),
  'voice-card-question-spoken-dark': () => (
    <VoiceCardScene view={VOICE_CARD_VIEWS.question} theme="dark" talk="spoken" />
  ),
  'voice-card-done': () => <VoiceCardScene view={VOICE_CARD_VIEWS.done} theme="light" />,
  'voice-card-done-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.done} theme="dark" />,
  'voice-card-answer': () => <VoiceCardScene view={VOICE_CARD_VIEWS.answer} theme="light" />,
  'voice-card-answer-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.answer} theme="dark" />,
  'voice-card-failed': () => <VoiceCardScene view={VOICE_CARD_VIEWS.failed} theme="light" />,
  'voice-card-failed-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.failed} theme="dark" />,
  'voice-card-unheard': () => <VoiceCardScene view={VOICE_CARD_VIEWS.unheard} theme="light" />,
  'voice-card-unheard-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.unheard} theme="dark" />,
  'voice-card-notice': () => <VoiceCardScene view={VOICE_CARD_VIEWS.notice} theme="light" />,
  'voice-card-notice-dark': () => <VoiceCardScene view={VOICE_CARD_VIEWS.notice} theme="dark" />,
  'voice-working-row': () => <VoiceAssistantScene variant="working" theme="light" />,
  'voice-working-row-dark': () => <VoiceAssistantScene variant="working" theme="dark" />,
  'voice-box-picker': () => <VoiceAssistantScene variant="empty" theme="light" />,
  'voice-box-picker-dark': () => <VoiceAssistantScene variant="empty" theme="dark" />,
} satisfies Readonly<Record<string, ComponentType>>;
