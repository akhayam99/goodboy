type Params = {
  readonly text: string;
};

const ASKS =
  /\?\s*$|^(?:come|cosa|che|chi|quale|quali|quanto|quanti|quante|quando|dove|perch[eé]|how|what|which|who|when|where|why|is|are|was|were|did|does|do|has|have|can|could)(?!\p{L})/iu;

export const isAskedOfAssistant = ({ text }: Params): boolean => ASKS.test(text.trim());
