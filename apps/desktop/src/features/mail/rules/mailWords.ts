import { phrasePatternOf } from './phrasePatternOf';

const DAYS = [
  '(?:mon|tues|wednes|thurs|fri|satur|sun)day',
  '(?:luned|marted|mercoled|gioved|venerd)[iì]',
  'sabato|domenica|tomorrow|domani',
];

export const MAIL_WORDS = {
  invoice: phrasePatternOf({
    phrases: [
      'invoice|payment (?:due|reminder)|amount due',
      'fattura|bolletta|quota|rata|tassa|scadenza|da pagare|avviso di pagamento',
      'rechnung|facture|factura',
    ],
  }),
  receipt: phrasePatternOf({
    phrases: [
      'receipt|payment (?:received|confirmed)|we received your payment',
      'ricevuta|quietanza|pagamento (?:ricevuto|confermato)',
      'quittung|zahlungsbest[aä]tigung|re[cç]u|recibo',
    ],
  }),
  unpaid: phrasePatternOf({
    phrases: [
      "payment failed|could(?:n['’]t| not) charge|unpaid|overdue|past due",
      'final notice|update your payment',
      'sollecito|non (?:risulta )?pagat[aoie]|insolut[aoie]',
      'pagamento (?:non riuscito|rifiutato)',
      'zahlungserinnerung|mahnung|impay[eé]e?|impagad[oa]',
    ],
  }),
  settled: phrasePatternOf({
    phrases: [
      'has been paid|paid automatically|paid in full|already paid|direct debit',
      'will be charged automatically|nothing to pay|no action (?:is )?(?:needed|required)',
      'addebito (?:avverr[aà]|automatico|diretto)|domiciliazione|gi[aà] pagat[aoie]',
      'non dev[ei] fare nulla',
      'bereits bezahlt|lastschrift|d[eé]j[aà] pay[eé]e?|ya pagad[oa]|domiciliad[oa]',
    ],
  }),
  order: phrasePatternOf({
    phrases: [
      'maintenance|order|shipped|parcel|delivery|booking',
      'manutenzione|ordine|spedit[oa]|pacco|consegna|prenotazione',
      'bestellung|versandt|paket|lieferung|commande|colis|livraison|pedido|paquete|env[ií]o',
    ],
  }),
  act: phrasePatternOf({
    phrases: [
      '(?<!no )action (?:needed|required)|pick (?:it )?up by',
      'will be (?:deleted|suspended)|(?:verify|confirm) your (?:account|identity)[^\\n]{0,60} by',
      'azione richiesta|in giacenza|ritira(?:re)? (?:il|entro)',
      'rispondi (?:conferm[a-z]*|s[iì])|altrimenti (?:lo|la) annull[a-z]*',
      'verr[aà] (?:sospes|eliminat)[oa]|verifica [^\\n]{0,30}(?:account|identit[aà])[^\\n]{0,60} entro',
      'handlung erforderlich|action requise|acci[oó]n (?:requerida|necesaria)',
    ],
  }),
  expiry: phrasePatternOf({
    phrases: ['will expire|expires (?:on|in|today|tomorrow)', 'scade (?:il|tra|oggi|domani)'],
  }),
  moneyIn: phrasePatternOf({
    phrases: [
      "you(?:'ve| have)? (?:got|received) (?:money|a payment)|sent you (?:money|a payment)",
      '(?:hai ricevuto|ti ha inviato) (?:denaro|un pagamento|dei soldi)',
      'geld erhalten|has recibido (?:dinero|un pago)|vous avez re[cç]u (?:de l.argent|un paiement)',
    ],
  }),
  campaign: phrasePatternOf({
    phrases: [
      '\\d{1,2} ?% (?:off|di sconto|rabatt|de (?:descuento|r[eé]duction|remise))',
      '(?:up to|save|fino al?|bis zu|jusqu.[aà]|hasta) (?:un )?-?\\d{1,2} ?%',
      'special offers?|offers|sale|deals?|free trial|discount|coupon|last chance|limited time',
      'black friday|cyber monday|new arrivals',
      'attiva (?:la tua |l.)?offerta|offerte|offerta (?:speciale|esclusiva|limitata|lampo)',
      'prova gratuita|uso gratuito|saldi|scont[oi]|risparmi(?:a|ando)?|ultimi giorni',
      'angebote|sonderangebot|rabatt|gutschein|soldes|offres|essai gratuit|code promo',
      'rebajas|descuentos?|ofertas|oferta especial|prueba gratis',
      'newsletter|digest|roundup|(?:daily|weekly|monthly) (?:brief|picks|update)|trending',
      'job alerts?|new jobs|offerte di lavoro|stellenangebote|ofertas de empleo',
      '(?:recommended|picked|ideas|inspiration) for you|inspired by|you (?:may|might) (?:also )?like',
      'consigliat[aeio] per te|ispirat[aeio]|ispirazion[ei]|idee per te|potrebbe(?:ro)? piacerti',
    ],
  }),
  unsubscribe: phrasePatternOf({
    phrases: [
      'unsubscribe|opt out|(?:manage|update|change) (?:your )?(?:e-?mail |notification )?preferences',
      'disiscriv(?:iti|erti|ersi|i)|annulla(?:re)? l.iscrizione|cancella(?:re)? l.iscrizione',
      '(?:aggiorna|gestisci|modifica) le (?:tue )?preferenze',
      'abmelden|abbestellen|d[eé]sabonner|d[eé]sinscrire|darse de baja|cancelar (?:la )?suscripci[oó]n',
    ],
  }),
  noReply: phrasePatternOf({
    phrases: [
      'please do(?: not|n.t) reply|do(?: not|n.t) reply (?:directly )?to this',
      '(?:mailbox|address|in-?box) is(?: not|n.t) monitored|unmonitored (?:mailbox|address|in-?box)',
      'notification[- ]only|can(?:not|.t) (?:receive|accept) replies|replies to this [a-z-]{4,10} (?:are|will|won.t)',
      'non rispondere a quest[ao]|si prega di non rispondere|(?:casella|indirizzo) non (?:[eè] )?(?:presidiat|monitorat|abilitat)[ao]',
      'antworten sie (?:bitte )?nicht|nicht auf diese (?:e-?mail|nachricht)|ne (?:pas r[eé]pondre|r[eé]pondez pas)',
      'no respondas? a este|no contestar? a este',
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
