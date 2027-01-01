const G = (globalThis[store] ??= {
  id: Math.random().toString(36).slice(2, 8),
  n: 0,
  byRef: new Map(),
  refOf: new WeakMap(),
  scene: null,
  prints: new Map(),
  staged: null,
  watch: null,
});
const MAX_PRINTS = 8;
const json = JSON.stringify.bind(JSON);
const clean = (v, n = 200) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const SECRET_WORDS = JSON.parse(secrets || '[]');
const UNSEEN = /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff]/g;
const tokensOf = (text) =>
  String(text ?? '')
    .replace(UNSEEN, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const isSecretText = (text) => {
  const tokens = tokensOf(text);
  return SECRET_WORDS.some(({ words, prefix }) =>
    tokens.some((_, at) =>
      words.every((word, i) => {
        const token = tokens[at + i];
        const mayPrefix = prefix && i === words.length - 1 && word.length > 3;
        return mayPrefix ? token?.startsWith(word) : token === word;
      }),
    ),
  );
};
const MAX_FIELDS = 60;
const CUSTOM_FIELDS =
  '[contenteditable=""],[contenteditable=true],[role=textbox],[role=combobox],[role=searchbox],[role=checkbox],[role=switch],[role=radio]';
const OWN_CONTROLS =
  'input,select,textarea,button,option,output,[contenteditable=""],[contenteditable=true],[role=textbox],[role=combobox],[role=searchbox],[role=listbox],[role=checkbox],[role=switch],[role=radio],[role=button]';
const SELECTOR =
  'a[href],button,input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=menuitem],[role=tab],[role=option],[role=checkbox],[role=switch],[role=radio],[role=combobox],[role=textbox],[role=searchbox],[contenteditable=""],[contenteditable=true],[aria-expanded],[aria-haspopup]';
const TEXT_TYPES = [
  '',
  'text',
  'search',
  'email',
  'url',
  'tel',
  'number',
  'password',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
];
const HOOK_ATTRIBUTES = [
  'data-method',
  'data-turbo-method',
  'data-confirm',
  'data-turbo-confirm',
  'ping',
  'onclick',
  'onchange',
  'data-action',
];
const HOOK_PREFIXES = ['wire:', 'x-on:', '@'];
const HX_METHOD = /^(data-)?hx-(get|post|put|patch|delete)$/;
const METHOD_ATTRIBUTES = [
  'data-method',
  'data-turbo-method',
  'data-confirm',
  'data-turbo-confirm',
];
const SENT_ATTRIBUTES = [
  'href',
  'xlink:href',
  'target',
  'download',
  'type',
  'name',
  'value',
  'form',
  'method',
  'action',
  'enctype',
  'onsubmit',
  'formaction',
  'formmethod',
  'formtarget',
  'formenctype',
];
const PRINTED_FIELDS = `input,textarea,select,[contenteditable],${CUSTOM_FIELDS}`;
const elementsOf = (form) => [...get(form, 'elements')];
const SKIPPED_FIELDS = ['hidden', 'submit', 'button', 'reset', 'image', 'file'];

const frameOf = (node) => {
  const own = get(node, 'nodeType') === Node.DOCUMENT_NODE ? node : get(node, 'ownerDocument');
  const view = own === document ? null : get(own, 'defaultView');
  return view?.frameElement ?? null;
};

const FRAMES = 'iframe,frame,fencedframe,object,embed';

const innerRootOf = (node) => {
  if (!isTag(node, 'iframe')) return get(node, 'shadowRoot') ?? null;
  const inner = isSeen(node) ? get(node, 'contentDocument') : null;
  const isSameSite = !!inner && get(inner, 'defaultView')?.origin === site;
  return isSameSite && get(inner, 'body') ? inner : null;
};

const rootsOf = (root) => {
  const found = [root];
  for (const node of queryAll(root, '*')) {
    const inner = innerRootOf(node);
    if (inner) found.push(...rootsOf(inner));
  }
  return found;
};

const belowOf = (box, selector) => {
  const own = isElement(box) ? innerRootOf(box) : null;
  return [...rootsOf(box), ...(own ? rootsOf(own) : [])].flatMap((r) => queryAll(r, selector));
};

const isSeen = (e) => {
  const r = call(e, 'getBoundingClientRect');
  const s = getComputedStyle(e);
  return (
    r.width > 1 &&
    r.height > 1 &&
    s.visibility !== 'hidden' &&
    s.display !== 'none' &&
    Number(s.opacity) > 0.05
  );
};

const isShown = (e) => {
  if (get(e, 'hidden') || attr(e, 'aria-hidden') === 'true') return false;
  const s = getComputedStyle(e);
  return s.display !== 'none' && s.visibility !== 'hidden';
};

const partsShownOf = (node) => {
  const inner = innerRootOf(node);
  if (inner) return isTag(node, 'iframe') ? [get(inner, 'body')] : [...get(inner, 'childNodes')];
  const given = isTag(node, 'slot') ? call(node, 'assignedNodes', { flatten: true }) : [];
  return given.length > 0 ? given : [...get(node, 'childNodes')];
};

const labelTextOf = (node, isRoot = false) => {
  if (get(node, 'nodeType') === Node.TEXT_NODE) return node.textContent;
  if (!isElement(node)) return '';
  if (!isRoot && (matches(node, OWN_CONTROLS) || !isShown(node))) return '';
  return partsShownOf(node)
    .map((child) => labelTextOf(child))
    .join(' ');
};

const seenTextOf = (e) => {
  const text = clean(get(e, 'innerText'));
  const slotted = clean(
    queryAll(e, 'slot')
      .flatMap((slot) => slot.assignedNodes({ flatten: true }))
      .map((node) => labelTextOf(node))
      .join(' '),
  );
  return text.includes(slotted) ? text : clean(`${text} ${slotted}`);
};

const heldNameOf = (e, holding) => {
  const root = call(e, 'getRootNode');
  const text = (attr(e, holding) ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => {
      const holder = call(root, 'getElementById', id);
      return holder && holder !== e ? labelTextOf(holder, true) : '';
    })
    .join(' ');
  return clean(text);
};

const givenNameOf = (e) => heldNameOf(e, 'aria-labelledby') || clean(attr(e, 'aria-label'));

const nameOf = (e) => {
  const given = givenNameOf(e);
  if (given) return given;
  const labels = get(e, 'labels');
  if (labels?.length) {
    const text = clean([...labels].map((l) => labelTextOf(l)).join(' '));
    if (text) return text;
  }
  if (isTag(e, 'input') && ['submit', 'button', 'reset'].includes(e.type))
    return clean(e.value || e.type);
  const text = matches(e, 'input,textarea,select') ? '' : seenTextOf(e);
  return (
    text ||
    clean(attr(e, 'title')) ||
    clean(attr(e, 'placeholder')) ||
    clean(queryAll(e, 'img[alt]')[0]?.alt) ||
    clean(queryAll(e, 'svg title')[0]?.textContent)
  );
};

const isSubmitControl = (e) =>
  (isTag(e, 'button') && e.type !== 'button' && e.type !== 'reset') ||
  (isTag(e, 'input') && ['submit', 'image'].includes(e.type));

const isSecret = (e) => {
  const type = (attr(e, 'type') ?? '').toLowerCase();
  const complete = (attr(e, 'autocomplete') ?? '').toLowerCase();
  return (
    type === 'password' ||
    /(^|\s)(cc-|one-time-code|current-password|new-password)/.test(complete) ||
    isSecretText(`${attr(e, 'name') ?? ''} ${attr(e, 'id') ?? ''} ${nameOf(e)}`)
  );
};

const isFileField = (e) => isTag(e, 'input') && get(e, 'type') === 'file';

const fileNamesOf = (e) => [...(get(e, 'files') ?? [])].map(({ name }) => name);

const valueOf = (e) => {
  if (isSecret(e)) return '';
  if (isFileField(e)) return clean(fileNamesOf(e).join(', '));
  if (get(e, 'isContentEditable')) return clean(get(e, 'innerText'));
  if (isTag(e, 'select')) return clean(e.selectedOptions[0]?.text);
  if (['checkbox', 'radio'].includes(get(e, 'type'))) return '';
  return clean(get(e, 'value'));
};

const holdsText = (e) =>
  !!get(e, 'isContentEditable') ||
  isTag(e, 'textarea') ||
  (isTag(e, 'input') && TEXT_TYPES.includes((attr(e, 'type') ?? '').toLowerCase()));

const rawOf = (e) => {
  if (isSecret(e) || !holdsText(e)) return '';
  return String((get(e, 'isContentEditable') ? get(e, 'innerText') : get(e, 'value')) ?? '');
};

const wholeOf = (e) => (get(e, 'isContentEditable') ? rawOf(e).trim() : rawOf(e));

const heldBy = (e) => (wholeOf(e).trim() === '' ? 0 : [...wholeOf(e)].length);

const MAX_SENT = 64_000;

const capped = (text) => (text.length > MAX_SENT ? [...text].slice(0, MAX_SENT).join('') : text);

const holdsMore = (e) =>
  !!get(e, 'isContentEditable') &&
  queryAll(e, 'img,svg,video,audio,canvas,table,iframe,hr,[contenteditable=false]').length > 0;

const changeOf = (e, text, to) => {
  const held = wholeOf(e);
  if (text === '' && to === '') return {};
  const [before, after] = [held, text].map((one) => [...clean(one, Infinity)]);
  if (to !== 'all' || held === '') return { adds: [...text].length };
  let head = 0;
  while (head < before.length && before[head] === after[head]) head += 1;
  let tail = 0;
  while (
    tail < Math.min(before.length, after.length) - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  )
    tail += 1;
  return { adds: Math.max(0, after.length - head - tail) };
};

const isListed = (f) => {
  const type = (attr(f, 'type') ?? '').toLowerCase();
  return !SKIPPED_FIELDS.includes(type) && isSeen(f);
};

const fieldOf = (f) => {
  const type = (attr(f, 'type') ?? '').toLowerCase();
  const role = (attr(f, 'role') ?? '').toLowerCase();
  const isTick =
    type === 'checkbox' || type === 'radio' || ['checkbox', 'switch', 'radio'].includes(role);
  const label = nameOf(f) || clean(attr(f, 'name')) || type || role || f.tagName.toLowerCase();
  if (isSecret(f)) return { label, value: 'hidden' };
  if (!isTick) return { label, value: valueOf(f) || clean(get(f, 'innerText')) };
  const isOn = f.tagName === 'INPUT' ? f.checked : attr(f, 'aria-checked') === 'true';
  return { label, value: isOn ? 'on' : 'off' };
};

const fieldsOf = (form, skipped) => {
  const native = elementsOf(form).filter(
    (f) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName) && isListed(f),
  );
  const custom = queryAll(form, CUSTOM_FIELDS).filter(
    (f) =>
      !native.includes(f) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName) && isListed(f),
  );
  const all = [...native, ...custom].filter((f) => !skipped.includes(f));
  return {
    fields: all.slice(0, MAX_FIELDS).map(fieldOf),
    more: Math.max(0, all.length - MAX_FIELDS),
  };
};

