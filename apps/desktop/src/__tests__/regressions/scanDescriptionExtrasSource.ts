import ts from 'typescript';
import type { CopyString } from './scanCopySource';

const HELP_NAME = /(?:help|hint|description|note)$/i;
const STOP_WORDS: ReadonlySet<string> = new Set(['a', 'an', 'the', 'your', 'to', 'of', 'and']);

type NodeParams = {
  readonly node: ts.Node;
};

type AttributeParams = NodeParams & {
  readonly name: string;
};

type TextParams = {
  readonly text: string;
};

type ActionParams = {
  readonly said: string;
  readonly action: string;
};

type Params = {
  readonly path: string;
  readonly text: string;
};

const stringOf = ({ node }: NodeParams): string | null => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ');
  }
  if (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    return stringOf({ node: node.expression });
  }
  return null;
};

const wordsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '' && !STOP_WORDS.has(word));

const textsIn = ({ node }: NodeParams): ReadonlyArray<string> => {
  if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text.trim() === '' ? [] : [node.text.trim()];
  }
  return node.getChildren().flatMap((child) => textsIn({ node: child }));
};

const attributeOf = ({ node, name }: AttributeParams): ts.JsxAttribute | undefined => {
  const element = ts.isJsxElement(node) ? node.openingElement : node;
  if (!ts.isJsxOpeningElement(element) && !ts.isJsxSelfClosingElement(element)) {
    return undefined;
  }
  return element.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
};

const repeatsAction = ({ said, action }: ActionParams): boolean => {
  const actionWords = wordsOf({ text: action });
  const saidWords = new Set(wordsOf({ text: said }));
  return actionWords.length >= 2 && actionWords.every((word) => saidWords.has(word));
};

export const scanDescriptionExtrasSource = ({ path, text }: Params): ReadonlyArray<CopyString> => {
  const source = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: Array<CopyString> = [];
  const visit = ({ node }: NodeParams) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      HELP_NAME.test(node.name.text) &&
      node.initializer !== undefined
    ) {
      const value = stringOf({ node: node.initializer });
      if (value !== null && /\s/.test(value.trim())) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push({
          path,
          line: line + 1,
          prop: 'constant',
          text: value.trim().replace(/\s+/g, ' '),
        });
      }
    }
    const isEmptyState =
      (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'EmptyState') ||
      (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'EmptyState');
    if (isEmptyState) {
      const actionNode = attributeOf({ node, name: 'action' })?.initializer;
      const actions = actionNode === undefined ? [] : textsIn({ node: actionNode });
      const said = ['title', 'description']
        .map((name) => attributeOf({ node, name })?.initializer)
        .flatMap((initializer) =>
          initializer !== undefined && ts.isStringLiteral(initializer) ? [initializer.text] : [],
        )
        .join(' ');
      if (actions.some((action) => repeatsAction({ said, action }))) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push({
          path,
          line: line + 1,
          prop: 'empty-state',
          text: `${said} | ${actions.join(' ')}`,
        });
      }
    }
    ts.forEachChild(node, (child) => visit({ node: child }));
  };
  visit({ node: source });
  return found;
};
