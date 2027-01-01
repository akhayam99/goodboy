const MAX_PAGE_SAYS = 20_000;
const MAX_PAGE_SEARCHED = 200_000;
const MAX_QUIET_NAME = 2_000;
const SILENT = 'script,style,noscript,template,title,datalist';
const OUTER_PARTS = 'nav,header,footer,[role=navigation],[role=banner],[role=contentinfo]';
const NAMED_PARTS =
  'a[href],button,summary,input[type=submit],input[type=button],input[type=reset],[role=button],[role=link],[role=menuitem],[role=tab]';
const NATIVE_FIELDS = 'input,textarea,select';
const OWN_LINES = `br,button,[role=button],${NATIVE_FIELDS}`;
const CONTACTS = new Set([
  'email',
  'mail',
  'phone',
  'telephone',
  'tel',
  'mobile',
  'username',
  'login',
  'cellulare',
  'telefono',
  'utente',
  'telefon',
  'handynummer',
  'telefonnummer',
  'benutzername',
  'courriel',
  'utilisateur',
  'identifiant',
  'correo',
  'usuario',
  'celular',
  'telefone',
]);

const isVisible = (style) => !['hidden', 'collapse'].includes(style.visibility);

const isHiddenHost = (node) => {
  if (matches(node, FRAMES)) return isSeen(node) && !innerRootOf(node);
  if (!localOf(node).includes('-') || innerRootOf(node) || !isSeen(node)) return false;
  return clean(get(node, 'innerText')) === '' && ![...get(node, 'children')].some(isSeen);
};

const shownValueOf = (field) => {
  if (isSecret(field)) return '';
  if (isTag(field, 'select')) return [...field.selectedOptions].map((one) => one.text).join(' ');
  const type = get(field, 'type');
  if (['submit', 'button', 'reset'].includes(type)) return get(field, 'value');
  const isFixed = !!get(field, 'readOnly') || !!get(field, 'disabled');
  return isFixed && holdsText(field) ? get(field, 'value') : '';
};

const WORDS_OF_A_SENTENCE = 2;

const readLines = (root, pressed, box = root) => {
  const held = new Set(pathOf(pressed));
  const lines = [];
  const langs = new Set();
  let line = '';
  let plainLine = '';
  let ownWords = '';
  let hasOtherSite = false;
  let size = 0;
  let hasOwnText = false;
  let isPartlyRead = false;
  const cut = () => {
    const isSentence = tokensOf(ownWords).length >= WORDS_OF_A_SENTENCE;
    const text = clean(isSentence || hasAmountIn(line) ? line : plainLine, Infinity);
    if (text !== '') lines.push(text);
    size += text.length;
    line = '';
    plainLine = '';
    ownWords = '';
  };
  const add = (text, isLinkOutside = false) => {
    line += ` ${text ?? ''}`;
    if (!isLinkOutside) plainLine += ` ${text ?? ''}`;
  };
  const addNames = (node, isLinkOutside) => {
    add(givenNameOf(node), isLinkOutside);
    add(attr(node, 'placeholder'), isLinkOutside);
  };
  const visitAll = (node, place) => partsShownOf(node).forEach((child) => visit(child, place));
  const visit = (node, place) => {
    if (size + line.length > MAX_PAGE_SEARCHED) {
      isPartlyRead = true;
      return;
    }
    if (get(node, 'nodeType') === Node.TEXT_NODE) {
      if (!place.isVisible) return;
      add(node.textContent, place.isLinkOutside);
      if (!place.isLinkOutside) ownWords += ` ${node.textContent}`;
      if (!place.isPressable && clean(node.textContent) !== '') hasOwnText = true;
      return;
    }
    if (!isElement(node) || matches(node, SILENT)) return;
    const style = getComputedStyle(node);
    if (style.display === 'none') return;
    const isInside = place.isInside || node === box;
    if (isHiddenHost(node)) isPartlyRead = true;
    if (matches(node, FRAMES) && !innerRootOf(node)) {
      hasOtherSite ||= isInside && isSeen(node);
      return;
    }
    const isQuiet = (place.isQuiet || matches(node, OUTER_PARTS)) && !held.has(node);
    const isPressable = matches(node, NAMED_PARTS);
    const isLinkOutside = place.isLinkOutside || (isPressable && !isInside);
    const isBlock = !/^(inline|contents|ruby)/.test(style.display) || matches(node, OWN_LINES);
    if (isBlock) cut();
    if (isQuiet && isPressable) {
      const name = clean(`${givenNameOf(node)} ${visibleOf(node)}`, MAX_QUIET_NAME);
      if (hasAmountIn(name)) add(name);
    } else {
      const inner = isTag(node, 'iframe') ? innerRootOf(node) : null;
      if (isVisible(style)) {
        [node, inner && get(inner, 'documentElement')]
          .filter(Boolean)
          .map(langOf)
          .filter(Boolean)
          .forEach((lang) => langs.add(lang));
        if (isPressable || matches(node, PRINTED_FIELDS)) addNames(node, isLinkOutside);
      }
      if (matches(node, NATIVE_FIELDS)) add(shownValueOf(node), isLinkOutside);
      else if (!get(node, 'isContentEditable'))
        visitAll(node, {
          isQuiet,
          isInside,
          isLinkOutside,
          isPressable: place.isPressable || isPressable,
          isVisible: isVisible(style),
        });
    }
    if (isBlock) cut();
  };
  visit(root, {
    isQuiet: false,
    isInside: false,
    isLinkOutside: false,
    isPressable: false,
    isVisible: true,
  });
  cut();
  return { lines, langs: [...langs], hasOwnText, isPartlyRead, hasOtherSite };
};

