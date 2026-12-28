import { phrasePatternOf } from './phrasePatternOf';

const NUMBER = '\\d[\\d.,]{0,14}';
const SIGN = '(?:€|\\$|£|EUR|USD|GBP|CHF|euros?)';
const AMOUNT = `(?:${SIGN}\\s{0,2}${NUMBER}|${NUMBER}\\s{0,2}${SIGN})(?!\\s{0,2}(?:EUR )?(?:off|gift|vouchers?|coupons?|discount|di sconto|buono|gutschein|rabatt|de (?:r[eé]duction|descuento|remise)))`;
const WORDS = '(?:[^\\s\\d]{1,30} ){0,4}?';
const NO_ASK = '(?! (?:requests?|reminders?|links?|plans?|methods?|details|settings|options))';

const EN = `(?:(?:an? )?${AMOUNT}|money|an? (?:new |instant )?(?:payment|(?:bank )?transfer|payout|refund)${NO_ASK})`;
const IT = `(?:${AMOUNT}|denaro|(?:dei )?soldi|un (?:nuovo )?(?:pagamento|bonifico|accredito|rimborso))`;
const DE = `(?:${AMOUNT}|geld|eine (?:neue )?(?:zahlung|[uü]berweisung|gutschrift|r[uü]ckerstattung))`;
const FR = `(?:${AMOUNT}|de l.argent|un (?:nouveau )?(?:paiement|virement|versement|remboursement))`;
const ES = `(?:${AMOUNT}|dinero|un (?:nuevo )?(?:pago|abono|reembolso)|una transferencia)`;

