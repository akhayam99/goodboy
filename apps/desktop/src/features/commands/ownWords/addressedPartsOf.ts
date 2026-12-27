type Params = {
  readonly text: string;
};

type AddressedPart = {
  readonly at: number;
  readonly from: number;
  readonly to: number;
};

const ROLE =
  '(?:lead|led|agente?|reviewer|implementer|planner|scout|tester|resolver|docs|helper|chat|sessione|session|domanda|question)';
const NAME = "[\\p{L}\\p{N}'’_-]+";
const IT_TO = `(?:al|allo|alla|all['’])\\s*(?:suo\\s+)?(?:${ROLE}(?:\\s+(?:di|che))?|${NAME}(?:\\s+(?:di|che)|(?=\\s*:)))`;
const IT_VERB =
  "(?:chiedi|chiedere|domanda|d[iì]['’]?|dici|dire|scrivi|scrivere|manda|invia|rispondi|ricorda|riferisci|comunica)";
const IT_OBJECT = '(?:\\s+(?:un|il)\\s+messaggio|\\s+anche|\\s+poi)?';
const IT_PRONOUN = '(?:chiedi|di|scrivi|rispondi|manda|ricorda)(?:gli|lle|le)(?:\\s+(?:di|che))?';
const IT_CHAT = `(?:chiedi|scrivi)\\s+(?:in|nella)\\s+chat(?:\\s+(?:del|della)\\s+${NAME})?(?:\\s+(?:di|che))?`;
const IT_PLAN =
  '(?:chiedi|richiedi|rimanda|fai)\\s+(?:indietro\\s+)?(?:(?:delle\\s+)?modifiche\\s+)?(?:al|il)\\s+piano';
const DENY = '(?:nega|rifiuta|deny|refuse|reject)(?:\\s+(?:that|it|this))?';
const EN_OWNER = '(?:the|its|his|her|their)';
const EN_ROLE = `${EN_OWNER}\\s+(?:${NAME}\\s+){0,2}?${ROLE}`;
const EN_NAMED = `${EN_OWNER}\\s+${NAME}(?:\\s+(?:to|that)|(?=\\s*:))`;
const EN_VERB = '(?:ask|tell|message|answer|write|write\\s+to|reply\\s+to|remind)';
const EN_OBJECT = '(?:\\s+(?:a|the)\\s+message\\s+to)?';
const EN_LINK = '(?:\\s+(?:to|that))?';
const EN_PRONOUN = `${EN_VERB}\\s+(?:him|her|it|them)${EN_LINK}`;
const EN_KNOW = `let\\s+${EN_ROLE}\\s+know(?:\\s+that)?`;
const EN_CHAT = `(?:ask|write)\\s+in\\s+(?:the\\s+)?(?:${NAME}\\s+)?chat`;
const EN_PLAN =
  '(?:(?:ask\\s+for|request)\\s+changes\\s+to\\s+the\\s+plan|send\\s+(?:back\\s+the\\s+plan|the\\s+plan\\s+back))';

const ADDRESS = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${[
    `${IT_VERB}${IT_OBJECT}\\s+${IT_TO}`,
    IT_PRONOUN,
    IT_CHAT,
    IT_PLAN,
    DENY,
    `${EN_VERB}${EN_OBJECT}\\s+(?:${EN_ROLE}${EN_LINK}|${EN_NAMED})`,
    EN_PRONOUN,
    EN_KNOW,
    EN_CHAT,
    EN_PLAN,
  ].join('|')})(?![\\p{L}\\p{N}])[\\s:,]*`,
  'giu',
);

const NEXT = /[\s,.;]*(?:(?:e|and)\s+)?(?:(?:poi|then)\s+)?$/iu;

export const addressedPartsOf = ({ text }: Params): ReadonlyArray<AddressedPart> => {
  const found = [...text.matchAll(ADDRESS)].map((match) => ({
    at: match.index,
    from: match.index + match[0].length,
  }));
  return found.map(({ at, from }, index) => {
    const next = found[index + 1]?.at ?? text.length;
    const to = next === text.length ? next : from + text.slice(from, next).replace(NEXT, '').length;
    return { at, from, to };
  });
};
