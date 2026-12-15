const wait = (ms) => `await new Promise((resolve) => setTimeout(resolve, ${ms}));`;

export const scrollToTop = () =>
  `(async () => { document.querySelectorAll('*').forEach((node) => { if (node.scrollTop > 0) { node.scrollTop = 0; } }); ${wait(600)} return 1; })()`;

export const scrollToText = ({ text }) =>
  `(async () => {
    const target = [...document.querySelectorAll('*')].find(
      (node) => node.children.length === 0 && node.textContent.trim() === ${JSON.stringify(text)},
    );
    if (target === undefined) { throw new Error('no text ' + ${JSON.stringify(text)}); }
    target.scrollIntoView({ block: 'start' });
    ${wait(800)}
    return 1;
  })()`;

export const clickRowStarting = ({ text }) =>
  `(async () => {
    const target = [...document.querySelectorAll('button, [role=button], [role=row], div')]
      .filter((node) => node.children.length < 6 && node.textContent.trim().startsWith(${JSON.stringify(text)}) && node.textContent.length < 90)
      .pop();
    if (target === undefined) { throw new Error('no row ' + ${JSON.stringify(text)}); }
    target.click();
    ${wait(1500)}
    return 1;
  })()`;
