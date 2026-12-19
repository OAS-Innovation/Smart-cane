"use strict";
// Public server address only. Never put the private link or the Bluetooth passkey in this file.
const CaneSite = (() => {
  const service = "https://smart-cane-ksa.osamah-alsheddi.chatgpt.site";
  const base = new URL("./", location.href);
  const prefix = "sc:" + base.pathname + ":";
  function importLink(raw) {
    const incoming = new URL(raw.trim());
    const hash = incoming.hash.split("/")[0];
    if (
      ![base.origin, service].includes(incoming.origin) ||
      !/^#[a-f0-9]{48}$/.test(hash) ||
      ![base.href, service + "/"].includes(new URL("./", incoming).href)
    )
      throw Error("link");
    return base.href + hash;
  }
  return { service, base: base.href, prefix, importLink };
})();
