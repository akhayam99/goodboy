import type { AnyVoiceCommand } from '../voiceCommand';
import { frontCommand } from './frontCommand';
import { reviewCommentActionCommand } from './reviewCommentActionCommand';

const UNDO_DECISION = { inverse: 'reviewComment.undo' } as const;

const IGNORE_FIX_ELSEWHERE = reviewCommentActionCommand({
  actionId: 'reviewComment.fixAnyway',
  verb: 'Ignore the fix found elsewhere for',
  effect: 'write',
  phrases: {
    it: ['ignora il fix trovato altrove'],
    en: ['ignore the fix found elsewhere'],
  },
});

const FIX_WITH_AGENT_ANYWAY = reviewCommentActionCommand({
  actionId: 'reviewComment.fixItAnyway',
  verb: 'Fix with an agent anyway',
  effect: 'navigate',
  phrases: {
    it: ['sistema comunque il commento con un agente'],
    en: ['fix the comment with an agent anyway'],
  },
});

const REPLY_AND_RESOLVE = reviewCommentActionCommand({
  actionId: 'reviewComment.replyAndResolve',
  verb: 'Reply and resolve',
  effect: 'host',
  isSeenGuarded: true,
  unchanged: 'The comment is still open.',
  keptNoun: 'reply',
  phrases: {
    it: ['rispondi e risolvi il commento', 'risolvi il commento con la risposta'],
    en: ['reply and resolve the comment', 'resolve the comment with the reply'],
    es: ['responde y resuelve el comentario'],
    fr: ['réponds et résous le commentaire'],
    de: ['antworte und löse den kommentar'],
  },
});

const RESOLVE_REPLIED = reviewCommentActionCommand({
  actionId: 'reviewComment.resolveOnly',
  verb: 'Resolve',
  effect: 'host',
  isSeenGuarded: true,
  unchanged: 'The comment is still open.',
  keptNoun: 'resolve',
  phrases: {
    it: ['risolvi il commento a cui ho risposto'],
    en: ['resolve the comment I replied to'],
  },
});

const CLOSE_WITH_REPLY = reviewCommentActionCommand({
  actionId: 'reviewComment.closeWithReply',
  verb: 'Close with the reply',
  effect: 'host',
  isSeenGuarded: true,
  unchanged: 'The comment is still open.',
  keptNoun: 'reply',
  phrases: {
    it: ['chiudi il commento con la risposta'],
    en: ['close the comment with the reply'],
  },
});

