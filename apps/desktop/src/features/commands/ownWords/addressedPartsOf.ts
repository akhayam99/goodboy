type Params = {
  readonly text: string;
};

type AddressedPart = {
  readonly at: number;
  readonly from: number;
  readonly to: number;
};

const ROLE = '(?:lead|led|agente?|reviewer|implementer|planner|scout|tester|chat)';
const NAME = "[\\p{L}\\p{N}'’_-]+";
const IT_TO = `(?:al|allo|alla|all['’])\\s*(?:suo\\s+)?(?:${ROLE}|(?!piano)${NAME})(?:\\s+(?:di|che))?`;
const IT_VERB =
  "(?:chiedi|chiedere|domanda|d[iì]['’]?|dici|dire|scrivi|scrivere|manda|invia|rispondi|ricorda|riferisci|comunica)";
const IT_OBJECT = '(?:\\s+(?:un|il)\\s+messaggio|\\s+anche|\\s+poi)?';
const IT_PRONOUN = '(?:chiedi|di|scrivi|rispondi|manda|ricorda)(?:gli|lle|le)(?:\\s+(?:di|che))?';
const IT_PLAN = 'piano';
const EN_NAME = `(?:the|its|his|her|their)\\s+(?:(?:${NAME}\\s+){0,2}?${ROLE}|${NAME})`;
const EN_VERB = '(?:ask|tell|message|answer|write|write\\s+to|reply\\s+to|remind)';
const EN_OBJECT = '(?:\\s+(?:a|the)\\s+message\\s+to)?';
const EN_LINK = '(?:\\s+(?:to|that))?';
const EN_PRONOUN = `${EN_VERB}\\s+(?:him|her|it|them)${EN_LINK}`;
const EN_PLAN = 'changes\\s+to\\s+the\\s+plan';

const ADDRESS = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${[
    `${IT_VERB}${IT_OBJECT}\\s+${IT_TO}`,
    IT_PRONOUN,
    IT_PLAN,
    `${EN_VERB}${EN_OBJECT}\\s+${EN_NAME}${EN_LINK}`,
    EN_PRONOUN,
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
  return found.flatMap(({ at, from }, index) => {
    const next = found[index + 1]?.at ?? text.length;
    const to = next === text.length ? next : from + text.slice(from, next).replace(NEXT, '').length;
    return to <= from ? [] : [{ at, from, to }];
  });
};
