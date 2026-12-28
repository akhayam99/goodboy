import { phrasePatternOf } from './phrasePatternOf';

const BETWEEN = "(?:[\\p{L}\\d&'’-]{1,24} ){0,3}";
const DAY = '\\d{1,2}(?:st|nd|rd|th|er|°|º)?';
const MONTH =
  '(?:jan|gen|ene|feb|f[eé]v|m[aä]r|a[pvb]r|ma[yigj]|ju[nil]|giu|lug|a[ug]g|ago|ao[uû]|se[pt]|o[ctk]t|nov|d[eé][cz]|di[ce])\\p{L}{0,7}';
const DATE = `(?:${DAY}[. ]{1,2}(?:of |de )?${MONTH}|${MONTH}\\.? ${DAY}|\\d{1,4}[./-]\\d{1,2}[./-]\\d{1,4})`;
const MANY_DAYS = '(?:1[4-9]|[2-9]\\d|1\\d\\d)';

export const MAIL_ACCOUNT_CHECK = {
  account: phrasePatternOf({
    phrases: [
      `(?:verify|confirm|validate) (?:your|the|my) ${BETWEEN}(?:account|identity)`,
      '(?:account|identity) verification|verification of your (?:account|identity)',
      `(?:conferma(?:re)?|verifica(?:re)?) (?:il tuo |la tua |l.)?${BETWEEN}(?:account|identit[aà])`,
      '(?:conferma|verifica) (?:del tuo account|della tua identit[aà]|dell.(?:account|identit[aà]))',
      `(?:best[aä]tig|verifizier)\\p{L}{0,4} (?:sie )?(?:ihre?|deine?) ${BETWEEN}(?:\\p{L}{0,20}konto|identit[aä]t)`,
      `(?:confirme[zr]|v[eé]rifie[zr]) votre ${BETWEEN}(?:compte|identit[eé])`,
      `(?:verifi(?:ca|car|que)|confirm(?:a|ar|e)) (?:tu|su) ${BETWEEN}(?:cuenta|identidad)`,
    ],
  }),
  asks: phrasePatternOf({
    phrases: [
      '(?:click|tap) (?:\\p{L}{1,8} ){0,3}to (?:sign|log) ?in',
      `(?:verify|confirm) (?:your|the|my) ${BETWEEN}(?:account|identity|e-?mail(?: address)?|address)`,
      `(?:conferma|verifica) (?:il tuo |la tua )?${BETWEEN}(?:account|identit[aà]|indirizzo(?: e-?mail)?|e-?mail)`,
      `best[aä]tig\\p{L}{0,4} (?:sie )?(?:ihre?|deine?) ${BETWEEN}(?:\\p{L}{0,20}konto|identit[aä]t|e-?mail\\p{L}{0,10}(?:-adresse)?)`,
      `(?:confirmez|v[eé]rifiez) votre ${BETWEEN}(?:compte|identit[eé]|adresse|e-?mail)`,
      `(?:verifica|confirma) tu ${BETWEEN}(?:cuenta|identidad|correo|direcci[óo]n)`,
    ],
  }),
  deadline: phrasePatternOf({
    phrases: [
      `(?:by|before|until|not? later than|due(?: on| by)?|entro|bis(?: zum)?|vor dem|avant|d.ici|antes del?|hasta)\\s{1,3}(?:the |il |le |au |el |al )?${DATE}`,
      `(?:deadline|scadenza|frist|date limite|fecha l[ií]mite)[^\\n]{0,60}? ${DATE}`,
      `(?:within|entro|innerhalb von|binnen|sous|dans(?: les)?|en un plazo de)\\s{1,3}(?:the next |i prossimi )?${MANY_DAYS} (?:days|giorni|tagen?|jours|d[ií]as)`,
    ],
  }),
  entry:
    /passwor[dt]|magic|mot de passe|contrase[nñ]a|(?<!\p{L})otp(?!\p{L})|one[- ]time|monouso|einmal/iu,
} as const satisfies Record<string, RegExp>;
