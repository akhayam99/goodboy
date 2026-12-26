export const createMascot = ({ className, mascotBase64, style = '' }) =>
  `<i class="${className}" style="-webkit-mask: url(data:image/png;base64,${mascotBase64}) no-repeat center / contain;${style}"></i>`;
