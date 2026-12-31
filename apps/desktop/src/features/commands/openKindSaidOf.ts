type Params = { readonly said: string };

export type OpenKind = 'thread' | 'mail';

const VERB =
  /(?<![\p{L}\p{N}])(?:ask|look|dig|investigate|analy[sz]e|check|find|search|chiedi|domanda|fai|indaga|guarda|analizza|cerca|controlla|esamina|pregunta|haz|investiga|analiza|busca|demande|pose|cherche|examine|enquête|frag|stelle?|untersuche?|analysiere|suche?|prüfe)(?![\p{L}\p{N}])/iu;
const POINTED =
  /^(?:\s+(?:a|una?|une|eine)\s+(?:question|domanda|pregunta|frage))?(?:\s+(?:about|into|in|at|su|sobre|en|sur|dans|über|zu|nach))?\s+(?:this|quest[oa]|est[ea]|cet(?:te)?|ce|diese[mnrs]?)\s+(?:slack\s+|new\s+|open\s+)?(?:(e-?mail|mail|correo|courriel)|(?:thread|conversation|conversazione|discussione|hilo|fil|unterhaltung))(?![\p{L}\p{N}])/iu;

export const openKindSaidOf = ({ said }: Params): OpenKind | null => {
  const verb = VERB.exec(said);
  const found = verb === null ? null : POINTED.exec(said.slice(verb.index + verb[0].length));
  if (found === null) {
    return null;
  }
  return found[1] === undefined ? 'thread' : 'mail';
};
