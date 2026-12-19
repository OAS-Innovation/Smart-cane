"use strict";
// Public server address only. Never put the private link in this file.
const CaneSite = (() => {
  const service = "https://smart-cane-ksa.osamah-alsheddi.chatgpt.site";
  const base = new URL("./", location.href);
  const prefix = base.origin === service ? "" : "sc:" + base.pathname + ":";
  return { service, base: base.href, prefix };
})();
