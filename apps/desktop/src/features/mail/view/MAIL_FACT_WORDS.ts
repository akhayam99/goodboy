export const MAIL_FACT_WORDS = {
  parcel:
    /(?<![\p{L}])(?:shipped|shipment|parcel|package|delivery|delivered|arriving|spedit[oa]|spedizione|pacco|consegna|consegnat[oa])(?![\p{L}])/iu,
  parcelText: /(?:out for delivery|in consegna|your parcel|your package|il tuo pacco)/i,
  willArrive: /(?:will be|to be) delivered|sar[aà] consegnat/i,
  delivered: /(?<![\p{L}])(?:delivered|consegnat[oa])(?![\p{L}])/iu,
  onItsWay: /out for delivery|in consegna|arriv(?:es|ing) today|arriva oggi/i,
  shipped: /(?<![\p{L}])(?:shipped|spedit[oa]|on its way|in viaggio)(?![\p{L}])/iu,
  ordered: /order (?:confirmed|received)|ordine (?:confermato|ricevuto)/i,
  arrivalDay:
    /(?:arriv\w{0,6}|deliver\w{0,4}|consegn\w{0,6})\s{1,3}(?:(?:on|by|il|entro|previst[ao])\s{1,3}){0,2}(today|tomorrow|oggi|domani|(?:mon|tues|wednes|thurs|fri|satur|sun)day|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)/i,
  window:
    /(?:between|from|tra le|fra le|dalle)\s{1,2}(\d{1,2}[:.]\d{2})\s{1,2}(?:and|to|e le|alle|-)\s{1,2}(\d{1,2}[:.]\d{2})/i,
  payment:
    /(?<![\p{L}])(?:payment|paid|pagamento|pagato|sent you|you(?:'ve| have)? received|hai ricevuto|ti ha inviato|refund|rimborso|addebito|accredito)(?![\p{L}])/iu,
  incoming:
    /(?<![\p{L}])(?:sent you|you(?:'ve| have)? received|hai ricevuto|ti ha inviato|refund|rimborso|accredito)(?![\p{L}])/iu,
  paidTo:
    /(?:[Pp]aid|[Pp]ayment|[Ss]ent|[Pp]agato|[Pp]agamento)[^\n]{0,40}?\s(?:to|a)\s(\p{Lu}[\p{L}\d&'-]{0,30}(?: \p{Lu}[\p{L}\d&'-]{0,30}){0,3})/u,
  sentBy: /(\p{Lu}[\p{L}'-]{0,30}(?: \p{Lu}[\p{L}'-]{0,30}){0,3}) (?:sent you|ti ha inviato)/u,
  meetingTime:
    /(?<![\p{L}])(today|tomorrow|oggi|domani|(?:mon|tues|wednes|thurs|fri|satur|sun)day|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)(?![\p{L}])[^\n]{0,30}?(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/iu,
  merged: /(?<![\p{L}])merged(?![\p{L}])/iu,
} as const satisfies Record<string, RegExp>;
