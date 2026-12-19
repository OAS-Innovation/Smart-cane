const paths = {
  globe: "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2",
  sun: "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5M5 19l1.5-1.5M19 19l-1.5-1.5",
  moon: "M21 13a9 9 0 1 1-10-10a7 7 0 0 0 10 10Z",
  phone: "M6 2h12v20H6ZM11 19h2",
  msg: "M5 17a9 9 0 1 1 3 3L3 21Z",
  pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  sos: "M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 9v4m0 4h.01",
  gear: "M10 2h4l.6 2.7 2 .9L19 4.3l2.7 3-1.5 2.4.6 2 2 1.3-1 3.7-2.7.1-1.4 1.6.3 2.4-3.5 1.5-1.6-2h-2L9 22.3l-3.5-1.5.4-2.7-1.5-1.6-2.5-.1L1 13l2.3-1.4.6-2L2.4 7 5 4.3l2.5 1.3 2-.9ZM15.6 12a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0",
  battery: "M2 6h17v12H2ZM22 11v2",
  wifi: "M2 8Q12 0 22 8M5 12q7-6 14 0M8 16q4-4 8 0M12 20h.01",
  off: "M2 2l20 20M2 8l2-1m5-2q7-1 13 3M5 12l3-2m6 0 5 2M8 16q3-3 6-1M12 20h.01",
  right: "M9 6l6 6-6 6",
  left: "M15 6l-6 6 6 6",
  eye: "M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  radio: "M5 4q-7 8 0 16M19 4q7 8 0 16M8 7q-4 5 0 10M16 7q4 5 0 10M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  check: "M4 12l5 5L20 6",
  refresh: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
};
const icon = (k, c = "") =>
  '<svg aria-hidden="true" class="' +
  c +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
const logo =
  '<svg class="logo" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112"><rect width="112" height="112" rx="23" fill="#09645a"/><g stroke="white" fill="none" stroke-linecap="round"><path d="M23 40C21 28 39 21 45 34" stroke-width="8"/><path d="M48 40L65 78M67 83l2 4" stroke-width="6" stroke-linecap="butt"/><path d="M72 92l2 4" stroke-width="9"/><path d="M68 20a23 23 0 0 1 23 23M68 28a15 15 0 0 1 15 15" stroke-width="4"/></g><path d="M75 44q0 5-8 13-8-8-8-13a8 8 0 1 1 16 0" fill="white"/><circle cx="67" cy="44" r="3" fill="#09645a"/></svg>';