const isInOuterPart = (node, held) =>
  pathOf(node).some((one) => isElement(one) && matches(one, OUTER_PARTS) && !held.has(one));

const hasLoneContact = (e, box) => {
  const held = new Set(pathOf(e));
  const fields = belowOf(formOf(around(e).subject) ?? box, PRINTED_FIELDS).filter(
    (f) => holdsText(f) && isSeen(f) && !isInOuterPart(f, held),
  );
  const asked = fields.filter(
    (f) => attr(f, 'type') !== 'search' && attr(f, 'role') !== 'searchbox',
  );
  if (asked.length !== 1) return false;
  const [lone] = asked;
  const words = ['type', 'autocomplete', 'name', 'id'].map((name) => attr(lone, name) ?? '');
  return (
    isSecret(lone) || tokensOf([...words, nameOf(lone)].join(' ')).some((one) => CONTACTS.has(one))
  );
};

const CLOSED_WORDS = byFirstWord(JSON.parse(closed || '[]'));

const closedWordsIn = (text) => {
  const tokens = tokensOf(text);
  const found = tokens.map((_, at) =>
    tokens.slice(at, at + lengthAt(tokens, at, CLOSED_WORDS)).join(' '),
  );
  return [...new Set(found.filter(Boolean))].sort();
};

const textOfLines = (lines) => lines.join('\n');

const shownNamesOf = (e) => {
  if (isEditable(e)) return surroundOf(e).buttons;
  const { subject, carriers } = around(e);
  return [e, subject, ...carriers]
    .filter((one) => !isLink(one))
    .flatMap((one) => [nameOf(one), visibleOf(one)]);
};

const signsInDialogs = (e) => {
  const lines = dialogsOf(e).flatMap((dialog) => [
    givenNameOf(dialog),
    heldNameOf(dialog, 'aria-describedby'),
    ...readLines(dialog, e).lines,
  ]);
  return signsOf(lines.filter(Boolean).map((line) => line.replace(UNSEEN, '')));
};

const dialogPrintOf = ({ money, access }) =>
  json([...new Set([...money, ...access].map(({ line }) => line))].map(withoutClocks));

const readingOf = (e) => {
  const body = get(document, 'body');
  const box = pathOf(e).find((node) => isElement(node) && node !== e && matches(node, AROUND));
  const page = readLines(body, e, box ?? null);
  const part = box ? readLines(box, e) : null;
  const isPartAlone = !!part && (part.hasOwnText || surroundOf(e).hasField);
  const says = textOfLines(page.lines);
  const near = isPartAlone ? textOfLines(part.lines) : '';
  const signs = signsOf(page.lines.map((line) => line.replace(UNSEEN, '')));
  const asked = signsInDialogs(e);
  const facts = {
    says: says.slice(0, MAX_PAGE_SAYS),
    near: near.slice(0, MAX_PAGE_SAYS),
    isPartlyRead: page.isPartlyRead || says.length > MAX_PAGE_SAYS,
    langs: page.langs,
    money: signs.money[0]?.quote ?? '',
    access: signs.access[0]?.quote ?? '',
    hasLoneContact: hasLoneContact(e, box ?? body),
    hasAmount: signs.hasAmount,
    hasAmountInName: shownNamesOf(e).some(hasAmountIn),
    hasOtherSite: !!part?.hasOtherSite,
    dialogMoney: asked.money[0]?.quote ?? '',
    dialogAccess: asked.access[0]?.quote ?? '',
  };
  const shown = new Set([...signs.money, ...signs.access].map(({ line }) => line));
  const print = json([
    [...shown].map(withoutClocks),
    closedWordsIn(near || says),
    facts.isPartlyRead,
    facts.langs,
    facts.hasLoneContact,
    facts.hasOtherSite,
  ]);
  return { facts, print, dialog: dialogPrintOf(asked) };
};
