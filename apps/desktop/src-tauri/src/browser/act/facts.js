const G = (globalThis.__goodboyAct ??= {
  id: Math.random().toString(36).slice(2, 8),
  n: 0,
  byRef: new Map(),
  refOf: new WeakMap(),
  held: null,
  salt: crypto.getRandomValues(new Uint32Array(4)).join('-'),
});
const json = JSON.stringify.bind(JSON);
const clean = (v, n = 200) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const SECRET_WORDS = JSON.parse(secrets || '[]');
const tokensOf = (text) =>
  String(text ?? '')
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
const SENT_ATTRIBUTES = [
  'href',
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
const ELEMENTS = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'elements').get;
const elementsOf = (form) => [...ELEMENTS.call(form)];
const SKIPPED_FIELDS = ['hidden', 'submit', 'button', 'reset', 'image', 'file'];

const rootsOf = (root) => {
  const found = [root];
  for (const node of root.querySelectorAll('*')) {
    if (node.shadowRoot) found.push(...rootsOf(node.shadowRoot));
  }
  return found;
};

const isSeen = (e) => {
  const r = e.getBoundingClientRect();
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
  if (e.hidden || e.getAttribute('aria-hidden') === 'true') return false;
  const s = getComputedStyle(e);
  return s.display !== 'none' && s.visibility !== 'hidden';
};

const labelTextOf = (node, isRoot = false) => {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  if (!isRoot && (node.matches(OWN_CONTROLS) || !isShown(node))) return '';
  return [...node.childNodes].map((child) => labelTextOf(child)).join(' ');
};

const nameOf = (e) => {
  const by = e.getAttribute('aria-labelledby');
  if (by) {
    const text = by
      .split(/\s+/)
      .map((id) => {
        const holder = e.getRootNode().getElementById?.(id);
        return holder && holder !== e ? labelTextOf(holder, true) : '';
      })
      .join(' ');
    if (clean(text)) return clean(text);
  }
  if (clean(e.getAttribute('aria-label'))) return clean(e.getAttribute('aria-label'));
  if (e.labels?.length) {
    const text = clean([...e.labels].map((l) => labelTextOf(l)).join(' '));
    if (text) return text;
  }
  if (e.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(e.type))
    return clean(e.value || e.type);
  const text = e.matches('input,textarea,select') ? '' : clean(e.innerText);
  return (
    text ||
    clean(e.getAttribute('title')) ||
    clean(e.getAttribute('placeholder')) ||
    clean(e.querySelector('img[alt]')?.alt) ||
    clean(e.querySelector('svg title')?.textContent)
  );
};

const isSubmitControl = (e) =>
  (e.tagName === 'BUTTON' && e.type !== 'button' && e.type !== 'reset') ||
  (e.tagName === 'INPUT' && ['submit', 'image'].includes(e.type));

const isSecret = (e) => {
  const type = (e.getAttribute('type') ?? '').toLowerCase();
  const complete = (e.getAttribute('autocomplete') ?? '').toLowerCase();
  return (
    type === 'password' ||
    /(^|\s)(cc-|one-time-code|current-password|new-password)/.test(complete) ||
    isSecretText(`${e.getAttribute('name') ?? ''} ${e.id ?? ''} ${nameOf(e)}`)
  );
};

const valueOf = (e) => {
  if (isSecret(e)) return '';
  if (e.isContentEditable) return clean(e.innerText);
  if (e.tagName === 'SELECT') return clean(e.selectedOptions[0]?.text);
  if (e.type === 'checkbox' || e.type === 'radio') return '';
  return clean(e.value);
};

const isListed = (f) => {
  const type = (f.getAttribute('type') ?? '').toLowerCase();
  return !SKIPPED_FIELDS.includes(type) && isSeen(f);
};