const baseOf = (e) => get(e, 'baseURI');

const addressOf = (form) => {
  const action = get(form, 'action');
  return typeof action === 'string'
    ? action
    : new URL(attr(form, 'action') ?? '', baseOf(form)).href;
};

const baseTargetOf = (e) =>
  attr(queryAll(get(e, 'ownerDocument'), 'base[target]')[0], 'target') ?? '';

const formOf = (e) => (isTag(e, 'form') ? e : (get(e, 'form') ?? call(e, 'closest', 'form')));

const readForm = (e, skipped = []) => {
  const form = formOf(e);
  if (!form) return null;
  const { fields, more } = fieldsOf(form, skipped);
  const submit = isSubmitControl(e) ? e : elementsOf(form).find(isSubmitControl);
  const target = attr(submit, 'formtarget') ?? attr(form, 'target') ?? baseTargetOf(form);
  return {
    form,
    submit,
    facts: {
      method: (attr(submit, 'formmethod') ?? attr(form, 'method') ?? 'get').toLowerCase(),
      action: attr(submit, 'formaction') == null ? addressOf(form) : String(submit.formAction),
      hasSubmit: !!submit,
      target: target.trim().toLowerCase(),
      fields,
      more,
    },
  };
};

const NOT_FORWARDED = 'button,a[href],input,select,textarea';

