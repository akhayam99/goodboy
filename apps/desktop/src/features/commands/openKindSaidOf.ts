type Params = {
  readonly said: string;
  readonly isAnywhere?: boolean;
};

export type OpenKind = 'thread' | 'mail';

const VERB =
  /(?<![\p{L}\p{N}])(?:ask|look|dig|investigate|analy[sz]e|check|find|search|chiedi|domanda|fai|indaga|guarda|analizza|cerca|controlla|esamina|pregunta|haz|investiga|analiza|busca|demande|pose|cherche|examine|enquête|frag|stelle?|untersuche?|analysiere|suche?|prüfe)(?![\p{L}\p{N}])/iu;
const THING = String.raw`\s+(?:slack\s+|new\s+|open\s+)?(?:(e-?mail|mail|correo|courriel)|(?:thread|conversation|conversazione|discussione|hilo|fil|unterhaltung))(?![\p{L}\p{N}])`;
const POINTED = new RegExp(
  String.raw`^(?:\s+(?:a|una?|une|eine)\s+(?:question|domanda|pregunta|frage))?(?:\s+(?:about|into|in|at|su|sobre|en|sur|dans|über|zu|nach))?\s+(?:this|quest[oa]|est[ea]|cet(?:te)?|ce|diese[mnrs]?)${THING}`,
  'iu',
);
const POINTED_ANYWHERE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:this|that|quest[oa]|quel(?:l[oa])?|est[ea]|esa|cet(?:te)?|ce|diese[mnrs]?)${THING}`,
  'iu',
);

const pointedOf = ({ said, isAnywhere }: Required<Params>): RegExpExecArray | null => {
  if (isAnywhere) {
    return POINTED_ANYWHERE.exec(said);
  }
  const verb = VERB.exec(said);
  return verb === null ? null : POINTED.exec(said.slice(verb.index + verb[0].length));
};

export const openKindSaidOf = ({ said, isAnywhere = false }: Params): OpenKind | null => {
  const found = pointedOf({ said, isAnywhere });
  if (found === null) {
    return null;
  }
  return found[1] === undefined ? 'thread' : 'mail';
};