const fieldOf = (f) => {
  const type = (f.getAttribute('type') ?? '').toLowerCase();
  const role = (f.getAttribute('role') ?? '').toLowerCase();
  const isTick =
    type === 'checkbox' || type === 'radio' || ['checkbox', 'switch', 'radio'].includes(role);
  const label =
    nameOf(f) || clean(f.getAttribute('name')) || type || role || f.tagName.toLowerCase();
  if (isSecret(f)) return { label, value: 'hidden' };
  if (!isTick) return { label, value: valueOf(f) || clean(f.innerText) };
  const isOn = f.tagName === 'INPUT' ? f.checked : f.getAttribute('aria-checked') === 'true';
  return { label, value: isOn ? 'on' : 'off' };
};

const fieldsOf = (form) => {
  const native = elementsOf(form).filter(
    (f) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName) && isListed(f),
  );
  const custom = [...form.querySelectorAll(CUSTOM_FIELDS)].filter(
    (f) =>
      !native.includes(f) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName) && isListed(f),
  );
  const all = [...native, ...custom];
  return {
    fields: all.slice(0, MAX_FIELDS).map(fieldOf),
    more: Math.max(0, all.length - MAX_FIELDS),
  };
};

const addressOf = (form) =>
  typeof form.action === 'string'
    ? form.action
    : new URL(form.getAttribute('action') ?? '', document.baseURI).href;

const baseTargetOf = () => document.querySelector('base[target]')?.getAttribute('target') ?? '';

