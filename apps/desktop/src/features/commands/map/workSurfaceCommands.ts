import { PROJECT_DETACH_EVENT } from '../../actions/kinds/project';
import type { AnyVoiceCommand } from '../voiceCommand';
import { planPartCommand } from './planPartCommand';
import { projectCommand } from './projectCommand';

export const WORK_SURFACE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  planPartCommand({
    actionId: 'planPart.open',
    verb: 'Open',
    unchanged: 'The part did not open.',
    phrases: {
      it: ['apri la parte due del piano', 'mostrami la terza parte del piano'],
      en: ['open part two of the plan', 'show me the third part of the plan'],
      es: ['abre la parte dos del plan'],
      fr: ['ouvre la partie deux du plan'],
      de: ['öffne Teil zwei des Plans'],
    },
  }),
  planPartCommand({
    actionId: 'planPart.agent',
    verb: 'Open the agent of',
    unchanged: 'That part has no agent yet.',
    phrases: {
      it: ["apri l'agente della parte due", 'chi sta facendo la parte tre del piano'],
      en: ['open the agent of part two', 'open the agent working on part three'],
      es: ['abre el agente de la parte dos'],
      fr: ["ouvre l'agent de la partie deux"],
      de: ['öffne den Agenten von Teil zwei'],
    },
  }),
  projectCommand({
    id: 'project.newBranch',
    verb: 'Open the new branch field for',
    eventOf: ({ facts }) => ({ name: facts.newBranchEvent }),
    phrases: {
      it: ['nuovo branch in payments-api', 'crea un altro branch nel progetto'],
      en: ['new branch in payments-api', 'add another branch to the project'],
      es: ['nueva rama en payments-api'],
      fr: ['nouvelle branche dans payments-api'],
      de: ['neuer Branch in payments-api'],
    },
  }),
  projectCommand({
    id: 'project.detach',
    verb: 'Open the remove check for',
    eventOf: ({ facts }) => ({
      name: PROJECT_DETACH_EVENT,
      detail: { projectKey: facts.projectKey },
    }),
    phrases: {
      it: ['togli payments-api dalla sessione', 'stacca il progetto dalla sessione'],
      en: ['remove payments-api from the session', 'detach the project from this session'],
      es: ['quita payments-api de la sesión'],
      fr: ['retire payments-api de la session'],
      de: ['entferne payments-api aus der Sitzung'],
    },
  }),
];
