const paths = {
  pinball: '<circle cx="15.5" cy="6" r="3"/><path d="m4 15 7-3a2 2 0 0 1 2 3l-6 5a3 3 0 1 1-3-5Z"/>',
  mountain: '<path d="m2 19 8-15 5 9 2-3 5 9H2Zm5-9 3 2 3-2"/>',
  pulse: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3"/>',
  arcade:
    '<path d="M7 3h10l2 9-2 2 2 7H5l2-7-2-2 2-9Z"/><path d="M8 6h8l1 5H7l1-5Zm-1 9h10M9 18h2"/>',
  cup: '<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v6m-4 2h8m-6-2h4"/>',
  group:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v1"/>',
  play: '<path d="m8 4 12 8-12 8V4Z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  diagonal: '<path d="M6 18 18 6M6 6h12v12"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  joy: '<path d="M4 16h16l2 4v1H2v-1l2-4Zm6 0V8"/><circle cx="10" cy="5" r="3"/><path d="M16 13h2"/>',
  cross:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  wheel:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="m4 9 6 2m10-2-6 2m-2 3v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V4H4v12h4"/>',
  sound:
    '<path d="M4 9h4l5-4v14l-5-4H4V9Zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M4 9h4l5-4v14l-5-4H4V9Zm12 0 6 6m0-6-6 6"/>',
  ticket:
    '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 0v2m0 3v2m0 3v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  return: '<path d="M5 9h10a5 5 0 0 1 0 10h-3M9 5 5 9l4 4"/>',
};
export const icon = (key, size = 18) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  (paths[key] || "") +
  "</svg>";
