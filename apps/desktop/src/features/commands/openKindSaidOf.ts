type Params = {
  readonly said: string;
  readonly isAnywhere?: boolean;
};

export type OpenKind = 'thread' | 'mail';

const VERB =
  /(?<![\p{L}\p{N}])(?:ask|look|dig|investigate|analy[sz]e|check|find|search|chiedi|domanda|fai|indaga|guarda|analizza|cerca|controlla|esamina|pregunta|haz|investiga|analiza|busca|demande|pose|cherche|examine|enquête|frag|stelle?|untersuche?|analysiere|suche?|prüfe)(?![\p{L}\p{N}])/iu;
const THING = String.raw`(?:slack\s+|new\s+|open\s+)?(?:(e-?mail|mail|correo|courriel)|(?:thread|conversation|conversazione|discussione|hilo|fil|unterhaltung))(?![\p{L}\p{N}])`;
const THIS = String.raw`(?:(?:this|quest[oa]|est[ea]|cet(?:te)?|ce|diese[mnrs]?)\s+|quest['’]\s?)`;
const THAT = String.raw`(?:(?:that|quel(?:l[oa])?|es[ea])\s+|quell['’]\s?)`;
const QUESTION = String.raw`(?:\s+(?:a|una?|une|eine)\s+(?:question|domanda|pregunta|frage))?`;
const ABOUT = String.raw`\s+(?:about|into|in|at|su|sobre|en|sur|dans|über|zu|nach)`;
const POINTED = new RegExp(
  String.raw`^${QUESTION}(?:(?:${ABOUT})?\s+${THIS}|${ABOUT}\s+${THAT})${THING}`,
  'iu',
);
const POINTED_ANYWHERE = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${THIS}|${THAT})${THING}`, 'iu');

const pointedOf = ({ said, isAnywhere }: Required<Params>): RegExpExecArray | null => {
  const verb = VERB.exec(said);
  const found = verb === null ? null : POINTED.exec(said.slice(verb.index + verb[0].length));
  return found === null && isAnywhere ? POINTED_ANYWHERE.exec(said) : found;
};

export const openKindSaidOf = ({ said, isAnywhere = false }: Params): OpenKind | null => {
  const found = pointedOf({ said, isAnywhere });
  if (found === null) {
    return null;
  }
  return found[1] === undefined ? 'thread' : 'mail';
};
