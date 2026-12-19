"use strict";
// District outlines simplified from CC0 Saudi National Address data. All geofencing is on the primary.
const Places = (() => {
  let rows = [],
    pending = null,
    fix = null,
    watch = null,
    requested = 0,
    lastWrite = 0,
    lastCode = null,
    busy = false,
    issue = 0;
  let places = [],
    history = {};
  try {
    places = JSON.parse(localStorage.getItem(CaneSite.prefix + "lite-spots") || "[]");
    history = JSON.parse(localStorage.getItem(CaneSite.prefix + "lite-events") || "{}");
  } catch {}
  const age = (f) => Date.now() - f.at * 1000;
  function inside(y, x, poly) {
    let flag = false;
    for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      if (
        poly[i] > y != poly[j] > y &&
        x < ((poly[j + 1] - poly[i + 1]) * (y - poly[i])) / (poly[j] - poly[i]) + poly[i + 1]
      )
        flag = !flag;
    }
    return flag;
  }
  const norm = (n) =>
    String(n || "")
      .toUpperCase()
      .replaceAll("KING SAUD UNIVERSITY", "KSU")
      .replace(/[^A-Z0-9 '-]/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  function resolve(f) {
    if (!f || age(f) > 45000 || f.accuracy > 150) return null;
    const { lat, lon } = f;
    let closest = Infinity,
      match;
    for (const p of places) {
      const d = 111195 * Math.hypot(p.lat - lat, (p.lon - lon) * Math.cos((lat * Math.PI) / 180));
      if (d + f.accuracy <= 110 && d < closest) {
        match = p;
        closest = d;
      }
    }
    if (match) return { name: match.name, kind: "saved" };
    for (const [bb, ar, en, city, polys] of rows) {
      if (lon < bb[0] || lon > bb[2] || lat < bb[1] || lat > bb[3]) continue;
      if (!polys.some((p) => inside(lat * 1e5, lon * 1e5, p))) continue;
      const a = norm(en),
        b = norm(city);
      const name = a && Morse.encode(a).ms <= 60000 ? a : b;
      if (name && Morse.encode(name).ms <= 60000)
        return { name, ar: name === a ? ar : "", kind: name === a ? "district" : "city" };
    }
    return null;
  }
  async function load() {
    if (pending || rows.length) return;
    pending = fetch("./districts.json")
      .then((r) => r.json())
      .then((d) => {
        rows = d;
        update();
      })
      .catch(() => {})
      .finally(() => (pending = null));
    return pending;
  }
  function update() {
    if (!primary() || !connected || !data) return;
    if (fix) fix.place = resolve(fix);
    data.fix = fix;
    data.geoError = issue;
    sync();
    change();
    publish(true);
  }
  function got(p) {
    if (!primary() || !connected || watch === null) return;
    if (
      !Number.isFinite(p.coords.accuracy) ||
      !Number.isFinite(p.coords.latitude) ||
      !Number.isFinite(p.coords.longitude) ||
      !Number.isFinite(p.timestamp) ||
      p.timestamp <= 0
    )
      return;
    if (fix && p.timestamp < fix.at * 1000) return;
    issue = 0;
    fix = {
      at: p.timestamp / 1000,
      lat: p.coords.latitude,
      lon: p.coords.longitude,
      accuracy: Math.ceil(p.coords.accuracy),
    };
    update();
  }
  const bad = (e) => {
    issue = e.code || 2;
    if (issue === 1) fix = null;
    update();
  };
  function start() {
    if (!primary() || !connected || watch !== null) return;
    if (!navigator.geolocation) {
      bad({ code: 2 });
      return;
    }
    load();
    requested = Date.now();
    watch = navigator.geolocation.watchPosition(got, bad, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  }
  function refresh() {
    if (!primary() || !connected) return;
    if (issue === 1) {
      if (watch !== null) navigator.geolocation?.clearWatch(watch);
      watch = null;
      issue = 0;
      start();
      return;
    }
    if (watch === null) {
      start();
      return;
    }
    requested = Date.now();
    load();
    navigator.geolocation.getCurrentPosition(got, bad, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  }
  function stop() {
    if (watch !== null) navigator.geolocation?.clearWatch(watch);
    watch = null;
    lastWrite = 0;
    lastCode = null;
    fix = null;
    issue = 0;
  }
  async function sync() {
    if (!primary() || !connected || !CaneBLE.live() || busy || document.hidden || data?.fw !== 2) return;
    const ms = fix ? age(fix) : Infinity;
    if (ms >= 45000 && fix) fix.place = null;
    if (Date.now() - requested > 20000 && ms > 18000 && issue !== 1) refresh();
    const label = fix?.place?.name;
    const code = label && ms < 44000 ? Morse.encode(label).morse : "";
    if (code === lastCode && (!code || Date.now() - lastWrite < 9500) && !!data.ready === !!code) return;
    busy = true;
    try {
      await CaneBLE.send("place", { code, ttl: code ? Math.min(45000, Math.floor(45000 - ms)) : 0 });
      lastWrite = Date.now();
      lastCode = code;
    } catch {
      lastCode = null;
    } finally {
      busy = false;
    }
  }
  function attach(s) {
    const alerts = s.alerts.map((e) => {
      if (!history[e.id]) {
        const at = e.time;
        const known = at > 0 && fix && Math.abs(fix.at - at) < 30;
        history[e.id] = { time: at, fix: known ? structuredCopy(fix) : null };
      }
      return { ...e, ...history[e.id] };
    });
    history = Object.fromEntries(alerts.map((e) => [e.id, history[e.id]]));
    try {
      localStorage.setItem(CaneSite.prefix + "lite-events", JSON.stringify(history));
    } catch {}
    return { ...s, fix, alerts, geoError: issue };
  }
  function save(name) {
    if (!fix || age(fix) > 45000 || fix.accuracy > 110 || !connected) return false;
    if (!/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(name) || Morse.encode(name).ms > 60000) return false;
    places = [{ lat: fix.lat, lon: fix.lon, name }, ...places.filter((p) => p.name !== name)].slice(
      0,
      12,
    );
    persist();
    return true;
  }
  function persist() {
    localStorage.setItem(CaneSite.prefix + "lite-spots", JSON.stringify(places));
    update();
  }
  function remove(i) {
    places.splice(i, 1);
    persist();
  }
  function structuredCopy(f) {
    return JSON.parse(JSON.stringify(f));
  }
  return { start, stop, refresh, attach, sync, save, remove, list: () => places, resolve, load };
})();