export const REVIEW_COMMENT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  reviewCommentActionCommand({
    actionId: 'reviewComment.openInDiff',
    verb: 'Open in the changes',
    effect: 'navigate',
    phrases: {
      it: ['apri il commento nelle modifiche', 'mostra il commento nel diff'],
      en: ['open the comment in the changes', 'show the comment in the diff'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.transcript',
    verb: 'Open the fix transcript of',
    effect: 'navigate',
    phrases: {
      it: ['apri la trascrizione del fix del commento'],
      en: ['open the transcript of the comment fix'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.openOnGithub',
    verb: 'Open on the host',
    effect: 'navigate',
    phrases: {
      it: ['apri il commento sul sito', 'apri il commento su github'],
      en: ['open the comment on the host', 'open the comment on github'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.recheck',
    verb: 'Check again',
    effect: 'write',
    phrases: {
      it: ['ricontrolla il commento', 'controlla di nuovo se il commento è sistemato'],
      en: ['check the comment again', 'recheck the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.fixAgain',
    verb: 'Set up the fix again for',
    effect: 'navigate',
    phrases: {
      it: ['prepara di nuovo il fix del commento'],
      en: ['set up the comment fix again'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.addHint',
    verb: 'Add a hint to the fix of',
    effect: 'navigate',
    phrases: {
      it: ['aggiungi un suggerimento al fix del commento'],
      en: ['add a hint to the comment fix'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.openCommit',
    verb: 'Open the commit that fixes',
    effect: 'navigate',
    phrases: {
      it: ['apri il commit che sistema il commento'],
      en: ['open the commit that fixes the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.answer',
    verb: 'Answer the question on',
    effect: 'navigate',
    phrases: {
      it: ['rispondi alla domanda del commento'],
      en: ['answer the question on the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.accept',
    verb: 'Accept the draft of',
    effect: 'host',
    isSeenGuarded: true,
    unchanged: 'The draft was not accepted.',
    keptNoun: 'accept',
    phrases: {
      it: [
        'accetta la bozza del commento',
        'approva la bozza del commento',
        'accetta la risposta proposta',
        'approva la risposta proposta',
        'accetta la risposta suggerita',
        'approva la risposta suggerita',
      ],
      en: [
        'accept the comment draft',
        'approve the comment draft',
        'accept the proposed reply',
        'approve the proposed reply',
        'accept the suggested reply',
        'approve the suggested reply',
      ],
      es: ['acepta el borrador del comentario'],
      fr: ['accepte le brouillon du commentaire'],
      de: ['akzeptiere den entwurf des kommentars'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.keepDraft',
    verb: 'Keep the draft of',
    effect: 'write',
    phrases: {
      it: ['tieni la bozza del commento'],
      en: ['keep the comment draft'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.edit',
    verb: 'Edit the draft of',
    effect: 'navigate',
    phrases: {
      it: ['modifica la bozza del commento'],
      en: ['edit the comment draft'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.anotherModel',
    verb: 'Pick another model for',
    effect: 'navigate',
    phrases: {
      it: ['prova il commento con un altro modello'],
      en: ['try the comment with another model'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.editReply',
    verb: 'Edit the reply to',
    effect: 'write',
    phrases: {
      it: ['modifica la risposta al commento'],
      en: ['edit the reply to the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.rewriteReply',
    verb: 'Rewrite the reply to',
    effect: 'navigate',
    phrases: {
      it: ['riscrivi la risposta al commento'],
      en: ['rewrite the reply to the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.replyOnly',
    verb: 'Reply only to',
    effect: 'write',
    phrases: {
      it: ['solo risposta, niente modifica', 'rispondi soltanto al commento senza modifiche'],
      en: ['just reply, no code change', 'only reply to the comment and drop the change'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.postReplyNow',
    verb: 'Post the reply to',
    effect: 'host',
    isSeenGuarded: true,
    unchanged: 'The reply was not posted.',
    keptNoun: 'reply',
    phrases: {
      it: ['pubblica subito la risposta al commento'],
      en: ['post the reply to the comment now'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.reply',
    verb: 'Write a reply to',
    effect: 'navigate',
    phrases: {
      it: ['rispondi al commento', 'scrivi una risposta al commento'],
      en: ['reply to the comment', 'write a reply to the comment'],
      es: ['responde al comentario'],
      fr: ['réponds au commentaire'],
      de: ['antworte auf den kommentar'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.skip',
    verb: 'Skip',
    effect: 'write',
    undo: UNDO_DECISION,
    restoredText: 'Comment back in the list',
    phrases: {
      it: ['salta il commento', 'salta questo commento'],
      en: ['skip the comment', 'skip this comment'],
      es: ['salta el comentario'],
      fr: ['passe le commentaire'],
      de: ['überspringe den kommentar'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.undo',
    verb: 'Undo the decision on',
    effect: 'write',
    phrases: {
      it: ['annulla la decisione sul commento'],
      en: ['undo the decision on the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.stop',
    verb: 'Stop drafting',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Drafting resumed',
    phrases: {
      it: ['ferma la bozza del commento'],
      en: ['stop drafting the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.resolveNoReply',
    verb: 'Resolve',
    effect: 'write',
    undo: UNDO_DECISION,
    restoredText: 'Comment open again',
    phrases: {
      it: ['risolvi il commento senza rispondere', 'chiudi il commento senza risposta'],
      en: ['resolve the comment without a reply', 'close the comment without a reply'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.openRun',
    verb: 'Open the run of',
    effect: 'navigate',
    phrases: {
      it: ['apri la run del commento'],
      en: ['open the run of the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.startRun',
    verb: 'Set up a run for',
    effect: 'navigate',
    phrases: {
      it: ['prepara una run per il commento'],
      en: ['set up a run for the comment'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.retryFix',
    verb: 'Start the fix again for',
    effect: 'spend',
    unchanged: 'No fix was started.',
    keptNoun: 'retry',
    phrases: {
      it: ['riavvia il fix del commento', 'riprova il fix del commento'],
      en: ['start the comment fix again', 'retry the comment fix'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.startOver',
    verb: 'Start the fix over for',
    effect: 'spend',
    unchanged: 'No fix was started.',
    keptNoun: 'restart',
    phrases: {
      it: ['ricomincia da capo il fix del commento'],
      en: ['start the comment fix over'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.draft',
    verb: 'Set up a fix for',
    effect: 'navigate',
    phrases: {
      it: ['sistema il commento', 'prepara il fix del commento'],
      en: ['fix the comment', 'set up a fix for the comment'],
      es: ['arregla el comentario'],
      fr: ['corrige le commentaire'],
      de: ['behebe den kommentar'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.addToRun',
    verb: 'Send to the Lead run',
    effect: 'send',
    unchanged: 'The comment was not sent.',
    keptNoun: 'send',
    phrases: {
      it: ['manda il commento alla run del Lead'],
      en: ['send the comment to the lead run'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.resolveRunNote',
    verb: 'Close the fixed note of',
    effect: 'write',
    phrases: {
      it: ['chiudi la nota sistemata dalla run'],
      en: ['close the note the run fixed'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.replyFromRun',
    verb: 'Post the reply of the run on',
    effect: 'host',
    isSeenGuarded: true,
    unchanged: 'The reply was not posted.',
    keptNoun: 'reply',
    phrases: {
      it: ['pubblica la risposta della run'],
      en: ['post the reply from the run'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.reopenRunNote',
    verb: 'Reopen',
    effect: 'write',
    phrases: {
      it: ['riapri la nota del commento'],
      en: ['reopen the comment note'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.keepOpen',
    verb: 'Keep open',
    effect: 'write',
    phrases: {
      it: ['lascia aperto il commento'],
      en: ['keep the comment open'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.sendChangeToRun',
    verb: 'Send the comment change to the run for',
    effect: 'send',
    isSeenGuarded: true,
    unchanged: 'The change was not sent.',
    keptNoun: 'send',
    phrases: {
      it: ['manda la modifica del commento alla run'],
      en: ['send the comment change to the run'],
    },
  }),
  reviewCommentActionCommand({
    actionId: 'reviewComment.keepRunAsIs',
    verb: 'Keep the run as it is for',
    effect: 'write',
    phrases: {
      it: ["lascia la run com'è"],
      en: ['keep the run as it is'],
    },
  }),
  frontCommand({
    id: 'reviewComment.fixAnyway',
    verb: 'Fix anyway',
    phrases: {
      it: ['sistemalo comunque', 'fallo sistemare lo stesso', 'ignora il fix trovato altrove'],
      en: ['fix it anyway', 'fix the comment anyway', 'ignore the fix found elsewhere'],
    },
    members: [IGNORE_FIX_ELSEWHERE, FIX_WITH_AGENT_ANYWAY],
  }),
  frontCommand({
    id: 'reviewComment.resolve',
    verb: 'Resolve',
    phrases: {
      it: [
        'risolvi il commento',
        'rispondi e risolvi il commento',
        'risolvi il commento a cui ho risposto',
        'chiudi il commento con la risposta',
      ],
      en: [
        'resolve the comment',
        'reply and resolve the comment',
        'resolve the comment I replied to',
        'close the comment with the reply',
      ],
    },
    members: [REPLY_AND_RESOLVE, RESOLVE_REPLIED, CLOSE_WITH_REPLY],
  }),
];
