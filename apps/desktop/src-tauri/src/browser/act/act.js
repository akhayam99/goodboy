const G = (globalThis.__goodboyAct ??= { n: 0, byRef: new Map(), refOf: new WeakMap() });
const json = JSON.stringify.bind(JSON);
const clean = (v, n = 200) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const SECRET =
  /pass(word|wd|code)|\bpin\b|cvc|cvv|card|otp|one.?time|2fa|security.?code|verification.?code/i;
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

const nameOf = (e) => {
  const by = e.getAttribute('aria-labelledby');
  if (by) {
    const text = by
      .split(/\s+/)
      .map((id) => e.getRootNode().getElementById?.(id)?.textContent ?? '')
      .join(' ');
    if (clean(text)) return clean(text);
  }
  if (clean(e.getAttribute('aria-label'))) return clean(e.getAttribute('aria-label'));
  if (e.labels?.length) return clean([...e.labels].map((l) => l.textContent).join(' '));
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
    SECRET.test(`${e.getAttribute('name') ?? ''} ${e.id ?? ''} ${nameOf(e)}`)
  );
};

const valueOf = (e) => {
  if (isSecret(e)) return '';
  if (e.isContentEditable) return clean(e.innerText);
  if (e.tagName === 'SELECT') return clean(e.selectedOptions[0]?.text);
  if (e.type === 'checkbox' || e.type === 'radio') return '';
  return clean(e.value);
};

const fieldsOf = (form) => {
  const fields = [];
  for (const f of form.elements) {
    const type = (f.getAttribute('type') ?? '').toLowerCase();
    if (
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName) ||
      SKIPPED_FIELDS.includes(type) ||
      isSecret(f) ||
      !isSeen(f)
    )
      continue;
    const isTick = type === 'checkbox' || type === 'radio';
    fields.push({
      label: nameOf(f) || clean(f.name) || type || f.tagName.toLowerCase(),
      value: isTick ? (f.checked ? 'on' : 'off') : valueOf(f),
    });
  }
  return fields.slice(0, 60);
};

const formOf = (e) => {
  const form = e.form ?? e.closest?.('form') ?? null;
  if (!form) return null;
  const fields = fieldsOf(form);
  return {
    method: (form.getAttribute('method') ?? 'get').toLowerCase(),
    action: String(form.action ?? ''),
    hasSubmit: [...form.elements].some(isSubmitControl),
    fields,
  };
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
  const tag = e.tagName.toLowerCase();
  const type = (e.getAttribute('type') ?? '').toLowerCase();
  const role = (e.getAttribute('role') ?? '').toLowerCase();
  const isTick = type === 'checkbox' || type === 'radio';
  const aria = ['aria-checked', 'aria-pressed', 'aria-selected'].map((a) => e.getAttribute(a));
  return {
    tag,
    role,
    type,
    name: nameOf(e),
    value: valueOf(e),
    options: tag === 'select' ? [...e.options].slice(0, 30).map((o) => clean(o.text)) : [],
    isOn: isTick ? !!e.checked : aria.includes('true'),
    isDisabled: !!e.disabled || e.getAttribute('aria-disabled') === 'true',
    isCovered: isCoverRead ? !hitOf(e).isClear : false,
    isEditable: isEditable(e),
    isMultiline: tag === 'textarea' || (e.isContentEditable && tag !== 'input'),
    href: e.tagName === 'A' && e.hasAttribute('href') ? String(e.href) : '',
    hrefRaw: clean(e.getAttribute('href') ?? ''),
    target: (e.getAttribute('target') ?? '').toLowerCase(),
    hasDownload: e.hasAttribute('download'),
    hasPopup: e.hasAttribute('aria-expanded') || e.hasAttribute('aria-haspopup'),
    autocomplete: (e.getAttribute('autocomplete') ?? '').toLowerCase(),
    fieldName: clean(e.getAttribute('name') ?? ''),
    isSubmit: !!(e.form ?? e.closest?.('form')) && isSubmitControl(e),
    form: formOf(e),
  };
};

const pageOf = () => ({
  url: location.href,
  title: clean(document.title),
  hasPassword: rootsOf(document).some((r) =>
    [...r.querySelectorAll('input[type=password]')].some(isSeen),
  ),
});

const refFor = (e) => {
  let ref = G.refOf.get(e);
  if (!ref) {
    ref = `e${++G.n}`;
    G.refOf.set(e, ref);
    G.byRef.set(ref, new WeakRef(e));
  }
  return ref;
};

