import { phrasePatternOf } from './phrasePatternOf';

const NUMBER = '\\d[\\d.,]{0,14}';
const SIGN = '(?:€|\\$|£|EUR|USD|GBP|CHF|euros?)';
const AMOUNT = `(?:${SIGN}\\s{0,2}${NUMBER}|${NUMBER}\\s{0,2}${SIGN})(?!\\s{0,2}(?:EUR )?(?:off|gift|vouchers?|coupons?|discount|di sconto|buono|gutschein|rabatt|de (?:r[eé]duction|descuento|remise)))`;
const WORDS = '(?:[^\\s\\d]{1,30} ){0,4}?';
const NO_ASK =
  '(?! (?:requests?|reminders?|links?|plans?|methods?|details|settings|options|terms|polic(?:y|ies)|rights|history|preferences|apps?|cards?|providers?|services?))';

const EN = `(?:(?:an? )?${AMOUNT}|money|an? (?:new |instant )?(?:payment|(?:bank )?transfer|payout|refund)${NO_ASK})`;
const IT = `(?:${AMOUNT}|denaro|(?:dei )?soldi|un (?:nuovo )?(?:pagamento|bonifico|accredito|rimborso))`;
const DE = `(?:${AMOUNT}|geld|eine (?:neue )?(?:zahlung|[uü]berweisung|gutschrift|r[uü]ckerstattung))`;
const FR = `(?:${AMOUNT}|de l.argent|un (?:nouveau )?(?:paiement|virement|versement|remboursement))`;
const ES = `(?:${AMOUNT}|dinero|un (?:nuevo )?(?:pago|abono|reembolso)|una transferencia)`;
const FAR = '[^\\n]{0,80}?';
const FAVOUR =
  '(?:a (?:tuo|vostro) favore|(?<!hai [^\\n]{0,80})a suo favore|in your favou?r|zu (?:ihren|deinen) gunsten|en votre faveur|a (?:tu|su) favor)';
const BY = '(?! (?:by|from|da|von|par|por)(?!\\p{L}))';
const SENT = '(?:successfully )?(?:received|processed|sent|confirmed|completed?|paid|made)';
const FATTO =
  '(?:ricevut|eseguit|inviat|effettuat|confermat|completat|elaborat|accettat|dispost)[oa]';
const GETAN =
  '(?:erhalten|eingegangen|ausgef[uü]hrt|best[aä]tigt|gesendet|verarbeitet|erfolgreich|abgeschlossen)';
const FAIT =
  '(?:re[cç]u|effectu[eé]|envoy[eé]|confirm[eé]|trait[eé]|accept[eé]|ex[eé]cut[eé]|valid[eé]|r[eé]ussi)';
const HECHO = '(?:realizad|procesad|recibid|enviad|completad|confirmad|aceptad|ejecutad)[oa]';
const DONE = `(?:${SENT}|${FATTO}|${GETAN}|${FAIT}|${HECHO})`;
const NOUN = [
  `(?:payment|payout|refund|(?:bank )?transfer|direct debit)${NO_ASK}`,
  'pagamento|bonifico|rimborso|accredito|addebito',
  'zahlung|auszahlung|r[uü]ckzahlung|[uü]berweisung|(?:r[uü]ck)?erstattung|gutschrift|lastschrift|abbuchung',
  'paiement|virement|versement|remboursement|pr[eé]l[eè]vement',
  'pago|transferencia|reembolso|abono|cargo',
].join('|');
const MINE = `(?:your|tuo|suo|vostro|ihre[rn]?|deine[rn]?|votre|tu|su) (?:\\p{L}{1,20} )?(?:${NOUN})`;

