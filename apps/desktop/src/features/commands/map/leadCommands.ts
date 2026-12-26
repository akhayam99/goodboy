import type { AnyVoiceCommand } from '../voiceCommand';
import { AGENT_CONTINUE } from './agentContinue';
import { AGENT_MESSAGE } from './agentMessage';
import { AGENT_MODEL } from './agentModel';
import { AGENT_RENAME } from './agentRename';
import { questionActionCommand } from './questionActionCommand';
import { agentActionCommand } from './agentActionCommand';
import { LEAD_ALLOW } from './leadAllow';
import { LEAD_ANSWER } from './leadAnswer';
import { LEAD_CONTINUE } from './leadContinue';
import { LEAD_DENY } from './leadDeny';
import { LEAD_RAISE_BUDGET } from './leadRaiseBudget';
import { LEAD_SEND } from './leadSend';
import { PROJECT_ASK_DISCARD } from './projectAskDiscard';
import { LEAD_STOP } from './leadStop';
import { PLAN_APPROVE } from './planApprove';
import { PLAN_REQUEST_CHANGES } from './planRequestChanges';

export const LEAD_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  LEAD_SEND,
  PROJECT_ASK_DISCARD,
  LEAD_ANSWER,
  LEAD_ALLOW,
  LEAD_DENY,
  LEAD_STOP,
  LEAD_CONTINUE,
  LEAD_RAISE_BUDGET,
  PLAN_APPROVE,
  PLAN_REQUEST_CHANGES,
  agentActionCommand({
    actionId: 'agent.moveToAuto',
    verb: 'Hand over to the Lead',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ["passa l'agente al Lead", 'dai questo lavoro al Lead'],
      en: ['hand the agent over to the lead', 'give this work to the lead'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.open',
    verb: 'Open',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ["apri il transcript dell'implementer", 'apri il reviewer', "mostrami l'altro Lead"],
      en: ['open the implementer transcript', 'open the reviewer', 'show me the other lead'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.stop',
    restoredText: 'Agent resumed',
    verb: 'Stop',
    effect: 'write',
    risk: 'act',
    undo: { inverse: 'agent.continue' },
    hasInverse: true,
    phrases: {
      it: ['ferma il reviewer', "stoppa l'implementer"],
      en: ['stop the reviewer', 'stop the implementer'],
    },
  }),
  AGENT_CONTINUE,
  AGENT_MESSAGE,
  AGENT_MODEL,
  AGENT_RENAME,
  questionActionCommand({
    actionId: 'question.open',
    verb: 'Open the question',
    phrases: {
      it: ['apri la domanda', 'fammi vedere la domanda'],
      en: ['open the question', 'show me the question'],
    },
  }),
  questionActionCommand({
    actionId: 'question.openAsker',
    verb: 'Open the agent that asked',
    phrases: {
      it: ["apri l'agente che ha chiesto", 'chi ha fatto la domanda'],
      en: ['open the agent that asked', 'who asked the question'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.changes',
    verb: 'Show the changes of',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['mostra le modifiche del reviewer', 'cosa ha cambiato'],
      en: ['show what the reviewer changed', 'show the agent changes'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.close',
    restoredText: 'Agent reopened',
    verb: 'Close',
    effect: 'write',
    undo: 'toast',
    phrases: {
      it: ["chiudi l'agente", 'segna finito il reviewer'],
      en: ['close the agent', 'mark the reviewer done'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.reopen',
    verb: 'Reopen',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ["riapri l'agente", 'riapri il reviewer'],
      en: ['reopen the agent', 'reopen the reviewer'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.delete',
    keptNoun: 'deletion',
    verb: 'Delete',
    effect: 'delete',
    undo: 'none',
    phrases: {
      it: ["elimina l'agente", 'cancella il reviewer'],
      en: ['delete the agent', 'remove the reviewer'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.detachFromAuto',
    verb: 'Take over from the Lead',
    effect: 'write',
    undo: 'none',
    phrases: {
      it: ['prendi il controllo del reviewer dal Lead', 'togli il reviewer al Lead'],
      en: ['take the reviewer over from the lead', 'detach the agent from the lead'],
    },
  }),
  agentActionCommand({
    actionId: 'agent.markAutoFinished',
    restoredText: 'Lead reopened',
    verb: 'Mark the Lead finished for',
    effect: 'write',
    undo: 'toast',
    phrases: {
      it: ['segna il Lead come finito', 'il Lead ha finito'],
      en: ['mark the lead finished', 'the lead is done'],
    },
  }),
];
