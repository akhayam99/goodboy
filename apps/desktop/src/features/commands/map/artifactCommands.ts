import type { AnyVoiceCommand } from '../voiceCommand';
import { artifactActionCommand } from './artifactActionCommand';
import { artifactGenerationCommand } from './artifactGenerationCommand';

export const ARTIFACT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  artifactActionCommand({
    actionId: 'artifact.open',
    verb: 'Open',
    effect: 'navigate',
    phrases: {
      it: ['apri il report sui webhook', 'apri il documento'],
      en: ['open the webhook report', 'open that document'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.openAgent',
    verb: 'Open the agent that wrote',
    effect: 'navigate',
    phrases: {
      it: ["apri l'agente che ha scritto il report"],
      en: ['open the agent that wrote the report'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.edit',
    verb: 'Edit',
    effect: 'navigate',
    phrases: {
      it: ['modifica il report sui webhook'],
      en: ['edit the webhook report'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.regenerate',
    verb: 'Write again',
    effect: 'navigate',
    phrases: {
      it: ['riscrivi il report sui webhook'],
      en: ['write the webhook report again'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.runPlan',
    verb: 'Run the plan',
    effect: 'spend',
    risk: 'confirm',
    unchanged: 'The plan did not start.',
    phrases: {
      it: ['esegui il piano dei webhook', 'avvia il piano salvato'],
      en: ['run the webhook plan', 'start the saved plan'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.runAgain',
    verb: 'Run again',
    effect: 'spend',
    risk: 'confirm',
    unchanged: 'The plan did not start.',
    phrases: {
      it: ['esegui di nuovo il piano dei webhook'],
      en: ['run the webhook plan again'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.newVariant',
    verb: 'Start a new variant of',
    effect: 'spend',
    risk: 'confirm',
    phrases: {
      it: ['fai una nuova variante del wireframe'],
      en: ['start a new variant of the wireframe'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.restore',
    verb: 'Restore',
    effect: 'write',
    risk: 'act',
    phrases: {
      it: ['ripristina il report cancellato'],
      en: ['restore the deleted report'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.delete',
    verb: 'Delete',
    effect: 'delete',
    risk: 'confirm',
    undo: 'toast',
    restoredText: 'Document restored',
    phrases: {
      it: ['cancella il report sui webhook', 'elimina il documento'],
      en: ['delete the webhook report', 'delete that document'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.deletePermanently',
    verb: 'Delete for good',
    effect: 'delete',
    risk: 'confirm',
    phrases: {
      it: ['cancella per sempre il report'],
      en: ['delete the report for good'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.saveSource',
    verb: 'Save a copy of',
    effect: 'write',
    risk: 'act',
    phrases: {
      it: ['salva una copia del report'],
      en: ['save a copy of the report'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.openInBrowser',
    verb: 'Open in the browser',
    effect: 'navigate',
    phrases: {
      it: ['apri il report nel browser'],
      en: ['open the report in the browser'],
    },
  }),
  artifactActionCommand({
    actionId: 'artifact.showInFinder',
    verb: 'Show the file of',
    effect: 'navigate',
    phrases: {
      it: ['mostra il file del report'],
      en: ['show the file of the report'],
    },
  }),
  artifactGenerationCommand({
    actionId: 'artifact.stop',
    verb: 'Stop writing',
    risk: 'act',
    isPicked: ({ generation }) => generation.canStop,
    phrases: {
      it: ['ferma il documento in scrittura'],
      en: ['stop the document being written'],
    },
  }),
  artifactGenerationCommand({
    actionId: 'artifact.retry',
    verb: 'Retry',
    risk: 'confirm',
    isPicked: ({ generation }) => generation.state === 'unproduced',
    phrases: {
      it: ['riprova il documento non scritto'],
      en: ['retry the document that was not written'],
    },
  }),
];