export const MAIL_MONEY_WORDS = {
  incoming: phrasePatternOf({
    phrases: [
      `you(?:['’]ve| have)? (?:just )?(?:got|received) ${EN}|(?:sent|paid) you ${EN}`,
      '(?:payment|transfer|money) (?:received|arrived) from|(?:incoming|received) (?:bank )?transfer|transfer received',
      `(?:your|new) (?:[^\\s\\d]{1,20} ){0,2}payout${NO_ASK}|payout (?:sent|initiated|completed|on (?:its|the) way|of ${AMOUNT})`,
      `(?:your )?refund (?:of ${AMOUNT}|for your (?:order|purchase|payment)|from \\p{Lu}|(?:has been |was |is )?(?:issued|processed|sent|completed|approved|confirmed|on (?:its|the) way))`,
      `(?:issued|sent|processed) (?:you )?(?:a|your) refund|(?<!you )refunded (?:you|${AMOUNT})|you(?:['’]ve| have) been refunded`,
      `${AMOUNT} (?:has been |was |is )?(?:credited|deposited|added) to your|(?:credited|deposited) (?:${AMOUNT} )?(?:to|in(?:to)?) your (?:account|balance)`,
      `(?<!non )hai (?:appena )?ricevuto ${IT}|ti (?:ha|hanno) (?:inviato|mandato|pagato|trasferito|versato) ${IT}`,
      'bonifico (?:ricevuto|in (?:arrivo|entrata))|pagamento (?:ricevuto da|in (?:arrivo|entrata))',
      `accredito (?:di ${AMOUNT}|ricevuto|disponibile|in (?:arrivo|conto)|sul (?:tuo )?conto|dello stipendio)|accreditat[oa] sul (?:tuo )?conto`,
      `rimborso (?:di ${AMOUNT}|(?:[eè] stato )?(?:emesso|inviato|effettuato|eseguito|accreditato)|in arrivo)|ti abbiamo rimborsato`,
      '(?:emesso|inviato|effettuato|disposto) (?:un|il)(?: tuo)? rimborso',
      `(?:sie haben|du hast) (?:soeben |gerade )?${DE}(?: [^\\n]{1,80}?)? (?:erhalten|bekommen)|geld erhalten`,
      `hat (?:ihnen|dir) ${DE}(?: [^\\n]{1,60}?)? (?:gesendet|geschickt|gezahlt|[uü]berwiesen)`,
      `(?:zahlungs|geld)eingang|gutschrift (?:[uü]ber|von|auf ihr)|(?:ihre|deine) (?:auszahlung|r[uü]ckerstattung)|r[uü]ckerstattung (?:[uü]ber|von) ${AMOUNT}`,
      `vous avez re[cç]u ${FR}|vous a (?:envoy[eé]|vers[eé]|pay[eé]) ${FR}|virement re[cç]u|paiement re[cç]u de`,
      `remboursement (?:de ${AMOUNT}|(?:est |a [eé]t[eé] )(?:[eé]mis|effectu[eé]|envoy[eé]|en route))|votre versement`,
      `has recibido ${ES}|te ha (?:enviado|pagado|transferido) ${ES}|te envi[oó] ${ES}`,
      `transferencia recibida|pago recibido de|reembolso (?:de ${AMOUNT}|(?:ha sido |se ha )?(?:emitido|enviado|realizado))|abono (?:de ${AMOUNT}|en (?:tu )?cuenta)`,
    ],
  }),
  outgoing: phrasePatternOf({
    phrases: [
      `you(?:['’]ve| have)? (?:just )?(?:sent|paid|transferred|refunded|issued) ${WORDS}${EN}`,
      `your (?:[^\\s\\d]{1,20} )?payment (?:of ${AMOUNT} )?(?:to|for|went through|was successful|(?:has been|was) (?:received|processed|sent|confirmed|completed))`,
      `your (?:bank )?transfer (?:of ${AMOUNT} )?(?:to|(?:has been|was) (?:sent|completed))|(?:payment|transfer) (?:sent|made)`,
      '(?:receipt|thanks|thank you) for your (?:payment|purchase|order)|received your payment',
      `(?:charged|debited) ${AMOUNT}|${AMOUNT} (?:has been |was )?(?:charged|debited)|(?:card|account) (?:was|has been) (?:charged|debited)|direct debit of`,
      `received ${EN} from you|paid ${AMOUNT} to(?! you)|(?:amount|total) paid`,
      `hai (?:appena )?(?:inviato|mandato|pagato|trasferito|versato|effettuato|eseguito|autorizzato) ${WORDS}${IT}`,
      `(?:il |del )?tuo pagamento (?:di ${AMOUNT} )?(?:a|per|[eè] (?:andato|stato))|pagamento di ${AMOUNT} (?:a|[eè] andato)`,
      '(?:bonifico|pagamento) (?:inviato|eseguito|effettuato|disposto)|ricevuto il tuo pagamento',
      `addebito (?:di ${AMOUNT}|effettuato|sul)|addebitat[oa]|ricevuta (?:del|di|per il) (?:tuo )?(?:pagamento|acquisto)`,
      'grazie per (?:il tuo |l.)(?:acquisto|ordine|pagamento)|(?:importo|totale) pagato',
      `(?:sie haben|du hast) (?:soeben |gerade )?${WORDS}${DE}(?: [^\\n]{1,80}?)? (?:gesendet|geschickt|gezahlt|bezahlt|[uü]berwiesen)`,
      `(?:ihre|deine) zahlung (?:an|f[uü]r|[uü]ber|von ${AMOUNT}|in h[oö]he|(?:wurde|ist|haben wir) (?:erhalten|eingegangen|ausgef[uü]hrt|best[aä]tigt))`,
      `(?:ihre|deine) zahlung erhalten|(?:abbuchung|lastschrift) (?:[uü]ber|von) ${AMOUNT}|quittung (?:f[uü]r|[uü]ber)`,
      'dank f[uü]r (?:ihre|deine)n? (?:zahlung|bestellung|einkauf|kauf)',
      `vous avez (?:envoy[eé]|pay[eé]|vers[eé]|r[eé]gl[eé]) ${WORDS}${FR}|(?:pr[eé]l[eè]vement|d[eé]bit) (?:de ${AMOUNT}|effectu[eé])`,
      `votre (?:paiement|virement) (?:de ${AMOUNT} )?(?:[aà]|pour|en faveur|a (?:bien )?[eé]t[eé])|re[cç]u (?:de|pour) votre (?:paiement|achat|commande)`,
      're[cç]u votre paiement|virement (?:[eé]mis|envoy[eé])|merci (?:pour|de) votre (?:achat|commande|paiement)',
      `has (?:enviado|pagado|transferido) ${WORDS}${ES}|(?:tu|su) pago (?:de ${AMOUNT} )?(?:a|por|(?:se ha|ha sido) (?:realizado|procesado|recibido))`,
      `recibo (?:de|por) (?:tu|su) (?:pago|compra)|recibido (?:tu|su) pago|transferencia (?:enviada|realizada|emitida)|cargo de ${AMOUNT}`,
      'gracias por (?:tu|su) (?:compra|pago|pedido)',
    ],
  }),
  settled: phrasePatternOf({
    phrases: [
      'payment (?:confirmation|confirmed|received|receipt)|proof of payment',
      '(?:conferma|ricevuta) (?:di|del) pagamento|pagamento (?:confermato|ricevuto|riuscito)|bonifico (?:eseguito|ricevuto)',
      'zahlungsbest[aä]tigung|zahlung (?:erhalten|best[aä]tigt)',
      'confirmation (?:de|du) paiement|paiement (?:confirm[eé]|re[cç]u|accept[eé])',
      'confirmaci[óo]n de(?:l)? pago|pago (?:confirmado|recibido|realizado)',
    ],
  }),
  stopped: phrasePatternOf({
    phrases: [
      'failed|declined|unsuccessful|cancel+ed|pending|scheduled|on hold|(?:did|has|was|could|have|is)(?: not|n.t)',
      'non (?:[eè]|hai|ti|abbiamo)|rifiutat[oa]|fallit[oa]|annullat[oa]|in sospeso|programmat[oa]',
      'fehlgeschlagen|abgelehnt|storniert|ausstehend|nicht',
      '[eé]chou[eé]e?|refus[eé]e?|annul[eé]e?|en attente|pas',
      'rechazad[oa]|fallid[oa]|cancelad[oa]|pendiente|no se',
    ],
  }),
} as const satisfies Record<string, RegExp>;
