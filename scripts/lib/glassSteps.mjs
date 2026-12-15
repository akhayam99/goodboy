const invoke = ({ fn, args }) => `(${fn.toString()}).apply(null, ${JSON.stringify(args)})`;

export const scrollToTop = () =>
  invoke({
    fn: async () => {
      document.querySelectorAll('*').forEach((node) => {
        if (node.scrollTop > 0) {
          node.scrollTop = 0;
        }
      });
      await new Promise((resolve) => setTimeout(resolve, 600));
      return 1;
    },
    args: [],
  });

export const scrollToText = ({ text }) =>
  invoke({
    fn: async (label) => {
      const target = [...document.querySelectorAll('*')].find(
        (node) => node.children.length === 0 && node.textContent.trim() === label,
      );
      if (target === undefined) {
        throw new Error('no text ' + label);
      }
      target.scrollIntoView({ block: 'start' });
      await new Promise((resolve) => setTimeout(resolve, 800));
      return 1;
    },
    args: [String(text)],
  });

export const clickRowStarting = ({ text }) =>
  invoke({
    fn: async (prefix) => {
      const target = [...document.querySelectorAll('button, [role=button], [role=row], div')]
        .filter((node) => node.children.length < 6 && node.textContent.trim().startsWith(prefix) && node.textContent.length < 90)
        .pop();
      if (target === undefined) {
        throw new Error('no row ' + prefix);
      }
      target.click();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return 1;
    },
    args: [String(text)],
  });

export const hideSettingsChrome = () =>
  invoke({
    fn: async () => {
      const style = document.createElement('style');
      style.textContent =
        "aside[aria-label='Settings scopes'], header[aria-label='Settings'] { display: none !important; } .material-sheet { padding-top: 18px; }";
      document.head.appendChild(style);
      await new Promise((resolve) => setTimeout(resolve, 900));
      return 1;
    },
    args: [],
  });

export const sheetRegion = ({ indexes }) =>
  invoke({
    fn: (wanted) => {
      const sheets = [...document.querySelectorAll('.material-sheet')];
      const picked = wanted.map((index) => sheets.at(index)).filter((node) => node !== undefined);
      if (picked.length === 0) {
        return null;
      }
      const rects = picked.map((node) => node.getBoundingClientRect());
      const left = Math.min(...rects.map((rect) => rect.left));
      const top = Math.min(...rects.map((rect) => rect.top));
      const right = Math.max(...rects.map((rect) => rect.right));
      const edge = Math.max(...rects.map((rect) => rect.bottom));
      let line = edge;
      const texts = [];
      for (const sheet of picked) {
        for (const node of sheet.querySelectorAll('*')) {
          const style = getComputedStyle(node);
          const isFade =
            style.overflowY !== 'visible' && style.maskImage !== 'none' && node.scrollHeight - node.clientHeight - node.scrollTop > 4;
          if (isFade) {
            line = Math.min(line, node.getBoundingClientRect().bottom - 36);
          }
          if (![...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim() !== '')) {
            continue;
          }
          const rect = node.getBoundingClientRect();
          if (rect.height > 0 && rect.top < edge) {
            texts.push(rect);
          }
        }
      }
      let moved = true;
      while (moved) {
        moved = false;
        for (const rect of texts) {
          if (rect.top < line && rect.bottom > line) {
            line = rect.top - 10;
            moved = true;
          }
        }
      }
      return { x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(line - top) };
    },
    args: [indexes.map((index) => Number(index))],
  });

export const inOrder = ({ steps }) =>
  `(async () => { ${steps.map((step) => `await ${step};`).join(' ')} return 1; })()`;
