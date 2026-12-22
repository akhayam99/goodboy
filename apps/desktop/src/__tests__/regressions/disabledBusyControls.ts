import ts from 'typescript';

const CONTROLS: ReadonlySet<string> = new Set([
  'Button',
  'IconButton',
  'GhostActionButton',
  'CardAction',
]);
const BUSY_NAME = /^(?:busy\w*|pending\w*|isBusy|isPending|isRunning|is[A-Z]\w*ing)$/;
const BUSY_MARKS: ReadonlySet<string> = new Set(['isBusy', 'busy']);

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

type NodeParams = {
  readonly node: ts.Node;
};

type OpeningParams = {
  readonly opening: Opening;
};

type AttributeParams = OpeningParams & {
  readonly name: string;
};

type SourceParams = {
  readonly text: string;
};

const attributeOf = ({ opening, name }: AttributeParams): ts.JsxAttribute | undefined =>
  opening.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );

const readsBusyFact = ({ node }: NodeParams): boolean => {
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const operand = node.operand;
    const isDirectFact =
      (ts.isIdentifier(operand) && BUSY_NAME.test(operand.text)) ||
      (ts.isPropertyAccessExpression(operand) && BUSY_NAME.test(operand.name.text));
    if (isDirectFact) {
      return false;
    }
  }
  if (ts.isIdentifier(node) && BUSY_NAME.test(node.text)) {
    return true;
  }
  if (ts.isPropertyAccessExpression(node) && BUSY_NAME.test(node.name.text)) {
    return true;
  }
  return (
    ts.forEachChild(node, (child) => (readsBusyFact({ node: child }) ? true : undefined)) === true
  );
};

const isBusyMark = ({ opening }: OpeningParams): boolean =>
  opening.attributes.properties.some(
    (property) => ts.isJsxAttribute(property) && BUSY_MARKS.has(property.name.getText()),
  );

const openingOf = ({ node }: NodeParams): Opening | undefined => {
  if (ts.isJsxSelfClosingElement(node)) {
    return node;
  }
  if (ts.isJsxElement(node)) {
    return node.openingElement;
  }
  return undefined;
};

const siblingMarks = ({ node }: NodeParams): boolean => {
  const parent = node.parent;
  if (!ts.isJsxElement(parent) && !ts.isJsxFragment(parent)) {
    return false;
  }
  return parent.children.some((child) => {
    const opening = openingOf({ node: child });
    return opening !== undefined && isBusyMark({ opening });
  });
};

const LEAVES_ONLY =
  /^\{\s*(?:\w+\.)?(?:on)?(?:cancel|dismiss|done|quit|close|back|leave|open|reset)\s*\}$/i;

type WorkParams = SourceParams & {
  readonly file: string;
};

const NAMED_HANDLER = /^\{\s*(?:\w+\.)*(\w+)\s*\}$/;

const isDeclaredVoid = ({ text, file }: WorkParams): boolean => {
  const name = NAMED_HANDLER.exec(text)?.[1];
  if (name === undefined) {
    return false;
  }
  return new RegExp(`\\b${name}\\??:\\s*\\([^)]*\\)\\s*=>\\s*void\\b`).test(file);
};

const startsWork = ({ text, file }: WorkParams): boolean => {
  if (LEAVES_ONLY.test(text) || isDeclaredVoid({ text, file })) {
    return false;
  }
  const isInlineArrow = /^\{\s*(?:async\s*)?\([^)]*\)\s*=>/.test(text);
  if (!isInlineArrow) {
    return true;
  }
  return /\b(?:void|await|async)\b|\.then\(/.test(text);
};

const isOffender = ({ opening, file }: OpeningParams & { readonly file: string }): boolean => {
  if (!CONTROLS.has(opening.tagName.getText())) {
    return false;
  }
  const disabled = attributeOf({ opening, name: 'disabled' });
  const initializer = disabled?.initializer;
  if (initializer === undefined || !ts.isJsxExpression(initializer)) {
    return false;
  }
  if (initializer.expression === undefined || !readsBusyFact({ node: initializer.expression })) {
    return false;
  }
  const click = attributeOf({ opening, name: 'onClick' })?.initializer;
  if (click === undefined || !startsWork({ text: click.getText(), file })) {
    return false;
  }
  if (isBusyMark({ opening })) {
    return false;
  }
  const owner = ts.isJsxOpeningElement(opening) ? opening.parent : opening;
  return !siblingMarks({ node: owner });
};

export const disabledBusyControls = ({ text }: SourceParams): ReadonlyArray<number> => {
  const source = ts.createSourceFile(
    'file.tsx',
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const lines: number[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      isOffender({ opening: node, file: text })
    ) {
      lines.push(source.getLineAndCharacterOfPosition(node.getStart()).line + 1);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
};
