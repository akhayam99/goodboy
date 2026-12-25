type Params = {
  readonly text: string;
};

const RULE_SYNTAX: ReadonlySet<string> = new Set([
  '*',
  '?',
  '(',
  ')',
  '[',
  ']',
  ',',
  '\\',
  '\n',
  '\r',
]);

export const isPlainRuleText = ({ text }: Params): boolean =>
  ![...text].some((character) => RULE_SYNTAX.has(character));
