const get = (node, name) => {
  let owner = node == null ? null : Object.getPrototypeOf(node);
  while (owner) {
    const found = Object.getOwnPropertyDescriptor(owner, name);
    if (found) return found.get ? found.get.call(node) : found.value;
    owner = Object.getPrototypeOf(owner);
  }
  return undefined;
};
const call = (node, name, ...values) => get(node, name)?.apply(node, values);
const attr = (e, name) => call(e, 'getAttribute', name) ?? null;
const matches = (e, selector) => !!call(e, 'matches', selector);
const queryAll = (root, selector) => [...call(root, 'querySelectorAll', selector)];
const isElement = (node) => get(node, 'nodeType') === Node.ELEMENT_NODE;
const localOf = (e) => String(get(e, 'localName') ?? '').toLowerCase();
const isTag = (e, tag) => localOf(e) === tag;

const XLINK = 'http://www.w3.org/1999/xlink';
const MATHML = 'http://www.w3.org/1998/Math/MathML';

const rawHrefOf = (e) => {
  if (!['a', 'area'].includes(localOf(e)) && get(e, 'namespaceURI') !== MATHML) return null;
  const drawn = get(e, 'href')?.animVal;
  return drawn || (attr(e, 'href') ?? call(e, 'getAttributeNS', XLINK, 'href') ?? null);
};

const hrefOf = (e) => {
  const raw = rawHrefOf(e);
  if (raw === null) return '';
  const own = get(e, 'href');
  if (typeof own === 'string') return own;
  try {
    return new URL(raw, get(document, 'baseURI')).href;
  } catch {
    return raw || 'about:invalid';
  }
};
