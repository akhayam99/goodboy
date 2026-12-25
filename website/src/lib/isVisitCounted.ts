export const isVisitCounted = () => {
  const consent: unknown = Reflect.get(window, 'goodboyConsent');
  return !(
    typeof consent === 'object' &&
    consent !== null &&
    Reflect.get(consent, 'isCounted') === false
  );
};