const elementOf = (ref) => {
  const e = G.byRef.get(ref)?.deref();
  return e?.isConnected ? e : null;
};

const outline = async (e) => {
  const r = e.getBoundingClientRect();
  const host = document.createElement('div');
  host.style.cssText = `all:initial;position:fixed;pointer-events:none;z-index:2147483647;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  const shadow = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('div');
  box.style.cssText =
    'position:absolute;inset:-2px;outline:2px solid #1a73e8;border-radius:4px;box-sizing:border-box';
  shadow.append(box);
  document.documentElement.append(host);
  await sleep(600);
  host.remove();
};

const click = (e) => {
  const p = hitOf(e);
  const o = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: p.x,
    clientY: p.y,
    button: 0,
    view: window,
  };
  e.dispatchEvent(
    new PointerEvent('pointerdown', {
      ...o,
      buttons: 1,
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
    }),
  );
  e.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
  e.focus?.({ preventScroll: true });
  e.dispatchEvent(
    new PointerEvent('pointerup', { ...o, pointerId: 1, isPrimary: true, pointerType: 'mouse' }),
  );
  e.dispatchEvent(new MouseEvent('mouseup', o));
  e.click();
  return { ok: true };
};

const type = (e, text) => {
  if (!isEditable(e)) return { error: 'not_typable' };
  e.focus({ preventScroll: true });
  if (e.isContentEditable) getSelection().selectAllChildren(e);
  else e.select?.();
  const didType = document.execCommand('insertText', false, text);
  return didType ? { ok: true } : { error: 'not_typable' };
};

const choose = (e, option) => {
  if (e.tagName !== 'SELECT') return { error: 'not_choosable' };
  const wanted = clean(option).toLowerCase();
  const hit =
    [...e.options].find((o) => clean(o.text).toLowerCase() === wanted) ??
    [...e.options].find((o) => clean(o.text).toLowerCase().includes(wanted));
  if (!hit || wanted === '') return { error: 'no_option' };
  e.focus({ preventScroll: true });
  e.value = hit.value;
  e.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  e.dispatchEvent(new Event('change', { bubbles: true }));
  return { ok: true };
};

const enter = (e) => {
  e.focus?.({ preventScroll: true });
  const k = {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  const isOpen = e.dispatchEvent(new KeyboardEvent('keydown', k));
  e.dispatchEvent(new KeyboardEvent('keypress', k));
  if (isOpen) {
    const form = e.form ?? e.closest?.('form');
    if (isEditable(e) && !e.isContentEditable && e.tagName !== 'TEXTAREA' && form)
      form.requestSubmit();
    else if (!isEditable(e)) e.click();
  }
  e.dispatchEvent(new KeyboardEvent('keyup', k));
  return { ok: true };
};

const scroll = (e, to) => {
  if (e) e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  else
    window.scrollBy({
      top: (to === 'up' ? -1 : 1) * Math.round(innerHeight * 0.8),
      behavior: 'instant',
    });
  return { ok: true };
};

if (op === 'controls') {
  const seen = rootsOf(document)
    .flatMap((r) => [...r.querySelectorAll(SELECTOR)])
    .filter(isSeen);
  const kept = seen.slice(0, 200).map((e) => ({ ref: refFor(e), ...factsOf(e, false) }));
  return json({ page: pageOf(), controls: kept, isCut: seen.length > kept.length });
}

if (op === 'page') return json({ page: pageOf() });

if (op === 'facts') {
  const e = elementOf(ref);
  const control = e ? { ref, ...factsOf(e) } : null;
  return json({ page: pageOf(), control, bound: control ? json(control) : '' });
}

if (op === 'scroll' && !ref) {
  const before = pageOf();
  scroll(null, to);
  await sleep(80);
  return json({ ok: true, before, after: pageOf() });
}

const target = elementOf(ref);
if (!target) return json({ error: 'gone' });
const same = () => json({ ref, ...factsOf(target) }) === expect;
if (op !== 'scroll') {
  if (!same()) return json({ error: 'changed' });
  if (factsOf(target).isCovered) return json({ error: 'covered' });
  await outline(target);
  if (!same()) return json({ error: 'changed' });
  if (factsOf(target).isCovered) return json({ error: 'covered' });
}
const before = pageOf();
const doers = {
  click: () => click(target),
  type: () => type(target, text),
  choose: () => choose(target, option),
  enter: () => enter(target),
  scroll: () => scroll(target, to),
};
const run = doers[op]?.();
if (!run) return json({ error: 'op' });
await sleep(120);
return json({ ...run, before, after: pageOf() });