const isHook = (name) =>
  HOOK_ATTRIBUTES.includes(name) ||
  HX_METHOD.test(name) ||
  HOOK_PREFIXES.some((prefix) => name.startsWith(prefix));

const hasHook = (e) => [...get(e, 'attributes')].some((a) => isHook(a.name));

const hasMethod = (e) =>
  [...get(e, 'attributes')].some(
    ({ name }) => METHOD_ATTRIBUTES.includes(name) || HX_METHOD.test(name),
  );

const isLink = (e) => rawHrefOf(e) !== null;

const pathOf = (e) => {
  const path = [];
  let node = e;
  while (node) {
    path.push(node);
    node =
      get(node, 'assignedSlot') ??
      get(node, 'parentNode') ??
      (get(node, 'nodeType') === Node.DOCUMENT_FRAGMENT_NODE ? get(node, 'host') : frameOf(node));
  }
  return path;
};

const framesOf = (e) =>
  pathOf(e)
    .filter((node) => get(node, 'nodeType') === Node.DOCUMENT_NODE && node !== document)
    .map((inner) => get(inner, 'URL'));

const langOf = (e) => clean(attr(e, 'lang') ?? attr(e, 'xml:lang')).toLowerCase();

const langsOf = (nodes) => [...new Set(nodes.filter(isElement).map(langOf).filter(Boolean))];

