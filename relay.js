"use strict";
// A link carries the session secret in its fragment. No URL query, no address or names in the database.
const Relay = (() => {
  let key,
    access,
    room,
    device,
    handlers,
    primary = false,
    busy = false,
    offset = 0,
    stopping = false,
    latest = null,
    again = false,
    shared = false;
  const now = () => Date.now() + offset,
    enc = new TextEncoder();
  const sha = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  const seal = async (purpose, content) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const x = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: enc.encode(purpose) },
      key,
      enc.encode(JSON.stringify(content)),
    );
    return btoa(String.fromCharCode(...iv, ...new Uint8Array(x)));
  };
  const open = async (purpose, v) => {
    const b = Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
    const z = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b.slice(0, 12), additionalData: enc.encode(purpose) },
      key,
      b.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(z));
  };
  const signal = (online, error = "") => handlers.status({ online, error, linked: shared ? "room" : "" });
  const call = async (op, value) => {
    const controller = new AbortController(),
      t = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(CaneSite.service + "/api/cane", {
        mode: "cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", "X-Cane-Access": access },
        body: JSON.stringify({ op, value, device }),
        signal: controller.signal,
      });
      if (!res.ok) throw Error(String(res.status));
      const result = await res.json();
      offset = result.now - Date.now();
      return result;
    } finally {
      clearTimeout(t);
    }
  };
  const setHash = () => {
    let token = location.hash.slice(1).split("/")[0];
    if (/^[a-f0-9]{48}$/.test(token)) localStorage.setItem(CaneSite.prefix + "lite-secret", token);
    room = localStorage.getItem(CaneSite.prefix + "lite-secret") || "";
    return room;
  };
  const url = () => CaneSite.base + (valid() ? "#" + room : "");
  const valid = () => /^[a-f0-9]{48}$/.test(room);
  const setup = async () => {
    device =
      localStorage.getItem(CaneSite.prefix + "lite-device") ||
      hex(crypto.getRandomValues(new Uint8Array(16)));
    localStorage.setItem(CaneSite.prefix + "lite-device", device);
    access = hex(await sha("access-" + room));
    key = await crypto.subtle.importKey("raw", await sha("encrypt-" + room), "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
  };
  const start = async (r, h) => {
    handlers = h;
    primary = r === "primary";
    await Promise.resolve();
    if (!valid()) {
      signal(false, primary ? "" : "link");
      return;
    }
    await setup();
    shared = !primary || localStorage.getItem(CaneSite.prefix + "lite-pause") !== "yes";
    signal(true);
    tick();
  };
  async function tick() {
    if (!shared || busy || stopping || document.hidden || !key) return;
    if (primary && !latest) return;
    busy = true;
    again = false;
    let request = null;
    try {
      if (primary) {
        const msg = latest;
        latest = null;
        const result = await call("set", await seal("report", msg));
        if (result.request) request = await open("command", result.request);
        if (shared) signal(true);
      } else {
        const result = await call("get");
        const p = result.state ? await open("report", result.state) : null;
        if (shared) {
          signal(true);
          handlers.live(p);
        }
      }
    } catch (e) {
      if (shared) signal(false, e.message === "409" ? "taken" : e.message === "403" ? "link" : "network");
    } finally {
      busy = false;
    }
    if (request && shared)
      await handlers.command(request, now() - request.at > 15000 || request.at > now() + 5000);
    if (again && primary) tick();
  }
  function publish(ble, snapshot, receipt) {
    if (!primary || !shared) return;
    latest = { ble, time: now(), snapshot, receipt };
    if (busy) again = true;
    else tick();
  }
  async function submit(cmd) {
    if (!shared || primary) throw Error("offline");
    await call("send", await seal("command", { ...cmd, at: now() }));
  }
  async function revoke() {
    stopping = true;
    shared = false;
    latest = null;
    localStorage.setItem(CaneSite.prefix + "lite-pause", "yes");
    signal(true);
    try {
      while (busy) await new Promise((r) => setTimeout(r, 100));
      await call("stop");
    } finally {
      stopping = false;
    }
  }
  function resume() {
    localStorage.removeItem(CaneSite.prefix + "lite-pause");
    shared = valid();
    signal(true, shared ? "" : "link");
  }
  async function fromCane(value) {
    if (!primary || !/^[a-f0-9]{48}$/.test(value)) throw Error("session");
    if (room === value && key) return;
    shared = false;
    room = value;
    await setup();
    try {
      localStorage.setItem(CaneSite.prefix + "lite-secret", room);
    } catch {}
    shared = localStorage.getItem(CaneSite.prefix + "lite-pause") !== "yes";
    signal(true);
  }
  setHash();
  return { start, fromCane, now, publish, submit, deliver: tick, url, valid, revoke, resume };
})();
