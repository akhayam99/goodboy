import type { FastEntry } from '../fastTypes';

export const AGENT_LEAD_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'agent.open',
    phrases: {
      it: ['apri il transcript {agent}', "apri l'agente {agent}"],
      en: ['open the {agent} transcript', 'open the {agent} agent'],
    },
  },
  {
    commandId: 'agent.stop',
    phrases: {
      it: ['ferma {agent}', 'stoppa {agent}'],
      en: ['stop the {agent}'],
      es: ['para {agent}'],
      fr: ['arrête {agent}'],
      de: ['stoppe {agent}'],
    },
  },
  {
    commandId: 'agent.continue',
    phrases: {
      it: ['fai ripartire {agent}', 'riprendi {agent}'],
      en: ['continue the {agent}', 'resume the {agent}'],
    },
  },
  {
    commandId: 'agent.changes',
    phrases: {
      it: ['mostra le modifiche {agent}'],
      en: ['show what the {agent} changed', 'show the {agent} changes'],
    },
  },
  {
    commandId: 'agent.close',
    phrases: {
      it: ['chiudi {agent}'],
      en: ['close the {agent}'],
    },
  },
  {
    commandId: 'agent.reopen',
    phrases: {
      it: ['riapri {agent}'],
      en: ['reopen the {agent}'],
    },
  },
  {
    commandId: 'agent.delete',
    phrases: {
      it: ['elimina {agent}', 'cancella {agent}'],
      en: ['delete the {agent}', 'remove the {agent}'],
    },
  },
  {
    commandId: 'agent.detachFromAuto',
    phrases: {
      it: ['prendi il controllo di {agent}'],
      en: ['take the {agent} over from the lead'],
    },
  },
  {
    commandId: 'agent.rename',
    phrases: {
      it: ['rinomina {agent} in {title}'],
      en: ['rename the {agent} to {title}'],
    },
  },
  {
    commandId: 'agent.message',
    phrases: {
      it: ['dì {agent} di {text}'],
      en: ['tell the {agent} to {text}'],
    },
  },
  {
    commandId: 'agent.model',
    phrases: {
      it: ['passa {agent} a {model}'],
      en: ['switch the {agent} to {model}'],
    },
  },
  {
    commandId: 'lead.send',
    phrases: {
      it: ['dì al lead di {text}', 'scrivi al lead {text}'],
      en: ['tell the lead to {text}', 'tell the lead {text}'],
    },
  },
  {
    commandId: 'lead.continue',
    phrases: {
      it: ['dì al lead di continuare', 'fai continuare il lead'],
      en: ['tell the lead to carry on', 'tell the lead to continue'],
    },
  },
  {
    commandId: 'lead.answer',
    phrases: {
      it: ['rispondi al lead {text}'],
      en: ['answer the lead {text}'],
    },
  },
  {
    commandId: 'lead.allow',
    phrases: {
      it: ["dai l'ok al lead per {request}"],
      en: ['allow the lead to {request}'],
    },
  },
  {
    commandId: 'lead.deny',
    phrases: {
      it: ['nega {reason}'],
      en: ['deny it {reason}'],
    },
  },
  {
    commandId: 'lead.raiseBudget',
    phrases: {
      it: ['alza il budget a {amount}'],
      en: ['raise the budget to {amount}'],
    },
  },
  {
    commandId: 'plan.requestChanges',
    phrases: {
      it: ['chiedi modifiche al piano {text}'],
      en: ['ask for changes to the plan {text}'],
    },
  },
];
