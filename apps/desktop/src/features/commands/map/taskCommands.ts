import type { AnyVoiceCommand } from '../voiceCommand';
import { taskActionCommand } from './taskActionCommand';
import { taskMoveChoiceOf } from './taskMoveChoiceOf';

export const TASK_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  taskActionCommand({
    actionId: 'task.open',
    verb: 'Open',
    args: { task: { kind: 'task' } },
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['apri la task collegata'],
      en: ['open the linked task'],
      es: ['abre la tarea vinculada'],
      fr: ['ouvre la tâche liée'],
      de: ['öffne die verknüpfte Aufgabe'],
    },
  }),
  taskActionCommand({
    actionId: 'task.openInTracker',
    verb: 'Open in the tracker',
    args: { task: { kind: 'task' } },
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['apri la task nel tracker'],
      en: ['open the task in the tracker'],
      es: ['abre la tarea en el gestor'],
      fr: ['ouvre la tâche dans le suivi'],
      de: ['öffne die Aufgabe im Tracker'],
    },
  }),
  taskActionCommand({
    actionId: 'task.moveTo',
    verb: 'Move',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Task moved back',
    args: { task: { kind: 'task' }, to: { kind: 'text' } },
    choice: taskMoveChoiceOf,
    phrases: {
      it: ['sposta la task sul branch'],
      en: ['move the task to the branch'],
      es: ['mueve la tarea a la rama'],
      fr: ['déplace la tâche sur la branche'],
      de: ['verschieb die Aufgabe auf den Branch'],
    },
  }),
  taskActionCommand({
    actionId: 'task.takeOff',
    args: { task: { kind: 'task' } },
    verb: 'Take off its branch',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Task back on the branch',
    phrases: {
      it: ['togli la task dal branch'],
      en: ['take the task off the branch'],
      es: ['quita la tarea de la rama'],
      fr: ['retire la tâche de la branche'],
      de: ['nimm die Aufgabe vom Branch'],
    },
  }),
  taskActionCommand({
    actionId: 'task.unlink',
    args: { task: { kind: 'task' } },
    verb: 'Unlink',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Task linked again',
    phrases: {
      it: ['scollega la task dalla sessione'],
      en: ['unlink the task from the session'],
      es: ['desvincula la tarea de la sesión'],
      fr: ['délie la tâche de la session'],
      de: ['trenn die Aufgabe von der Sitzung'],
    },
  }),
];
