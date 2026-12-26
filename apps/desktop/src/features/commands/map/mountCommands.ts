import { NAMES } from '../../../shared/utils/names';
import type { AnyVoiceCommand } from '../voiceCommand';
import { frontCommand } from './frontCommand';
import { mountActionCommand } from './mountActionCommand';
import { MOUNT_CREATE_DRAFT } from './mountCreateDraft';
import { MOUNT_COPY_SETUP_FILES } from './mountCopySetupFiles';

const ABORT_REBASE = mountActionCommand({
  actionId: 'mount.abortRebase',
  verb: 'Abort the rebase of',
  effect: 'write',
  risk: 'confirm',
  phrases: {
    it: ['annulla il rebase di fix/webhooks'],
    en: ['abort the rebase of fix/webhooks'],
  },
});

const ABORT_REBASE_CONFLICT = mountActionCommand({
  actionId: 'mount.abortRebaseConflict',
  verb: 'Abort the stopped rebase of',
  effect: 'write',
  risk: 'confirm',
  phrases: {
    it: ['annulla il rebase con i conflitti'],
    en: ['abort the rebase with conflicts'],
  },
});

export const MOUNT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  MOUNT_CREATE_DRAFT,
  mountActionCommand({
    actionId: 'mount.push',
    verb: 'Push',
    effect: 'host',
    risk: 'confirm',
    phrases: {
      it: ['pusha il branch fix/webhooks', 'fai il push di fix/webhooks'],
      en: ['push the branch fix/webhooks', 'push fix/webhooks to the remote'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.createPullRequest',
    verb: 'Open the pull request form for',
    effect: 'host',
    risk: 'confirm',
    phrases: {
      it: [
        'apri una pull request per questo branch',
        'crea la PR',
        'crea la pull request del branch',
      ],
      en: [
        'create a pull request for this branch',
        'open a PR for fix/webhooks',
        'create the pull request for the branch',
      ],
    },
  }),
  mountActionCommand({
    actionId: 'mount.rebase',
    verb: 'Rebase',
    effect: 'write',
    risk: 'act',
    phrases: {
      it: [
        'fai il rebase di fix/webhooks',
        'aggiorna fix/webhooks su main',
        'fai il rebase del branch',
      ],
      en: ['rebase fix/webhooks', 'rebase fix/webhooks on main', 'rebase the branch'],
    },
  }),
  frontCommand({
    id: 'mount.abortRebase',
    verb: 'Abort the rebase of',
    phrases: {
      it: ['annulla il rebase', 'interrompi il rebase', 'annulla il rebase di fix/webhooks'],
      en: ['abort the rebase', 'stop the rebase', 'abort the rebase of fix/webhooks'],
    },
    members: [ABORT_REBASE, ABORT_REBASE_CONFLICT],
  }),
  mountActionCommand({
    actionId: 'mount.resolveRebaseWithAuto',
    verb: 'Start a Lead on the rebase conflicts of',
    effect: 'write',
    risk: 'confirm',
    unchanged: 'The Lead did not start.',
    phrases: {
      it: ['avvia un Lead per i conflitti del rebase'],
      en: ['start a lead on the rebase conflicts'],
    },
  }),
  MOUNT_COPY_SETUP_FILES,
  mountActionCommand({
    actionId: 'mount.close',
    verb: 'Close',
    effect: 'write',
    risk: 'confirm',
    phrases: {
      it: ['chiudi il branch', 'chiudi fix/webhooks'],
      en: ['close the branch', 'close fix/webhooks'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.closeKeepFolder',
    verb: 'Close and keep the folder of',
    effect: 'write',
    risk: 'confirm',
    phrases: {
      it: ['chiudi il branch e tieni la cartella'],
      en: ['close the branch and keep the folder'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.cleanUp',
    verb: NAMES.deleteFolderAndBranch,
    effect: 'delete',
    risk: 'confirm',
    phrases: {
      it: ['pulisci il branch mergiato', 'cancella il branch locale'],
      en: ['clean up the merged branch', 'delete the local branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.forget',
    verb: 'Unmount',
    effect: 'delete',
    risk: 'confirm',
    undo: 'toast',
    restoredText: 'Branch back in the session',
    phrases: {
      it: ['togli il branch dalla sessione', 'smonta fix/webhooks'],
      en: ['unmount the branch', 'take fix/webhooks out of the session'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.removeGone',
    verb: 'Unmount the deleted branch',
    effect: 'delete',
    risk: 'confirm',
    phrases: {
      it: ['togli il branch cancellato'],
      en: ['remove the deleted branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.reopen',
    verb: 'Reopen',
    effect: 'write',
    risk: 'act',
    phrases: {
      it: ['riapri il branch', 'riapri fix/webhooks'],
      en: ['reopen the branch', 'reopen fix/webhooks'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.restoreBranch',
    verb: 'Restore',
    effect: 'write',
    risk: 'act',
    phrases: {
      it: ['ripristina il branch', 'recupera fix/webhooks'],
      en: ['restore the branch', 'bring back fix/webhooks'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openPullRequest',
    verb: 'Open the pull request of',
    effect: 'navigate',
    phrases: {
      it: ['apri la pull request del branch'],
      en: ['open the pull request of the branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openDiff',
    verb: 'Open the changes of',
    effect: 'navigate',
    phrases: {
      it: ['mostra le modifiche del branch'],
      en: ['show the changes of the branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openReview',
    verb: 'Open the review of',
    effect: 'navigate',
    phrases: {
      it: ['apri la review del branch'],
      en: ['open the review of the branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openTerminal',
    verb: 'Open a terminal in',
    effect: 'navigate',
    phrases: {
      it: ['apri il terminale nel branch', 'apri il terminale del branch'],
      en: ['open a terminal in the branch', 'open the terminal of the branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openInEditor',
    verb: 'Open in the editor',
    effect: 'navigate',
    phrases: {
      it: ["apri fix/webhooks nell'editor", "apri il branch nell'editor"],
      en: ['open fix/webhooks in the editor', 'open the branch in the editor'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.openInTerminalApp',
    verb: 'Open in the terminal app',
    effect: 'navigate',
    phrases: {
      it: ["apri il branch nell'app del terminale"],
      en: ['open the branch in the terminal app'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.browseFiles',
    verb: 'Browse the files of',
    effect: 'navigate',
    phrases: {
      it: ['sfoglia i file del branch'],
      en: ['browse the files of the branch'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.rewriteHistory',
    verb: 'Edit the commits of',
    effect: 'navigate',
    phrases: {
      it: ['modifica i commit di fix/webhooks', 'riscrivi la storia del branch'],
      en: ['edit the commits of fix/webhooks', 'rewrite the branch history'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.mergeOrder',
    verb: 'Show the merge order of',
    effect: 'navigate',
    phrases: {
      it: ["mostra l'ordine di merge"],
      en: ['show the merge order'],
    },
  }),
  mountActionCommand({
    actionId: 'mount.putTaskOnBranch',
    verb: 'Link a task to',
    effect: 'navigate',
    shouldOpenSession: true,
    phrases: {
      it: ['collega un task a questo branch'],
      en: ['link work to this branch'],
    },
  }),
];
