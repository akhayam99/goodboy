import { isCodeShaped } from './isCodeShaped';
import { MAIL_CODE_SHAPE } from './MAIL_CODE_SHAPE';
import { MAIL_CODE_WORDS } from './MAIL_CODE_WORDS';
import { MAIL_PLAIN_CODE } from './MAIL_PLAIN_CODE';

type Params = {
  readonly text: string;
  readonly isAutomatic: boolean;
};

type CandidateParams = {
  readonly text: string;
  readonly found: string;
  readonly at: number;
};

const CANDIDATE = new RegExp(
  String.raw`(?<![\p{L}\p{N}_/+#$€£]|\d[ \u00a0.,:-])(?:${MAIL_CODE_SHAPE})(?![\p{L}\p{N}_]|[.,:/-]\d|[ \u00a0]\d|[ \u00a0]?[€£$%])`,
  'gu',
);
const OTHER_NUMBER =
  /(?<!\p{L})(?:order|ordine|bestell\p{L}{0,12}|commande|pedido|invoice|fattura|rechnung\p{L}{0,8}|facture|factura|ticket|booking|prenotazione|tracking|sendung\p{L}{0,8}|spedizione|reference|riferimento|r[eé]f[eé]rence|referencia|referenz\p{L}{0,8}|pnr|customer|cliente|kunden\p{L}{0,8}|tel\.?|phone|telefono|telefon|t[eé]l[eé]phone|tel[eé]fono|call|chiama|n[.°º]|no\.|nr\.)\s{0,3}(?:number|numero|nummer|num[eé]ro|n[uú]mero|n\.|no\.|nr\.)?\s{0,3}[:#]?\s{0,3}$/iu;
const YEAR = /^(?:19|20)\d\d$/;
const STATED = /(?:[:=]|(?<!\p{L})(?:is|[eè]|ist|est|es))\s{0,4}$/iu;
const HANDED =
  /(?:[:=]|(?<!\p{L})(?:is|[eè]|ist|est|es|use|enter|type|usa|inserisci|utiliza|introduce|ingresa|gib|nutze|verwende|saisissez|utilisez|entrez))\s{1,4}$|[:=]\s{0,4}$/iu;
const NAMED_AFTER = /^\s{0,4}(?:is|[eè]|ist|est|es|to (?:verify|confirm|sign|log))(?!\p{L})/iu;
const AUTOMATIC_REACH = 100;
const PERSON_REACH = 40;
const NUMBER_REACH = 40;

const isAloneOnLine = ({ text, found, at }: CandidateParams): boolean => {
  const before = text.slice(Math.max(0, at - 8), at);
  const after = text.slice(at + found.length, at + found.length + 8);
  return /(?:^|\n)[ \t>*]{0,6}$/.test(before) && /^[ \t*.]{0,6}(?:\r?\n|$)/.test(after);
};

export const hasSecretCode = ({ text, isAutomatic }: Params): boolean => {
  const hasCue = MAIL_CODE_WORDS.strong.test(text) || MAIL_CODE_WORDS.weak.test(text);
  if (!hasCue) {
    return false;
  }
  const reach = isAutomatic ? AUTOMATIC_REACH : PERSON_REACH;
  for (const match of text.matchAll(CANDIDATE)) {
    const found = match[0];
    const at = match.index;
    const before = text.slice(Math.max(0, at - NUMBER_REACH), at);
    const end = at + found.length;
    const around = text.slice(Math.max(0, at - reach), end + reach).replace(MAIL_PLAIN_CODE, ' ');
    const isOther =
      !isCodeShaped({ found, isNamed: MAIL_CODE_WORDS.named.test(around) }) ||
      OTHER_NUMBER.test(before) ||
      (YEAR.test(found) && !STATED.test(before)) ||
      /^\d{3}$/.test(found);
    if (isOther) {
      continue;
    }
    const isWeaklyCued = MAIL_CODE_WORDS.weak.test(around);
    const isAlone = isAloneOnLine({ text, found, at });
    if (isAlone && (isWeaklyCued || MAIL_CODE_WORDS.strong.test(around))) {
      return true;
    }
    const cue = isAutomatic ? MAIL_CODE_WORDS.strong : MAIL_CODE_WORDS.personal;
    if (cue.test(around)) {
      return true;
    }
    const after = text.slice(end, end + NUMBER_REACH);
    if (isWeaklyCued && (HANDED.test(before) || NAMED_AFTER.test(after))) {
      return true;
    }
  }
  return false;
};