const around = (e) => {
  const carriers = new Set();
  const controls = new Set();
  const visit = (start) => {
    const interactive = [];
    for (const node of pathOf(start).filter(isElement)) {
      if (node !== start && (matches(node, SELECTOR) || isLink(node))) carriers.add(node);
      const control = isTag(node, 'label') ? node.control : null;
      const root = call(node, 'getRootNode');
      if (control && control !== start && !controls.has(control) && !interactive.includes(root)) {
        controls.add(control);
        visit(control);
      }
      if (matches(node, NOT_FORWARDED)) interactive.push(root);
    }
  };
  visit(e);
  const [subject = e, ...others] = controls;
  const all = new Set([...carriers, ...others]);
  all.delete(e);
  all.delete(subject);
  return { subject, carriers: [...all] };
};

const visibleOf = (e) => {
  if (isTag(e, 'input') && ['submit', 'button', 'reset'].includes(e.type)) return clean(e.value);
  return matches(e, 'input,textarea,select') ? '' : seenTextOf(e);
};

const isEditable = (e) => {
  if (get(e, 'isContentEditable') && attr(e, 'contenteditable') !== 'false') return true;
  if (isTag(e, 'textarea')) return !e.readOnly;
  if (isTag(e, 'input'))
    return TEXT_TYPES.includes((attr(e, 'type') ?? '').toLowerCase()) && !e.readOnly;
  return false;
};

const elementAt = (x, y, root = document) => {
  let hit = call(root, 'elementFromPoint', x, y);
  while (hit && get(hit, 'shadowRoot')) {
    const deeper = get(hit, 'shadowRoot').elementFromPoint(x, y);
    if (!deeper || deeper === hit) break;
    hit = deeper;
  }
  return hit;
};

const insideOf = (frame) => {
  const r = call(frame, 'getBoundingClientRect');
  const s = getComputedStyle(frame);
  const scaleX = r.width / (get(frame, 'offsetWidth') || r.width || 1);
  const scaleY = r.height / (get(frame, 'offsetHeight') || r.height || 1);
  const left = get(frame, 'clientLeft') + (parseFloat(s.paddingLeft) || 0);
  const top = get(frame, 'clientTop') + (parseFloat(s.paddingTop) || 0);
  return { left: r.left + left * scaleX, top: r.top + top * scaleY, scaleX, scaleY };
};

