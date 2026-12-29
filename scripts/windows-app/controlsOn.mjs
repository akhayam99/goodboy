const SILENT_ROLES = ['none', 'generic', 'StaticText', 'InlineTextBox', 'LineBreak'];

const isOn = ({ properties = [], name }) =>
  properties.some((property) => property.name === name && property.value.value === true);

export const controlsOn = async ({ page }) => {
  const { nodes } = await page.send({ method: 'Accessibility.getFullAXTree' });
  return nodes
    .filter(({ ignored, role }) => !ignored && !SILENT_ROLES.includes(role?.value))
    .map(({ role, name, properties, backendDOMNodeId }) => ({
      role: role?.value ?? '',
      name: (name?.value ?? '').trim(),
      isDisabled: isOn({ properties, name: 'disabled' }),
      node: backendDOMNodeId,
    }));
};
