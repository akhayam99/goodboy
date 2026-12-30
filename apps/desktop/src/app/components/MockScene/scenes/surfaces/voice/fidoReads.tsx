import type { ComponentType } from 'react';
import { FidoReadsCardScene } from './FidoReadsCardScene';
import { FidoReadsScene } from './FidoReadsScene';

export const VOICE_FIDO_READS_SCENES = {
  'fido-reads-off': () => <FidoReadsScene variant="off" />,
  'fido-reads-off-long': () => <FidoReadsScene variant="off-long" />,
  'fido-reads-new-provider': () => <FidoReadsScene variant="new-provider" />,
  'fido-reads-no-provider': () => <FidoReadsScene variant="no-provider" />,
  'fido-reads-slow': () => <FidoReadsScene variant="slow" />,
  'fido-reads-failed': () => <FidoReadsScene variant="failed" />,
  'fido-reads-answer': () => <FidoReadsScene variant="answer" />,
  'fido-reads-answer-long': () => <FidoReadsScene variant="answer-long" />,
  'fido-reads-card': FidoReadsCardScene,
  'fido-reads-no-report': () => <FidoReadsScene variant="no-report" />,
  'fido-reads-on-after-step': () => <FidoReadsScene variant="on-after-step" />,
  'fido-reads-refused': () => <FidoReadsScene variant="refused" />,
  'fido-reads-same-name': () => <FidoReadsScene variant="same-name" />,
  'fido-reads-slack-off': () => <FidoReadsScene variant="slack-off" />,
  'fido-reads-slack-answer': () => <FidoReadsScene variant="slack-answer" />,
  'fido-reads-slack-answer-long': () => <FidoReadsScene variant="slack-answer-long" />,
  'fido-reads-slack-not-found': () => <FidoReadsScene variant="slack-not-found" />,
  'fido-reads-slack-private': () => <FidoReadsScene variant="slack-private" />,
} satisfies Readonly<Record<string, ComponentType>>;
