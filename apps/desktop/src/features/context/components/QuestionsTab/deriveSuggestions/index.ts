const YES_NO_RE = /^\s*(should|shall|do you|does|did|can|could|is|are|was|were|may|would)\b/i;

const SEPARATORS = [' oppure ', ' or ', ' o '];

const NUMBER = /\d/;

const SKIP_TOKENS = new Set([
  'che',
  'cosa',
  'come',
  'the',
  'a',
  'an',
  'di',
  'da',
  'in',
  'su',
  'con',
  'per',
  'un',
  'una',
  'this',
  'that',
  'it',
]);

function cleanToken(raw: string): string {
  return raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim();
}

function isValueToken(token: string): boolean {
  if (token.length < 2) {
    return false;
  }
  return !SKIP_TOKENS.has(token.toLowerCase());
}

function lastWord(text: string): string {
  const words = text.trim().split(/\s+/);
  return cleanToken(words[words.length - 1] ?? '');
}

export const deriveSuggestions = (question: string): ReadonlyArray<string> => {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    return [];
  }
  const body = trimmed.replace(/\?+\s*$/, '').trim();
  const lower = body.toLowerCase();

  for (const sep of SEPARATORS) {
    const idx = lower.lastIndexOf(sep);
    if (idx <= 0) {
      continue;
    }
    const before = body.slice(0, idx);
    const rest = body.slice(idx + sep.length).trim();
    const optionA = lastWord(before);
    const optionB = cleanToken(rest);
    const isPlainChoice =
      !/\s/.test(rest) &&
      !/[,;:]\s*$/.test(before) &&
      NUMBER.test(optionA) === NUMBER.test(optionB) &&
      isValueToken(optionA) &&
      isValueToken(optionB);
    return isPlainChoice ? [optionA, optionB] : [];
  }

  if (YES_NO_RE.test(trimmed)) {
    return ['yes', 'no'];
  }
  return [];
};
