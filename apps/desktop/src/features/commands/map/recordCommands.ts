import type { AnyVoiceCommand } from '../voiceCommand';
import { RECORD_ADAPTED } from './recordAdapted';
import { recordActionCommand } from './recordActionCommand';
import { RECORD_LAUNCH } from './recordLaunch';
import { RECORD_REFRESH } from './recordRefresh';
import { RECORD_STAR } from './recordStar';

export const RECORD_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  RECORD_STAR,
  RECORD_REFRESH,
  RECORD_ADAPTED,
  RECORD_LAUNCH,
  recordActionCommand({
    actionId: 'record.open',
    verb: 'Open',
    unchanged: 'The issue did not open.',
    phrases: {
      it: ['apri la issue ACME-12', 'mostrami il task del webhook'],
      en: ['open issue ACME-12', 'show me the webhook task'],
      es: ['abre la issue ACME-12'],
      fr: ["ouvre l'issue ACME-12"],
      de: ['öffne das Issue ACME-12'],
    },
  }),
  recordActionCommand({
    actionId: 'record.openSession',
    verb: 'Open the session of',
    unchanged: 'That issue has no session.',
    phrases: {
      it: ['apri la sessione di questa issue', 'vai alla sessione del task'],
      en: ['open the session of this issue', 'go to the session for the task'],
      es: ['abre la sesión de esta issue'],
      fr: ['ouvre la session de cette issue'],
      de: ['öffne die Sitzung dieses Issues'],
    },
  }),
  recordActionCommand({
    actionId: 'record.openInProvider',
    verb: 'Open in its tool',
    unchanged: 'The issue did not open in its tool.',
    phrases: {
      it: ['apri la issue nel suo strumento', 'apri il task sul sito'],
      en: ['open the issue in its tool', 'open the task on the web'],
      es: ['abre la issue en su herramienta'],
      fr: ["ouvre l'issue dans son outil"],
      de: ['öffne das Issue in seinem Tool'],
    },
  }),
];
