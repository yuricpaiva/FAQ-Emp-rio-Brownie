export const MOBILE_WIDTH_QUERY = "(max-width: 720px)";

function defaultMatchMedia(query) {
  return window.matchMedia(query);
}

export function isMobileScreen(matchMedia = defaultMatchMedia) {
  return matchMedia(MOBILE_WIDTH_QUERY).matches;
}

export function nextMobileLayout(currentIsMobile, matchMedia = defaultMatchMedia) {
  if (matchMedia("print").matches) return currentIsMobile;
  return isMobileScreen(matchMedia);
}
