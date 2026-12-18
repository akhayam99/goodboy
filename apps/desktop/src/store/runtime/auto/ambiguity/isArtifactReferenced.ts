const ARTIFACT_NOUNS =
  /\b(artifacts?|plans?|reports?|specs?|docs?|documents?|drafts?|proposals?|briefs?|versions?|v\d+|pian[oi]|bozza|bozze|documento|relazione|versione)\b/;

const MIN_TITLE_LENGTH = 4;

type NamedArtifact = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
}>;

type IsArtifactReferencedParams = {
  readonly text: string;
  readonly artifacts: ReadonlyArray<NamedArtifact>;
};

export const isArtifactReferenced = ({ text, artifacts }: IsArtifactReferencedParams): boolean => {
  const words = text.toLowerCase();
  if (ARTIFACT_NOUNS.test(words)) {
    return true;
  }
  return artifacts.some(
    (artifact) =>
      words.includes(artifact.artifactId.toLowerCase()) ||
      words.includes(artifact.kind.toLowerCase()) ||
      (artifact.title.length >= MIN_TITLE_LENGTH && words.includes(artifact.title.toLowerCase())),
  );
};
