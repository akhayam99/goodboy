import type { ComponentType } from 'react';
import { TranscriptSceneHost } from '../../u25/TranscriptSceneHost';
import { LEAD_TRANSCRIPT_EVENTS } from './leadTranscriptEvents';

const NARROW_PX = 560;
const WIDE_PX = 1100;

export const LEAD_TRANSCRIPT_SCENES = {
  'lead-transcript-narrow-light': () => (
    <TranscriptSceneHost events={LEAD_TRANSCRIPT_EVENTS} width={NARROW_PX} theme="light" />
  ),
  'lead-transcript-narrow-dark': () => (
    <TranscriptSceneHost events={LEAD_TRANSCRIPT_EVENTS} width={NARROW_PX} theme="dark" />
  ),
  'lead-transcript-wide-light': () => (
    <TranscriptSceneHost events={LEAD_TRANSCRIPT_EVENTS} width={WIDE_PX} theme="light" />
  ),
  'lead-transcript-wide-dark': () => (
    <TranscriptSceneHost events={LEAD_TRANSCRIPT_EVENTS} width={WIDE_PX} theme="dark" />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
