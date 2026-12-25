import { phrasePatternOf } from './phrasePatternOf';

const DAYS = [
  '(?:mon|tues|wednes|thurs|fri|satur|sun)day',
  '(?:luned|marted|mercoled|gioved|venerd)[iì]',
  'sabato|domenica|tomorrow|domani',
];

export const MAIL_WORDS = {
  private: phrasePatternOf({
    phrases: [
      '(?:verification|security|sign[- ]?in|login|one[- ]time|access) code',
      'codice (?:di (?:verifica|accesso|sicurezza)|otp|monouso)',
      'tuo codice|your (?:[\\w-]{1,40} ){0,3}code',
      '\\d{3,8} (?:is your|[eè] il (?:tuo )?codice)',
      '(?:reset|change) your password|(?:reimposta|cambia|recupera) la (?:tua )?password',
      "(?:sign|log) in to|accedi a|magic link|link (?:di|per l['’]) ?accesso",
      'link works once|link (?:scade|vale|funziona) (?:tra|per|una)',
      '(?:code|link) (?:expires|is valid)|2fa|otp',
    ],
  }),
  invoice: phrasePatternOf({
    phrases: [
      'invoice|payment (?:due|reminder)|amount due',
      'fattura|bolletta|quota|rata|tassa|scadenza|da pagare|avviso di pagamento',
    ],
  }),
  receipt: phrasePatternOf({
    phrases: [
      'receipt|payment (?:received|confirmed)|we received your payment',
      'ricevuta|quietanza|pagamento (?:ricevuto|confermato)',
    ],
  }),
  unpaid: phrasePatternOf({
    phrases: [
      "payment failed|could(?:n['’]t| not) charge|unpaid|overdue|past due",
      'final notice|update your payment',
      'sollecito|non (?:risulta )?pagat[aoie]|insolut[aoie]',
      'pagamento (?:non riuscito|rifiutato)',
    ],
  }),
  settled: phrasePatternOf({
    phrases: [
      'has been paid|paid automatically|paid in full|already paid|direct debit',
      'will be charged automatically|nothing to pay|no action (?:is )?(?:needed|required)',
      'addebito (?:avverr[aà]|automatico|diretto)|domiciliazione|gi[aà] pagat[aoie]',
      'non dev[ei] fare nulla',
    ],
  }),
  order: phrasePatternOf({
    phrases: [
      'maintenance|order|shipped|parcel|delivery|booking',
      'manutenzione|ordine|spedit[oa]|pacco|consegna|prenotazione',
    ],
  }),
  act: phrasePatternOf({
    phrases: [
      '(?<!no )action (?:needed|required)|pick (?:it )?up by',
      'will (?:expire|be deleted|be suspended)|expires (?:on|in|today|tomorrow)',
      'azione richiesta|in giacenza|ritira(?:re)? (?:il|entro)',
      'rispondi (?:conferm[a-z]*|s[iì])|altrimenti (?:lo|la) annull[a-z]*',
      'scade (?:il|tra|oggi|domani)|verr[aà] (?:sospes|eliminat)[oa]',
    ],
  }),
  alarm: phrasePatternOf({
    phrases: ['alert|firing|is down|outage|error rate|critical', 'allarme|non raggiungibile'],
  }),
  calm: phrasePatternOf({
    phrases: ['resolved|recovered|back to normal|risolto|ripristinato'],
  }),
  ask: phrasePatternOf({
    phrases: [
      '(?:can|could|would|will) you|let me know|what do you think',
      'please (?:confirm|send|check|review|tell|reply)',
      'puoi|potresti|riesci|riusciresti|potete|sapresti|fammi sapere|fateci sapere',
      'mi (?:fai|fate) sapere|mi (?:confermi|mandi|dici|serve|servirebbe)',
      '(?:attendo|aspetto) (?:(?:un|una|tuo|tua|vostro|vostra) )?(?:riscontro|risposta|conferma)',
    ],
  }),
  groupAsk: phrasePatternOf({
    phrases: [
      `please|by (?:the \\d{1,2}(?:st|nd|rd|th)?|end of|${DAYS.join('|')})`,
      `si prega|si convoca|mettete|compilate|confermate|[eè] (?:invitato|pregato)`,
      `entro (?:il|le|${DAYS.join('|')})`,
    ],
  }),
  quiet: phrasePatternOf({
    phrases: [
      'fyi|nothing (?:to do|needed|else)|no need to (?:reply|answer|do)|no reply needed',
      'no action (?:needed|required)|all fixed|just a (?:quick )?note to say',
      'just (?:wanted )?to say|in copy (?:just|only|so)',
      'per conoscenza|non serve (?:rispondere|una risposta|altro)|nessuna azione',
      'non (?:dev[ei]|dovete) fare (?:nulla|niente)|solo per dir(?:ti|vi)',
      'per me [eè] tutto|siamo a posto|tutto a posto',
    ],
  }),
  thanks: phrasePatternOf({
    phrases: [
      'thanks|thank you|cheers|perfect|great|got it',
      'grazie|perfetto|ottimo|ricevuto|tutto (?:ok|chiaro|bene)',
    ],
  }),
  outreach: phrasePatternOf({
    phrases: [
      'help (?:companies|teams)|(?:teams|companies) like yours|qualified leads|case study|roi',
      'book a (?:quick )?(?:demo|call)|(?:short|quick|brief|free) (?:demo|deck)|15[- ]minutes?',
      'bumping this|(?:saw|came across) your profile',
      'aiutiamo aziende|(?:aziende|realt[aà]) come la (?:tua|vostra)|call conoscitiva',
      '(?:dieci|quindici) minuti|(?:visto|trovato) il tuo profilo|ral (?:interessante|fino)',
      'opportunit[aà] (?:di lavoro|professionale|senior)|soluzione (?:innovativa|leader)',
    ],
  }),
  time: phrasePatternOf({
    phrases: [
      'meeting|call|reschedule|move it|slot',
      'riunione|chiamata|spostar(?:e|la|lo)|appuntamento',
    ],
  }),
  clock: phrasePatternOf({ phrases: ['(?:[01]?\\d|2[0-3])[:.][0-5]\\d', ...DAYS] }),
  work: phrasePatternOf({
    phrases: [
      'bug|error|crash|broken|fails?|failing|wrong|deploy|release|fix|api|endpoint',
      'export|webhook|errore|rotto|fallisce|non funziona|sbagliat[aoie]|rilascio|correzione',
    ],
  }),
  away: phrasePatternOf({
    phrases: ['out of office|automatic reply|risposta automatica|fuori ufficio'],
  }),
} as const satisfies Record<string, RegExp>;
