const ARTIFACT_NOUNS =
  /\b(artifacts?|plans?|reports?|specs?|docs?|documents?|drafts?|proposals?|briefs?|versions?|v\d+|pian[oi]|bozza|bozze|documento|relazione|versione)\b/;

const MIN_TITLE_LENGTH = 4;

const TOKEN = /[\p{L}\p{N}]+/gu;

type NamedArtifact = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
}>;

type TokensParams = {
  readonly text: string;
};

const artifactWordsOf = ({ text }: TokensParams): ReadonlyArray<string> => text.match(TOKEN) ?? [];

type KindParams = {
  readonly words: ReadonlyArray<string>;
  readonly kind: string;
};

const isKindNamed = ({ words, kind }: KindParams): boolean => {
  const wanted = artifactWordsOf({ text: kind.toLowerCase() });
  if (wanted.length === 0) {
    return false;
  }
  const last = wanted.length - 1;
  for (let start = 0; start + wanted.length <= words.length; start += 1) {
    const isMatch = wanted.every((token, offset) => {
      const word = words[start + offset];
      return word === token || (offset === last && word === `${token}s`);
    });
    if (isMatch) {
      return true;
    }
  }
  return false;
};

type IsArtifactReferencedParams = {
  readonly text: string;
  readonly artifacts: ReadonlyArray<NamedArtifact>;
};

export const isArtifactReferenced = ({ text, artifacts }: IsArtifactReferencedParams): boolean => {
  const lowered = text.toLowerCase();
  if (ARTIFACT_NOUNS.test(lowered)) {
    return true;
  }
  const words = artifactWordsOf({ text: lowered });
  return artifacts.some(
    (artifact) =>
      lowered.includes(artifact.artifactId.toLowerCase()) ||
      isKindNamed({ words, kind: artifact.kind }) ||
      (artifact.title.length >= MIN_TITLE_LENGTH && lowered.includes(artifact.title.toLowerCase())),
  );
};