export const MAIL_MONEY_WORDS = {
  incoming: phrasePatternOf({
    phrases: [
      `you(?:['’]ve| have)? (?:just )?(?:got|received) ${EN}|(?:sent|paid|transferred) you ${EN}`,
      '(?:sent|paid|made|transferred|issued) to you|(?:made|paid) (?:in)?to your account|paid your invoice',
      `${DONE}${FAR} ${FAVOUR}|${FAVOUR}${FAR} ${DONE}`,
      '(?:payment|transfer|money) (?:received|arrived) from|(?:incoming|received) (?:bank )?transfer|transfer received',
      `payout (?:of ${AMOUNT} )?(?:(?:has been|was|is) )?(?:sent|paid|issued|processed|completed?|deposited|on (?:its|the) way)`,
      `refund (?:(?:of ${AMOUNT}|for|from)${FAR} )?(?:(?:has been|was|is) )?(?:issued|processed|sent|paid|completed?|on (?:its|the) way)`,
      "(?:issued|sent|processed) (?:you )?(?:a|your) refund|(?<!you |you have |you['’]ve |you just )refunded",
      '(?:credited|deposited)(?! to (?!your))|(?:added to|landed in|arrived in) your (?:account|balance)',
      `(?<!non )hai (?:appena )?ricevuto ${IT}|ti (?:ha|hanno) (?:inviato|mandato|pagato|trasferito|versato) ${IT}`,
      'arrivat[oa] (?:un |il )?(?:bonifico|pagamento|accredito)|bonifico (?:ricevuto|in entrata)|pagamento (?:ricevuto da|in entrata)',
      `accredito (?:di ${AMOUNT}|ricevuto|disponibile|in conto|sul (?:tuo )?conto|(?:dello |di )?stipendio)`,
      '(?:ri)?accreditat[oaie](?! (?:a|ad|al|alla|allo) )',
      `rimborso${FAR} (?:[eè] stato )?(?:emesso|inviato|effettuato|eseguito)|rimborso (?:[eè] )?in arrivo`,
      '(?:emesso|inviato|effettuato|disposto) (?:un|il)(?: tuo)? rimborso',
      '(?<!hai |hai appena )rimborsat[oaie]',
      `(?:sie haben|du hast) (?:soeben |gerade )?${DE}(?: [^\\n]{1,80}?)? (?:erhalten|bekommen)|geld erhalten`,
      `hat (?:ihnen|dir) ${DE}(?: [^\\n]{1,60}?)? (?:gesendet|geschickt|gezahlt|[uü]berwiesen)`,
      '(?:zahlungs|geld)eingang|gutschrift (?:[uü]ber|von|auf ihr)|gutgeschrieben',
      '(?:zur[uü]ck)?erstattet(?<!(?:sie haben|du hast)[^\\n]{0,60}erstattet)',
      `(?:auszahlung|erstattung|r[uü]ckerstattung)${FAR} (?:unterwegs|ausgezahlt|[uü]berwiesen|${GETAN})`,
      `vous avez re[cç]u ${FR}|vous a (?:envoy[eé]|vers[eé]|pay[eé]) ${FR}|virement re[cç]u|paiement re[cç]u de`,
      `(?:remboursement|versement)${FAR} (?:[eé]mis|en route|${FAIT})`,
      '(?<!vous avez )(?:rembours[eé]e?s?|cr[eé]dit[eé]e?s?)',
      `has recibido ${ES}|te han? (?:enviado|pagado|transferido) ${ES}|te envi[oó] ${ES}`,
      `transferencia recibida|pago recibido de|abono (?:de ${AMOUNT}|en (?:tu )?cuenta)`,
      `reembolso${FAR} (?:emitido|${HECHO}|en camino)`,
      '(?<!has )(?:reembolsad[oa]s?|abonad[oa]s?|devuelto)',
    ],
  }),
  outgoing: phrasePatternOf({
    phrases: [
      `you(?:['’]ve| have)? (?:just )?(?:sent|paid|spent|transferred|refunded|issued) ${WORDS}${EN}`,
      `your (?:\\p{L}{1,20} )?(?:payment|transfer)${NO_ASK}${FAR} (?:went through|was successful|(?:has been|was|is) ${SENT})`,
      `(?:payment|transfer) (?:sent|made)${BY}`,
      '(?:receipt|thanks|thank you) for your (?:payment|purchase|order)|received your payment(?! request)',
      `(?:charged|debited) ${AMOUNT}|${AMOUNT} (?:has been |was )?(?:charged|debited)|(?:card|account) (?:was|has been) (?:charged|debited)|direct debit of ${AMOUNT}`,
      `received ${EN} from you|paid ${AMOUNT} to(?! you)|${AMOUNT} paid to(?! you)|(?:amount|total) paid`,
      `hai (?:appena )?(?:inviato|mandato|pagato|speso|trasferito|versato|effettuato|eseguito|autorizzato|rimborsato) ${WORDS}${IT}`,
      `(?:tuo (?:pagamento|bonifico)|pagamento di ${AMOUNT})${FAR} [eè] (?:stato )?(?:andato|riuscito|${FATTO})`,
      `(?:bonifico|pagamento) (?:di ${AMOUNT} )?(?:inviato|eseguito|effettuato|disposto)${BY}|ricevuto il tuo pagamento`,
      `addebito (?:di ${AMOUNT}|effettuato|diretto|sul)|addebitat[oa]|ricevuta (?:del|di|per il) (?:tuo )?(?:pagamento|acquisto)`,
      'grazie per (?:il tuo |l.)(?:acquisto|ordine|pagamento)|(?:importo|totale) pagato',
      `(?:sie haben|du hast) (?:soeben |gerade )?${WORDS}${DE}(?: [^\\n]{1,80}?)? (?:gesendet|geschickt|gezahlt|bezahlt|ausgegeben|[uü]berwiesen)`,
      `(?:ihre|deine) (?:zahlung|[uü]berweisung)${FAR} (?:wurde|ist|haben wir)${FAR} ${GETAN}`,
      `(?:ihre|deine) zahlung erhalten|(?:abbuchung|lastschrift) (?:[uü]ber|von) ${AMOUNT}|abgebucht|quittung (?:f[uü]r|[uü]ber)`,
      'danke? f[uü]r (?:ihre|deine)n? (?:zahlung|bestellung|einkauf|kauf)',
      `vous avez (?:envoy[eé]|pay[eé]|d[eé]pens[eé]|vers[eé]|r[eé]gl[eé]) ${WORDS}${FR}|pr[eé]l[eè]vement (?:de ${AMOUNT}|effectu[eé])|d[eé]bit de ${AMOUNT}|d[eé]bit[eé]e?s?`,
      `votre (?:paiement|virement)${FAR} (?:a (?:bien )?[eé]t[eé]|est) (?:bien )?${FAIT}|re[cç]u (?:de|pour) votre (?:paiement|achat|commande)`,
      're[cç]u votre paiement|virement (?:[eé]mis|envoy[eé])|merci (?:pour|de) votre (?:achat|commande|paiement)',
      `has (?:enviado|pagado|gastado|transferido) ${WORDS}${ES}|(?:tu|su) (?:pago|transferencia)${FAR} (?:se ha|ha sido|fue) ${HECHO}`,
      `recibo (?:de|por) (?:tu|su) (?:pago|compra)|recibido (?:tu|su) pago|transferencia (?:enviada|realizada|emitida)${BY}|cargo de ${AMOUNT}|cargad[oa] ${WORDS}(?:${AMOUNT} )?en (?:tu|su)`,
      'gracias por (?:tu|su) (?:compra|pago|pedido)',
    ],
  }),
  toMe: phrasePatternOf({
    phrases: [
      '(?:sent|paid|made|transferred|issued) to you',
      '(?:made|paid) (?:in)?to your account',
      FAVOUR,
    ],
  }),
  settled: phrasePatternOf({
    phrases: [
      '(?:payment|transfer) (?:confirmation|confirmed|received|receipt|successful|completed?|processed)|proof of payment',
      '(?:conferma|ricevuta) (?:di|del) (?:pagamento|bonifico)|(?:pagamento|bonifico) (?:confermato|ricevuto|riuscito|eseguito|effettuato|completato)',
      'zahlungsbest[aä]tigung|(?:zahlung|[uü]berweisung) (?:erhalten|best[aä]tigt|erfolgreich|ausgef[uü]hrt)',
      'confirmation (?:de|du) (?:paiement|virement)|(?:paiement|virement) (?:confirm[eé]|re[cç]u|accept[eé]|effectu[eé])',
      'confirmaci[óo]n de(?:l)? pago|pago (?:confirmado|recibido|realizado|aceptado)|transferencia (?:realizada|completada)',
    ],
  }),
  named: phrasePatternOf({ phrases: [AMOUNT] }),
  mine: phrasePatternOf({ phrases: [MINE] }),
  first: new RegExp(`^(?:${NOUN})(?![\\p{L}\\d])`, 'iu'),
  back: phrasePatternOf({
    phrases: [
      'refund(?:ed)?|payout|credited|receive|rimborso|accredito|riceverai|auszahlung|r[uü]ckzahlung|(?:r[uü]ck)?erstattung|gutschrift',
      'remboursement|versement|recevrez|reembolso|abono|recibir[aá]s',
      FAVOUR,
    ],
  }),
  automatic: phrasePatternOf({
    phrases: [
      '(?:paid|charged|debited|collected) automatically|automatically (?:paid|charged|debited|collected)|nothing to pay|no action (?:is )?(?:needed|required)',
      'addebito (?:avverr[aà]|automatico|diretto)|domiciliazione|non dev[ei] fare nulla|nessuna azione',
      'automatisch (?:abgebucht|eingezogen)|m[uü]ssen nichts|keine (?:handlung|aktion)',
      'pr[eé]lev[eé]e? automatiquement|aucune action|domiciliad[oa]|autom[aá]ticamente|ninguna acci[oó]n',
    ],
  }),
  beside: phrasePatternOf({
    phrases: [
      '(?:no|nessuna|keine|aucune|ninguna) (?:further )?(?:action|azione|handlung|aktion|acci[oó]n)(?: (?:is|[eè]|ist|n.est|es))? (?:needed|required|richiesta|necessaria|erforderlich|requise|n[eé]cessaire|requerida|necesaria)',
      '(?:order|booking|subscription|reservation|ordine|prenotazione|bestellung|buchung|commande|r[eé]servation|pedido|reserva) (?:(?:was|has been|[eè] stat[oa]|wurde|a [eé]t[eé]|ha sido) )?(?:cancel+ed|annullat[oa]|storniert|annul[eé]e?|cancelad[oa])',
      '(?:(?:and|e|et|y) )?(?:(?:it|they|il|elle) )?(?:(?:will|should) (?:arrive|reach|appear|show|be in)|arriver[aà]|arrivera|llegar[aá])[^\\n]{0,60}',
    ],
  }),
  asks: phrasePatternOf({
    phrases: [
      'needs?|required|requires?|must|(?:have|has) to|please|remember to|reminder|awaits?|awaiting|waiting|(?:signature|approval|confirmation|attention|action) needed',
      '(?:complete|verify|confirm|approve|authori[sz]e|accept|claim|finish|review|check|update|add|enter|provide|make|pay|settle|sign) (?:your|the|this|a|an|it|now|by|before|today|to|us)',
      '(?:confirm|approve|authori[sz]e|accept|claim|pay|settle|send|make) (?:EUR|USD|GBP|CHF|\\p{Sc}|\\d)[^\\n]{0,40}',
      '(?:payment|money|refund|payout|transfer) requests?|request(?:s|ed|ing)? (?:for|from|a|money|payment|\\p{Sc}|\\d)[^\\n]{0,40}|you owe|ask(?:s|ed|ing)? (?:you )?for|to (?:pay|approve|confirm|settle|review|verify)|ready (?:to|for)|can you|could you|would you',
      'azione (?:richiesta|necessaria)|chiede|chiesto|richiede|richiesto|richiesta di|serv(?:e|ono)|dev(?:i|e|ono)|dovete|bisogna|occorr(?:e|ono)|necessari[oaie]|manca(?:no)?',
      '(?:conferma|completa|autorizza|approva|verifica|paga|accetta|aggiorna|inserisci|firma|salda|controlla) (?:il|la|lo|i|le|un|una|ora|subito|entro|\\d{1,10})',
      'da (?:pagare|saldare|versare|confermare|autorizzare|completare|approvare|firmare|ritirare)|attes[ao]|attende|promemoria|ricorda(?:ti)?|sollecito|puoi|potresti|per favore',
      'erforderlich|ben[oö]tig(?:t|en)|braucht|brauchen|bitte|m[uü]ss(?:en|t)?|zu (?:zahlen|best[aä]tigen|bezahlen)|zahlbar|(?:zahlungs)?erinnerung|zahlungsanforderung|zahlungsaufforderung|anfrage|fordert|wartet|warten',
      '(?:k[oö]nnen|best[aä]tigen|pr[uü]fen|bezahlen|zahlen|geben|aktualisieren) sie|fehlt|fehlen',
      'action (?:requise|n[eé]cessaire)|requis[es]?|n[eé]cessaires?|n[eé]cessite|besoin|veuillez|merci de(?! votre)|dev(?:ez|ons)|doit|doivent|[aà] (?:payer|r[eé]gler|confirmer|valider)|rappel|attend(?:ent)?',
      '(?:confirmez|v[eé]rifiez|validez|payez|r[eé]glez|compl[eé]tez|ajoutez)|demande (?:de|d.)|pouvez[- ]vous|manquant[es]?',
      'acci[oó]n (?:requerida|necesaria)|necesit(?:a|as|amos)|requiere|deb(?:es|e|en)|tienes que|hay que|por favor|recordatorio|solicit(?:a|ud)|te pide|espera',
      '(?:confirma|verifica|completa|paga|a[nñ]ade|revisa|autoriza|acepta|actualiza) (?:tu|el|la|los|un|una|ahora)|(?:por|a) pagar|puedes|podr[ií]as|faltan?',
    ],
  }),
  later: phrasePatternOf({
    phrases: [
      '(?:is|was|are|be|now|still|payment|transfer|refund|payout|debit|amount|balance|past) due|due (?:on|by|in|date|today|tomorrow|soon|now|next|this|for|[a-z]{3,6}day|\\d{1,2})|overdue|unpaid',
      "will|(?:you|we|it|they)['’]ll|shall|going to|about to|upcoming|scheduled|planned|soon|next|tomorrow|expected|estimated|expires?|expiring|expired|deadline|later|if|once|when(?:ever)?|unless|until|before|might|should|would|could",
      'pending|processing|in progress|on hold|held|under review|being|delayed|disputed?|failed|fails|declined|rejected|unsuccessful|unable|blocked|returned|reversed|revoked|suspended|incomplete|cancel+ed|not|never|\\p{L}{2,6}n(?:.t|ot)|no longer',
      'scad(?:e|ono|enza|uto|uta)|entro|domani|prossim[oaie]|previst[oaie]|programmat[oaie]|pianificat[oaie]|futur[oa]|a breve|presto|stiamo|sta per|se (?:hai|non|il|la|un|vuoi|ricevi|paghi)|quando|non|insolut[oa]',
      '\\p{L}{1,20}(?:rà|ranno|remo)|\\p{L}{2,20}rai|(?<!rimborso |rimborso [eè] )in arrivo|in (?:attesa|sospeso|elaborazione|verifica|corso|ritardo|lavorazione)',
      'sospes[oa]|bloccat[oa]|respint[oa]|rifiutat[oa]|fallit[oa]|annullat[oa]|stornat[oa]|dovut[oa]|preavviso',
      'f[aä]llig(?:e[rnms]?|keit)?|wird|werden|offene?[rnms]?|(?:ausstehend|anstehend|geplant)\\p{L}{0,2}|vorgesehen|demn[aä]chst|bald|morgen|n[aä]chste[rnms]?|wenn|falls|sobald|frist|sp[aä]testens|versp[aä]tet|verz[oö]gert',
      'in (?:bearbeitung|pr[uü]fung|k[uü]rze)|l[aä]uft ab|angek[uü]ndigt|ank[uü]ndigung|fehlgeschlagen|gescheitert|abgelehnt|storniert|zur[uü]ckgewiesen|gesperrt|nicht|kein(?:e[rnms]?)?|noch',
      '[eé]ch[eé]ance|[eé]choit|[eé]chu[es]?|d[uû]e? (?:le|demain|avant|au)|pr[eé]vue?s?|programm[eé]e?s?|planifi[eé]e?s?|prochain(?:e|ement)?|bient[oô]t|demain|avant|en (?:cours|attente)|si (?:vous|votre|le|la)|quand|lorsque|d[eè]s que',
      'vous \\p{L}{2,20}rez|\\p{L}{1,20}eront|sera|expire|retard[eé]?|[eé]chou[eé]e?|refus[eé]e?|rejet[eé]e?|annul[eé]e?|bloqu[eé]e?|suspendue?|impay[eé]e?|pas|jamais',
      'vence|vencen|vencimiento|vencid[oa]|ma[nñ]ana|pr[oó]xim[oa]s?|previst[oa]s?|programad[oa]s?|pendientes?|pronto|antes|cuando|si (?:has|tu|su|no|el|la|quieres)|\\p{L}{1,20}r(?:á|án|ás|emos)|va a|van a',
      'en (?:proceso|revisi[oó]n|espera)|caduca|rechazad[oa]|fallid[oa]|cancelad[oa]|bloquead[oa]|devuelta|retenid[oa]|retrasad[oa]|impagad[oa]|no',
    ],
  }),
} as const satisfies Record<string, RegExp>;