const isFrameClear = (e, x, y) => {
  const frame = frameOf(e);
  if (!frame) return true;
  const inside = insideOf(frame);
  const outerX = inside.left + x * inside.scaleX;
  const outerY = inside.top + y * inside.scaleY;
  const isOnTop = elementAt(outerX, outerY, get(frame, 'ownerDocument')) === frame;
  return isOnTop && isFrameClear(frame, outerX, outerY);
};

const hitOf = (e) => {
  call(e, 'scrollIntoView', { block: 'center', inline: 'center', behavior: 'instant' });
  const r = call(e, 'getBoundingClientRect');
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const hit = elementAt(x, y, get(e, 'ownerDocument'));
  const isClear =
    !!hit &&
    isFrameClear(e, x, y) &&
    (e === hit ||
      call(e, 'contains', hit) ||
      call(hit, 'contains', e) ||
      [...(get(e, 'labels') ?? [])].some((l) => l.contains(hit)));
  return { x, y, isClear };
};

const hasPopupOf = (e) =>
  attr(e, 'aria-expanded') !== null ||
  !['', 'false'].includes((attr(e, 'aria-haspopup') ?? '').trim().toLowerCase());

const ownFactsOf = (e, s, form) => {
  const tag = localOf(e);
  const type = (attr(s, 'type') ?? '').toLowerCase();
  const isTick = type === 'checkbox' || type === 'radio';
  const aria = ['aria-checked', 'aria-pressed', 'aria-selected'].map((a) => attr(s, a));
  return {
    sent: {
      tag,
      role: (attr(e, 'role') ?? '').toLowerCase(),
      type,
      isEditable: isEditable(e),
      isMultiline: tag === 'textarea' || (!!get(e, 'isContentEditable') && tag !== 'input'),
      href: hrefOf(e),
      hrefRaw: clean(rawHrefOf(e) ?? ''),
      target: (attr(e, 'target') ?? baseTargetOf(e)).trim().toLowerCase(),
      hasDownload: attr(e, 'download') !== null,
      hasHook: [e, s].some(hasHook),
      hasMethod: [e, s].some(hasMethod),
      isForwarded: s !== e,
      isSecret: [e, s].some(isSecret),
      autocomplete: (attr(s, 'autocomplete') ?? '').toLowerCase(),
      fieldName: clean(attr(s, 'name') ?? ''),
      isSubmit: isSubmitControl(s) && !!formOf(s),
      form,
    },
    own: {
      name: nameOf(e),
      visible: visibleOf(e),
      pressed: s === e ? [] : [visibleOf(s), nameOf(s)],
      value: valueOf(e),
      holds: heldBy(e),
      holdsMore: holdsMore(e),
      options: tag === 'select' ? [...e.options].slice(0, 30).map((o) => clean(o.text)) : [],
      isOn: isTick ? !!s.checked : aria.includes('true'),
      isDisabled: matches(s, ':disabled') || attr(s, 'aria-disabled') === 'true',
      hasPopup: s === e && hasPopupOf(e),
    },
  };
};

const flatFactsOf = (e, isListing) => {
  const { subject } = around(e);
  const form = readForm(subject)?.facts ?? null;
  const { sent, own } = ownFactsOf(e, subject, form && isListing ? { ...form, fields: [] } : form);
  return { ...sent, ...own, langs: langsOf(pathOf(e)) };
};

const factsOf = (e, isListing = false) => {
  const { subject, carriers } = around(e);
  const { sent, own } = ownFactsOf(e, subject, readForm(subject)?.facts ?? null);
  const surround = surroundOf(e);
  return {
    ...sent,
    ...own,
    langs: langsOf(pathOf(e)),
    frames: framesOf(e),
    isCovered: isListing ? false : !hitOf(e).isClear,
    isDropZone: isDropZone(e),
    surround: isListing ? { ...surround, says: '' } : surround,
    carriers: carriers.map((carrier) => flatFactsOf(carrier, isListing)),
  };
};

