"use strict";
// One operation at a time. Never infer delivery from a GATT write.
const CaneBLE = (() => {
  const uuid = (n) => "d358610" + n + "-6b98-4b82-82a7-20da145c9900";
  let device,
    state,
    alerts,
    command,
    log = [],
    revision = null,
    chain = Promise.resolve(),
    generation = 0,
    connecting = false;
  const parse = async (c) => JSON.parse(new TextDecoder().decode(await c.readValue()));
  const supported = () => !!navigator.bluetooth?.requestDevice;
  const live = () => !!device?.gatt?.connected && !!state;
  function reset() {
    generation++;
    state = alerts = command = null;
    log = [];
    revision = null;
    const d = device;
    device = null;
    if (d?.gatt?.connected) d.gatt.disconnect();
  }
  async function pair(onDrop) {
    if (connecting) return;
    connecting = true;
    reset();
    const g = generation;
    try {
      const d = await navigator.bluetooth.requestDevice({
        filters: [{ services: [uuid(0)] }, { name: "Smart Cane" }],
        optionalServices: [uuid(0)],
      });
      if (g !== generation) throw Error("cancel");
      device = d;
      d.addEventListener("gattserverdisconnected", () => {
        if (g === generation) {
          reset();
          onDrop();
        }
      });
      const server = await d.gatt.connect();
      const service = await server.getPrimaryService(uuid(0));
      const a = await service.getCharacteristic(uuid(1)),
        b = await service.getCharacteristic(uuid(2)),
        c = await service.getCharacteristic(uuid(3));
      if (g !== generation) {
        d.gatt.disconnect();
        throw Error("cancel");
      }
      alerts = b;
      command = c;
      state = a;
    } catch (e) {
      if (g === generation) reset();
      throw e;
    } finally {
      connecting = false;
    }
  }
  function serial(op) {
    const g = generation;
    const task = async () => {
      if (!live() || generation !== g) throw Error("offline");
      let h;
      try {
        return await Promise.race([
          op(g),
          new Promise((_, reject) => {
            h = setTimeout(() => {
              if (generation === g) reset();
              reject(Error("timeout"));
            }, 35000);
          }),
        ]);
      } finally {
        clearTimeout(h);
      }
    };
    const result = chain.then(task, task);
    chain = result.catch(() => {});
    return result;
  }
  async function snapshot(g) {
    const s = await parse(state);
    if (typeof s.revision !== "number" || g !== generation) throw Error("invalid");
    if (s.fw !== 2) throw Error("firmware");
    if (revision !== s.revision) {
      const rows = await parse(alerts);
      if (g !== generation || !Array.isArray(rows)) throw Error("invalid");
      log = rows.map(([id, seen, elapsed]) => ({
        id,
        seen,
        time: elapsed >= 0 ? Math.floor(Date.now() / 1000) - elapsed : 0,
      }));
      revision = s.revision;
    }
    return { ...s, alerts: log };
  }
  const poll = () => serial(snapshot);
  // Separate encrypted characteristic, never added to the telemetry snapshot.
  const session = () =>
    serial(async (g) => {
      const service = await device.gatt.getPrimaryService(uuid(0));
      const c = await service.getCharacteristic(uuid(4));
      const value = new TextDecoder().decode(await c.readValue());
      if (g !== generation || !/^[a-f0-9]{48}$/.test(value)) throw Error("session");
      return value;
    });
  function send(op, body) {
    return serial(async (g) => {
      const c = command;
      const p = new TextEncoder().encode(JSON.stringify({ op, ...body }) + "\n");
      for (let i = 0; i < p.length; i += 20) {
        if (g !== generation) throw Error("offline");
        const chunk = p.slice(i, i + 20);
        if (c.writeValueWithResponse) await c.writeValueWithResponse(chunk);
        else await c.writeValue(chunk);
      }
      const s = await snapshot(g);
      if (op === "place") {
        if (s.ready !== !!body.code) throw Error("place");
        return s;
      }
      if (op === "ack" ? !s.alerts.some((a) => a.id === body.id && a.seen) : s.id !== body.id)
        throw Error("409");
      return s;
    });
  }
  return { pair, live, supported, reset, poll, send, session };
})();