const readForm = (e) => {
  const form = e.form ?? e.closest?.('form') ?? null;
  if (!form) return null;
  const { fields, more } = fieldsOf(form);
  const submit = isSubmitControl(e) ? e : elementsOf(form).find(isSubmitControl);
  const sender = submit ?? form;
  const own = (button, name) => (button.hasAttribute(name) ? button.getAttribute(name) : null);
  const target = own(sender, 'formtarget') ?? form.getAttribute('target') ?? baseTargetOf();
  return {
    form,
    submit,
    facts: {
      method: (own(sender, 'formmethod') ?? form.getAttribute('method') ?? 'get').toLowerCase(),
      action: sender.hasAttribute('formaction') ? String(sender.formAction) : addressOf(form),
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

const hasHook = (e) => [...e.attributes].some((a) => isHook(a.name));

const subjectOf = (e) => {
  const label = e.tagName === 'LABEL' ? e : e.closest('label');
  const control = label?.control;
  if (!control || control === e) return e;
  if (e !== label && e.matches(NOT_FORWARDED)) return e;
  return control;
};

const visibleOf = (e) => {
  if (e.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(e.type))
    return clean(e.value);
  return e.matches('input,textarea,select') ? '' : clean(e.innerText);
};

const isEditable = (e) => {
  if (e.isContentEditable && e.getAttribute('contenteditable') !== 'false') return true;
  if (e.tagName === 'TEXTAREA') return !e.readOnly;
  if (e.tagName === 'INPUT')
    return TEXT_TYPES.includes((e.getAttribute('type') ?? '').toLowerCase()) && !e.readOnly;
  return false;
};

const hitOf = (e) => {
  e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const r = e.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  let hit = document.elementFromPoint(x, y);
  while (hit?.shadowRoot) {
    const deeper = hit.shadowRoot.elementFromPoint(x, y);
    if (!deeper || deeper === hit) break;
    hit = deeper;
  }
  const isClear =
    !!hit &&
    (e === hit ||
      e.contains(hit) ||
      hit.contains(e) ||
      [...(e.labels ?? [])].some((l) => l.contains(hit)));
  return { x, y, isClear };
};

const factsOf = (e, isCoverRead = true) => {
  const s = subjectOf(e);
  const tag = e.tagName.toLowerCase();
  const type = (s.getAttribute('type') ?? '').toLowerCase();
  const role = (e.getAttribute('role') ?? '').toLowerCase();
  const isTick = type === 'checkbox' || type === 'radio';
  const aria = ['aria-checked', 'aria-pressed', 'aria-selected'].map((a) => s.getAttribute(a));
  return {
    tag,
    role,
    type,
    name: nameOf(e),
    visible: visibleOf(e),
    value: valueOf(e),
    options: tag === 'select' ? [...e.options].slice(0, 30).map((o) => clean(o.text)) : [],
    isOn: isTick ? !!s.checked : aria.includes('true'),
    isDisabled: !!s.disabled || s.getAttribute('aria-disabled') === 'true',
    isCovered: isCoverRead ? !hitOf(e).isClear : false,
    isEditable: isEditable(e),
    isMultiline: tag === 'textarea' || (e.isContentEditable && tag !== 'input'),
    href: e.tagName === 'A' && e.hasAttribute('href') ? String(e.href) : '',
    hrefRaw: clean(e.getAttribute('href') ?? ''),
    target: (e.getAttribute('target') ?? baseTargetOf()).trim().toLowerCase(),
    hasDownload: e.hasAttribute('download'),
    hasPopup: s === e && (e.hasAttribute('aria-expanded') || e.hasAttribute('aria-haspopup')),
    hasHook: [e, s].some(hasHook),
    isForwarded: s !== e,
    isSecret: [e, s].some(isSecret),
    autocomplete: (s.getAttribute('autocomplete') ?? '').toLowerCase(),
    fieldName: clean(s.getAttribute('name') ?? ''),
    isSubmit: !!(s.form ?? s.closest?.('form')) && isSubmitControl(s),
    form: readForm(s)?.facts ?? null,
  };
};

const hasPassword = () =>
  rootsOf(document).some((r) => [...r.querySelectorAll('input[type=password]')].some(isSeen));

const pageOf = () => ({
  url: location.href,
  title: clean(document.title),
  lang: clean(document.documentElement.lang).toLowerCase(),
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
  [...e.attributes]
    .filter((a) => SENT_ATTRIBUTES.includes(a.name) || isHook(a.name))
    .map((a) => [a.name, a.value]);

const contentOf = (f) => [
  f.tagName,
  f.type,
  f.getAttribute('name'),
  f.matches(':disabled'),
  f.isContentEditable ? f.textContent : String(f.value ?? ''),
  !!f.checked,
  f.getAttribute('aria-checked'),
  [...(f.selectedOptions ?? [])].map((o) => o.value),
  [...(f.files ?? [])].map((file) => [file.name, file.size, file.lastModified]),
];

const sentBy = (form) => {
  const nested = rootsOf(form).flatMap((r) => [...r.querySelectorAll(PRINTED_FIELDS)]);
  return [...new Set([...elementsOf(form), ...nested])].map(contentOf);
};

const rawPrintOf = (e) => {
  const s = subjectOf(e);
  const read = readForm(s);
  const kept = [e, s, read?.submit, read?.form].map((node) => (node ? attributesOf(node) : null));
  const options = s.tagName === 'SELECT' ? [...s.options].map((o) => [o.value, o.text]) : [];
  const sent = read ? sentBy(read.form) : [];
  return json([
    G.salt,
    location.href,
    refFor(e),
    factsOf(e, false),
    kept,
    [e, s].map(contentOf),
    options,
    sent,
  ]);
};

const digestOf = async (raw) => {
  const hex = (n, size) => n.toString(16).padStart(size, '0');
  if (crypto.subtle) {
    const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return [...new Uint8Array(sum)].map((byte) => hex(byte, 2)).join('');
  }
  let left = 0xdeadbeef;
  let right = 0x41c6ce57;
  for (let i = 0; i < raw.length; i += 1) {
    left = Math.imul(left ^ raw.charCodeAt(i), 2654435761);
    right = Math.imul(right ^ raw.charCodeAt(i), 1597334677);
  }
  return hex(left >>> 0, 8) + hex(right >>> 0, 8);
};

const boundOf = async (raw) => {
  const href = location.href;
  return json({ href, print: await digestOf(raw) });
};

const elementOf = (ref) => {
  const e = G.byRef.get(ref)?.deref();
  return e?.isConnected ? e : null;
};