const placeOf = (href) => {
  const [page, fragment = ''] = href.split('#');
  return fragment.startsWith('/') ? href : page;
};

const leadsAway = (e) => {
  const [there, here] = [hrefOf(e), get(get(e, 'ownerDocument'), 'URL')].map(placeOf);
  return there !== '' && there !== here;
};

const DIALOG = 'dialog,[role=dialog],[role=alertdialog]';
const AROUND = `form,${DIALOG}`;
const BUTTONS = 'button,input[type=submit],input[type=button],[role=button]';
const MAX_BUTTONS = 40;
const MAX_SAYS = 4000;
const surrounds = new Map();

const NO_SURROUND = {
  hasField: false,
  isInDialog: false,
  isPartlyRead: false,
  says: '',
  langs: [],
  buttons: [],
};

const dialogsOf = (box) => {
  const known = new Set();
  return pathOf(box).filter((node) => {
    if (!isElement(node) || !matches(node, DIALOG)) return false;
    const own = get(node, 'ownerDocument');
    const isNearest = !known.has(own);
    known.add(own);
    return isNearest;
  });
};

const isClosedOff = (node) => {
  if (matches(node, FRAMES)) return isSeen(node) && !innerRootOf(node);
  const isOwnTag = localOf(node).includes('-') && !innerRootOf(node);
  return isOwnTag && isSeen(node) && clean(get(node, 'innerText')) === '';
};

const saidBy = (dialog) =>
  [givenNameOf(dialog), heldNameOf(dialog, 'aria-describedby'), labelTextOf(dialog, true)].join(
    ' ',
  );

const readSurround = (box) => {
  const buttons = belowOf(box, BUTTONS).filter(isSeen).slice(0, MAX_BUTTONS).map(nameOf);
  const hasField = belowOf(box, PRINTED_FIELDS).some(
    (f) => isEditable(f) && !isSecret(f) && isSeen(f),
  );
  const dialogs = dialogsOf(box);
  const below = dialogs.flatMap((dialog) => [dialog, ...belowOf(dialog, '*')]);
  const said = clean(dialogs.map(saidBy).join(' '), Infinity);
  return {
    hasField,
    isInDialog: dialogs.length > 0,
    isPartlyRead: said.length > MAX_SAYS || below.some(isClosedOff),
    says: said.slice(0, MAX_SAYS),
    langs: langsOf(below.filter((node) => langOf(node) !== '' && isShown(node))),
    buttons,
  };
};

const surroundOf = (e) => {
  const box = pathOf(e).find((node) => isElement(node) && node !== e && matches(node, AROUND));
  if (!box) return NO_SURROUND;
  if (!surrounds.has(box)) surrounds.set(box, readSurround(box));
  return surrounds.get(box);
};

const NUMBERS = /([\p{N}\p{Sc}][\p{N}\p{Sc}.,:]*)(?:\s*(\p{L}+))?(?:\s+(\p{L}+))?/gu;
const COUNT = /^\p{N}{1,3}$/u;
const CLOCK = /^\p{N}{1,2}(?::\p{N}{2}){1,2}$/u;
const SECONDS =
  /^(s|secs?|seconds?|second[oi]|Sek|Sekunden?|sekunden?|secondes?|segundos?|Seconds?)$/;
const MINUTES = /^(mins?|minutes?|minut[oi]|Minuten?|minuten?|minutos?)$/;
const TIME_TO = /(^|[^\p{L}])(in|within|tra|fra|entro|noch|dans|en|em)\s*$/iu;
const TIME_LEFT = /^(left|remaining|rimanenti|rimasti|verbleibend|ubrig|restantes?|restants?)$/i;
const TIME_REACH = 12;

const isClockAt = ({ number, unit = '', next = '', before }) => {
  if (/\p{Sc}\s*$/u.test(before)) return false;
  const isCounting =
    TIME_TO.test(before) || TIME_LEFT.test(plainOf(unit)) || TIME_LEFT.test(plainOf(next));
  if (COUNT.test(number)) return SECONDS.test(unit) || (isCounting && MINUTES.test(unit));
  return isCounting && CLOCK.test(number);
};

const withoutClocks = (text) =>
  text.replace(NUMBERS, (found, run, unit, next, at) => {
    const number = run.replace(/[.,:]+$/, '');
    const before = text.slice(Math.max(0, at - TIME_REACH), at);
    if (!isClockAt({ number, unit, next, before })) return found;
    return COUNT.test(number) ? (next ?? '') : found.slice(run.length);
  });

const wordsAround = (e) => {
  surrounds.clear();
  const { says, langs, isPartlyRead } = surroundOf(e);
  return json([withoutClocks(says), langs, isPartlyRead]);
};

const needsClick = (e) => {
  const { subject, carriers } = around(e);
  return [e, subject, ...carriers].some(
    (node) => leadsAway(node) || (isSubmitControl(node) && !!formOf(node)),
  );
};

const hasPassword = () =>
  rootsOf(document).some((r) => queryAll(r, 'input[type=password]').some(isSeen));

const pageOf = () => ({
  url: location.href,
  title: clean(get(document, 'title')),
  lang: clean(attr(get(document, 'documentElement'), 'lang')).toLowerCase(),
  hasPassword: hasPassword(),
});

const refFor = (e) => {
  let ref = G.refOf.get(e);
  if (!ref) {
    ref = `${G.id}-e${++G.n}`;
    G.refOf.set(e, ref);
    G.byRef.set(ref, new WeakRef(e));
  }
  return ref;
};

const attributesOf = (e) =>
  [...get(e, 'attributes')]
    .filter((a) => SENT_ATTRIBUTES.includes(a.name) || isHook(a.name))
    .map((a) => [a.name, a.value]);

const contentOf = (f) => [
  localOf(f),
  get(f, 'type'),
  attr(f, 'name'),
  matches(f, ':disabled'),
  get(f, 'isContentEditable') ? get(f, 'textContent') : String(get(f, 'value') ?? ''),
  !!get(f, 'checked'),
  attr(f, 'aria-checked'),
  [...(get(f, 'selectedOptions') ?? [])].map((o) => o.value),
  [...(get(f, 'files') ?? [])].map((file) => [file.name, file.size, file.lastModified]),
];

const sentBy = (form, skipped) => {
  const nested = rootsOf(form).flatMap((r) => queryAll(r, PRINTED_FIELDS));
  return [...new Set([...elementsOf(form), ...nested])]
    .filter((f) => !skipped.includes(f))
    .map(contentOf);
};

const printOf = (e) => {
  const { subject, carriers } = around(e);
  const pressed = [...new Set([e, subject])];
  const parts = [e, ...carriers].map((node) => {
    const s = node === e ? subject : around(node).subject;
    const read = readForm(s, pressed);
    const kept = [node, s, read?.submit, read?.form].map((one) => (one ? attributesOf(one) : null));
    const { sent, own } = ownFactsOf(node, s, read?.facts ?? null);
    const fields = read ? sentBy(read.form, pressed) : [];
    const options = isTag(s, 'select') ? [...s.options].map((o) => [o.value, o.text]) : [];
    return {
      sent: [refFor(node), refFor(s), sent, kept, fields],
      own: [own, options, [node, s].map(contentOf)],
    };
  });
  return {
    sent: json([location.href, framesOf(e), parts.map((part) => part.sent)]),
    own: json(parts.map((part) => part.own)),
    named: json([nameOf(e), visibleOf(e)]),
    around: wordsAround(e),
  };
};

const keyOf = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

const keep = (print) => {
  const key = keyOf();
  G.prints.set(key, print);
  while (G.prints.size > MAX_PRINTS) G.prints.delete(G.prints.keys().next().value);
  return json({ href: location.href, print: key });
};

const elementOf = (ref) => {
  const e = G.byRef.get(ref)?.deref();
  return e && get(e, 'isConnected') && get(get(e, 'ownerDocument'), 'defaultView') ? e : null;
};
