"use strict";
const $ = (s) => document.getElementById(s);
const read = (key, fallback) => {
  try {
    return localStorage.getItem(CaneSite.prefix + "lite-" + key) || fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(CaneSite.prefix + "lite-" + key, value);
  } catch {}
};
let language = read("lang", "ar"),
  theme = read("theme", "system"),
  page = "home",
  data = null,
  connected = false;
const arabic = () => language === "ar",
  t = (ar, en) => (arabic() ? ar : en);
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c],
  );
const media = matchMedia("(prefers-color-scheme:dark)");
const title = () => t("العصا الذكية", "Smart Cane");
function appearance() {
  document.title = title();
  document.documentElement.dir = t("rtl", "ltr");
  document.documentElement.lang = language;
  document.documentElement.classList.toggle(
    "dark",
    theme === "dark" || (theme === "system" && media.matches),
  );
}
media.onchange = () => {
  appearance();
  document.querySelector('meta[name="theme-color"]').content =
    document.documentElement.classList.contains("dark") ? "#102C25" : "#F4F8F5";
};
const names = () => ({
  tests: t("اختبار الحساسات", "Sensor tests"),
  spots: t("الأماكن المحفوظة", "Saved places"),
  msg: t("إرسال رسالة", "Send Message"),
  pin: t("موقع العصا", "Cane Location"),
  sos: t("الاستغاثة والتنبيهات", "SOS and Alerts"),
  gear: t("الإعدادات", "Settings"),
});
const button = (k, label, css = "", attr = "") =>
  '<button data-action="' + k + '" class="' + css + '" ' + attr + ">" + label + "</button>";
const card = (body) => '<section class="stack card">' + body + "</section>";
const heading = (k, txt) => '<h2 class="cardTitle">' + icon(k) + txt + "</h2>";
const chips = (key, labels, choice) =>
  '<div class="chips">' +
  Object.entries(labels)
    .map(([id, s]) =>
      button(
        key + "-" + id,
        s,
        "chip " + (id === choice ? "chosen" : ""),
        'aria-pressed="' + (id === choice) + '"',
      ),
    )
    .join("") +
  "</div>";
const date = (v) =>
  v
    ? new Date(v * 1000).toLocaleString(t("ar-SA-u-ca-gregory", "en-GB"))
    : t("الوقت غير متاح", "Time unavailable");
const phrases = [
  ["سلام", "Hello"],
  ["توقف", "Stop"],
  ["انتظر", "Wait"],
  ["أنا هنا", "I am here"],
  ["يمين", "Right"],
  ["يسار", "Left"],
  ["احتاج مساعدة", "I need help"],
  ["ارجع", "Go back"],
  ["تعال", "Come here"],
  ["نعم", "Yes"],
  ["لا", "No"],
  ["حسنًا", "OK"],
  ["شكرًا", "Thank you"],
  ["ساعدني", "Help me"],
  ["وصلت", "I arrived"],
  ["أمامك درج", "Stairs ahead"],
  ["مرحبا", "Hello"],
  ["أنا بخير", "I am OK"],
  ["أنا قريب", "I am near"],
  ["أين أنت؟", "Where are you?"],
];
const normalize = (x) =>
  x
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/[\u064b-\u065f]/g, "")
    .replace(/\s+/g, " ");
const previewOnly = location.protocol === "file:";
let draft = "",
  mode = "ar",
  reviewed = "",
  originalTranslation = "",
  last = [],
  lastHTML = "",
  activeId = "",
  pending = false,
  tipTimer,
  selectedId = "",
  query = false,
  failed = 0;
function id() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
function say(msg) {
  clearTimeout(tipTimer);
  $("note").textContent = msg;
  tipTimer = setTimeout(() => ($("note").textContent = ""), 3300);
}
function header() {
  return (
    "<header>" +
    button("home", icon(t("right", "left")), "icon", 'aria-label="' + t("رجوع", "Back") + '"') +
    "<h1>" +
    names()[page] +
    "</h1><span></span></header>"
  );
}
// One shared presentation clock. No hardware, phone battery, or per-browser counter.
function demoBattery(now = Relay.now()) {
  const start = Date.parse("2026-12-19T02:00:00Z");
  const steps = Math.floor(Math.max(0, now - start) / (5 * 60 * 60 * 1000));
  // Simulate a recharge only after the full zero-percent interval.
  return 100 - ((8 + steps) % 101);
}
function batteryLine() {
  const level = demoBattery();
  return (
    '<span class="row status' +
    (level <= 20 ? " danger" : "") +
    '">' +
    '<svg aria-hidden="true" style="width:1.65rem;color:inherit" viewBox="0 0 28 16" fill="none">' +
    '<rect x="1" y="1" width="22" height="14" rx="3" stroke="currentColor" stroke-width="1.7"/>' +
    '<path d="M26 6v4" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>' +
    '<rect x="3" y="3" width="' +
    (18 * level) / 100 +
    '" height="10" rx="1" fill="currentColor"/></svg>' +
    t("البطارية", "Battery") +
    ' <bdi dir="ltr">' +
    level +
    "%</bdi></span>"
  );
}
function home() {
  return (
    '<div class="row brand">' +
    logo +
    '<div class="grow"><h1>' +
    title() +
    "</h1><small>" +
    roleName() +
    "</small></div>" +
    button("gear", icon("gear"), "icon", 'aria-label="' + names().gear + '"') +
    "</div>" +
    linkControls() +
    card(
      '<div class="row spread wrap"><span class="headline">' +
        t("حالة العصا", "Cane status") +
        '</span><span id="connection" aria-live="polite"></span></div><div class="live"><small id="ble" class="pip"></small><small id="net" class="pip"></small></div><div class="row spread wrap"><small id="lastSeen"></small><span id="battery"></span></div><div class="readings">' +
        ["front", "down"]
          .map(
            (key, i) =>
              '<div class="unit stack"><small>' +
              (i ? t("المسافة للأسفل", "Ground distance") : t("المسافة الأمامية", "Front distance")) +
              '</small><strong id="' +
              key +
              '">—</strong></div>',
          )
          .join("") +
        '</div><b class="danger" id="hazard" hidden></b>',
    ) +
    ["msg", "pin", "sos", "tests"]
      .map((k) =>
        button(
          k,
          '<span class="tile ' +
            (k === "sos" ? "danger" : "") +
            '">' +
            icon(k === "tests" ? "scope" : k) +
            '</span><span class="grow">' +
            names()[k] +
            "</span>" +
            (k === "sos" ? '<span class="badge" id="count" hidden></span>' : "") +
            icon(t("left", "right")),
          "card action",
        ),
      )
      .join("") +
    '<p class="hint">' +
    (primary()
      ? t(
          "أبقِ الصفحة مفتوحة وشاشة الجوال قيد التشغيل أثناء العرض.",
          "Keep this page visible and the screen awake.",
        )
      : t(
          "تصل التنبيهات هنا أثناء فتح الواجهة واتصال الجوال الأساسي.",
          "Alerts appear while this app is open and the primary phone is online.",
        )) +
    "</p>"
  );
}
function getTranslation() {
  originalTranslation =
    mode === "ar" ? phrases.find(([ar]) => normalize(ar) === normalize(draft))?.[1] || "" : "";
  reviewed = originalTranslation;
}
function compose() {
  const ar = mode === "ar";
  return (
    header() +
    card(
      heading("msg", t("رسائل سريعة", "Quick messages")) +
        '<div class="chips">' +
        phrases
          .slice(0, 6)
          .map((v, i) => button("quick-" + i, ar ? v[0] : v[1], "chip"))
          .join("") +
        "</div>" +
        chips("mode", { ar: "العربية", en: "English" }, mode) +
        '<label for="text">' +
        t("نص الرسالة", "Message") +
        '</label><textarea id="text" dir="' +
        (ar ? "rtl" : "ltr") +
        '" maxlength="500">' +
        escape(draft) +
        '</textarea><small dir="ltr" id="counter"></small>' +
        (ar
          ? '<small id="help"></small><details><summary>' +
            t("كل العبارات المترجمة", "All translated phrases") +
            '</summary><div class="chips">' +
            phrases.map((v, i) => button("quick-" + i, v[0], "chip")).join("") +
            '</div></details><div class="stack" id="review"><label for="translation">' +
            t("راجع الترجمة الإنجليزية", "Review the English translation") +
            '</label><textarea dir="ltr" id="translation" maxlength="500">' +
            escape(reviewed) +
            "</textarea></div>"
          : ""),
    ) +
    card(
      heading("radio", t("معاينة مورس", "Morse preview")) +
        '<div class="morse" dir="ltr" id="morse"></div><small id="length"></small><small id="output"></small>',
    ) +
    button("send", t("إرسال", "Send"), "", 'id="send" disabled') +
    '<div class="stack" id="recent" aria-live="polite"></div>'
  );
}
function preview() {
  if (page !== "msg") return;
  const code = Morse.encode(mode === "ar" ? (originalTranslation ? reviewed : "") : draft);
  $("counter").textContent = draft.length + "/500";
  if (mode === "ar") {
    $("review").hidden = !originalTranslation;
    $("help").textContent =
      draft.trim() && !originalTranslation
        ? t(
            "العبارة غير متوفرة. اختر عبارة مترجمة أو اكتب بالإنجليزية.",
            "Unknown phrase. Choose a translation or write in English.",
          )
        : t("الترجمة المحلية متاحة للعبارات المحفوظة.", "Saved phrases can be translated offline.");
  }
  $("morse").textContent = code.morse || "—";
  $("length").textContent = code.bad.length
    ? t("رموز غير مدعومة ", "Unsupported characters ") + code.bad.join(" ")
    : code.ms
      ? (code.ms / 1000).toFixed(1) +
        t(" ثانية", " seconds") +
        (code.ms > 60000
          ? t(" · الحد 60 ثانية", " · 60 second limit")
          : code.ms > 20000
            ? t(" · يُفضّل الاختصار", " · Try a shorter message")
            : "")
      : "";
  $("output").textContent = !connected
    ? t("بانتظار العصا", "Waiting for the cane")
    : data.busy
      ? warningText() || t("العصا مشغولة الآن", "Cane busy")
      : data.motor
        ? t("ستصل الرسالة كاهتزازات مورس.", "Morse vibrations enabled.")
        : t(
            "الهزاز غير متاح. تحقق من توصيل مشغّل الاهتزاز.",
            "Motor unavailable. Check the haptic driver.",
          );
  $("send").textContent =
    connected && data?.motor ? t("إرسال إلى الهزاز", "Send to motor") : t("إرسال", "Send");
  $("send").disabled =
    pending || !connected || waiting() || data.busy || !data.motor || !code.ms || code.ms > Morse.limit;
  return code;
}
function recent() {
  if (page !== "msg") return;
  const statuses = {
    queued: t("بانتظار رد العصا", "Waiting for the cane"),
    failed: t("تعذّر التشغيل", "Could not play"),
    expired: t("انتهت مهلة الطلب", "Request expired"),
    received: t("استلمتها العصا", "Received by cane"),
    playing: t("جارٍ التشغيل", "Playing"),
    interrupted: t("توقف التشغيل", "Interrupted"),
    completed: t("اكتمل تشغيل الاهتزاز", "Vibration sequence finished"),
    unknown: t("التشغيل غير مؤكد", "Playback unconfirmed"),
  };
  const html = last.length
    ? "<h2>" +
      t("آخر الرسائل", "Recent messages") +
      "</h2>" +
      last
        .map((m) =>
          card(
            "<bdi>" +
              escape(m.text) +
              "</bdi>" +
              (m.eng ? '<span dir="ltr">' + escape(m.eng) + "</span>" : "") +
              '<div class="morse">' +
              escape(m.code) +
              "</div><b>" +
              statuses[m.status] +
              "<br><small>" +
              date(m.time) +
              "</small>" +
              "</b>",
          ),
        )
        .join("")
    : "";
  if (html !== lastHTML) {
    $("recent").innerHTML = html;
    lastHTML = html;
  }
}
function maps(f) {
  if (!f) return "<p>" + t("لم يصل موقع العصا بعد", "No location has been received yet.") + "</p>";
  const xy = f.lat.toFixed(6) + "," + f.lon.toFixed(6);
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return (
    '<b class="position" dir="ltr">' +
    xy +
    "</b><small>" +
    date(f.at) +
    "</small>" +
    (Date.now() / 1000 - f.at > 120
      ? '<b class="danger">' +
        t("هذا الموقع أقدم من دقيقتين", "This location is over two minutes old") +
        "</b>"
      : "") +
    '<a class="secondary" target="_blank" rel="noopener noreferrer" href="' +
    (apple ? "https://maps.apple.com/?ll=" : "https://www.google.com/maps/search/?api=1&query=") +
    xy +
    '">' +
    t("فتح الموقع في الخرائط", "Open in Maps") +
    "</a>"
  );
}
function gps() {
  const f = data?.fix,
    place = f?.place,
    stale = !connected || !f || Date.now() / 1000 - f.at > 45;
  const code = Morse.encode(stale || !place ? "?" : place.name);
  return (
    card(
      heading("pin", t("موقع العصا التقريبي", "Approximate cane location")) +
        "<small>" +
        t("المصدر · الجوال الأساسي القريب من العصا", "Source · primary phone near the cane") +
        "</small>" +
        (data?.geoError === 1
          ? '<b class="danger">' +
            t("اسمح للموقع باستخدام موقع الجوال الأساسي.", "Allow location on the primary phone.") +
            "</b>"
          : "") +
        (f
          ? "<small>" +
            t("الدقة التقريبية", "Estimated accuracy") +
            " ± " +
            escape(f.accuracy) +
            t(" م", " m") +
            "</small>"
          : "") +
        (stale && f
          ? '<b class="danger">' + t("آخر موقع معروف فقط", "Last known position only") + "</b>"
          : "") +
        maps(f),
    ) +
    card(
      heading("radio", t("زر أين أنا؟", "Where am I?")) +
        (!stale && place
          ? '<b class="place" dir="ltr">' +
            escape(place.name) +
            "</b><small>" +
            escape(place.ar || "") +
            " " +
            (place.kind === "saved"
              ? t("مكان محفوظ", "Saved place")
              : place.kind === "city"
                ? t("المدينة", "City")
                : t("نطاق الحي التقريبي", "Approximate district")) +
            "</small>"
          : "<p>" +
            t(
              "إذا تعذّر تحديد الاسم، يرسل الزر علامة استفهام بمورس.",
              "If the name is unavailable, the button plays a Morse question mark.",
            ) +
            "</p>") +
        '<div class="morse" dir="ltr">' +
        escape(code.morse) +
        "</div>" +
        "<small>" +
        t(
          "الاسم من حدود الأحياء السعودية أو من الأماكن التي تحفظها. يمكنك حفظ اسم قصير مثل KSU أو LAB.",
          "Uses Saudi district boundaries or a saved name. Save a short name such as KSU or LAB.",
        ) +
        "</small>",
    ) +
    button(
      "refresh",
      icon("refresh") + t("تحديث الموقع", "Refresh location"),
      "",
      " " + (connected ? "" : "disabled"),
    ) +
    (primary()
      ? button("spots", icon("pin") + t("تسمية هذا المكان", "Name this place"), "secondary")
      : "")
  );
}
function spots() {
  return (
    card(
      heading("pin", t("احفظ اسمًا قصيرًا", "Save a short name")) +
        "<p>" +
        t(
          "يُستخدم الاسم داخل نطاق 110 أمتار تقريبًا من موقع الجوال الآن. تُحفظ الأماكن على الجوال الأساسي.",
          "Uses the phone’s current location with a radius of about 110 metres. Saved on the primary phone.",
        ) +
        "</p>" +
        '<label for="spot">' +
        t("الاسم بالإنجليزية", "English name") +
        '</label><input id="spot" placeholder="LAB" dir="ltr" maxlength="20" autocapitalize="characters">' +
        button("save", t("حفظ الموقع الحالي", "Save current position")),
    ) +
    Places.list()
      .map((p, i) =>
        card(
          '<b dir="ltr">' +
            escape(p.name) +
            "</b>" +
            button("remove-" + i, t("حذف", "Remove"), "secondary"),
        ),
      )
      .join("") +
    button("pin", t("العودة للموقع", "Back to location"), "link")
  );
}
function tests() {
  const s = connected ? data : null;
  const val = (k, unit, min = -Infinity) =>
    Number.isFinite(s?.[k]) && s[k] >= min ? s[k] + " " + unit : "—";
  const yes = (v) => (s ? (v ? t("جاهز", "Ready") : t("غير متاح", "Unavailable")) : "—");
  const tile = (ar, en, sub, value) =>
    '<section class="card metric"><small>' +
    t(ar, en) +
    '</small><b dir="ltr">' +
    escape(value) +
    '</b><small dir="ltr">' +
    sub +
    "</small></section>";
  const row = (ar, en, v) =>
    '<div class="row spread wrap"><small>' + t(ar, en) + "</small><bdi>" + escape(v) + "</bdi></div>";
  const press = (v) => (!s ? "—" : v ? t("مضغوط", "Pressed") : t("محرّر", "Released"));
  return (
    '<div class="row spread"><b>' +
    t("قراءات مباشرة", "Live readings") +
    '</b><small class="pip ' +
    (s ? "accent" : "danger") +
    '">' +
    (s ? t("متصل", "Online") : t("غير متصل", "Offline")) +
    "</small></div>" +
    '<div class="metrics">' +
    tile("أمام العصا", "Front", "TF-Luna", val("front", "cm", 1)) +
    tile("أسفل العصا", "Ground", "VL53L0X", val("down", "mm", 1)) +
    tile("الحرارة", "Temperature", "SHT41", val("temp", "°C")) +
    tile("الرطوبة", "Humidity", "SHT41", val("rh", "%", 0)) +
    "</div>" +
    card(
      heading("scope", t("حالة القطع", "Hardware status")) +
        row("البطارية · محاكاة", "Battery · simulated", demoBattery() + "%") +
        row("تحذير محلي", "Local warning", s ? warningText() || t("لا يوجد", "None") : "—") +
        row("الهزاز · DRV2605L", "Haptic driver", yes(s?.motor)) +
        row(
          "NEO-6M · اختبار فقط",
          "NEO-6M · test only",
          !s ? "—" : s.gps ? t("تثبيت", "Fix") : t("بلا تثبيت", "No fix"),
        ) +
        row("الأقمار", "Satellites", val("sats", "", 0)) +
        row("دقة الجوال الأساسي", "Phone accuracy", s?.fix ? "± " + s.fix.accuracy + " m" : "—"),
    ) +
    card(
      heading("radio", t("اختبار الأزرار", "Buttons")) +
        row("استغاثة · 27", "SOS · 27", press(s?.sosDown)) +
        row("أين أنا؟ · 32", "Location · 32", press(s?.placeDown)) +
        row("عدد ضغطات الموقع", "Location presses", s?.hits ?? "—") +
        row("الاسم على العصا", "Cane label", s?.ready ? s.fix?.place?.name || "—" : "—") +
        row(
          "تشغيل اسم المكان",
          "Location playback",
          s
            ? {
                playing: t("يعمل", "Playing"),
                completed: t("اكتمل", "Completed"),
                interrupted: t("توقّف", "Interrupted"),
                busy: t("مشغول", "Busy"),
                unavailable: t("غير متاح", "Unavailable"),
              }[s.placeStatus] || "—"
            : "—",
        ) +
        "<small>" +
        t(
          "GPIO33 محجوز. الضغط على زر الاستغاثة ثانية ونصف يفعّل تنبيهًا داخل الواجهة.",
          "GPIO33 reserved. Holding SOS for 1.5 s triggers an in-app alert.",
        ) +
        "</small>",
    ) +
    button(
      "buzz",
      icon("radio") + t("اختبار الهزاز · نبضة واحدة", "Test motor · one pulse"),
      "secondary",
      s?.motor && !s.busy ? "" : "disabled",
    ) +
    '<small class="hint">' +
    (s ? date(stamp / 1000) : t("بانتظار العصا", "Waiting for cane")) +
    "</small>"
  );
}

function alarms() {
  return (
    (data?.alerts?.length
      ? data.alerts
          .map((e) =>
            card(
              heading("sos", t("تنبيه استغاثة", "SOS alert")) +
                "<small>" +
                date(e.time) +
                "</small>" +
                (e.fix
                  ? "<small>" +
                    t("موقع الجوال الأساسي وقت التنبيه", "Primary phone at alert time") +
                    "</small>"
                  : "") +
                maps(e.fix) +
                (e.seen
                  ? '<b class="accent">' + t("تم تأكيد الاطلاع", "Acknowledged") + "</b>"
                  : button(
                      "ack-" + e.id,
                      t("تأكيد الاطلاع", "Acknowledge"),
                      "alert",
                      connected ? "" : "disabled",
                    )),
            ),
          )
          .join("")
      : card(
          '<div class="center">' +
            icon("check", "xl") +
            "<p>" +
            (connected
              ? t("لا توجد تنبيهات حاليًا", "No alerts at the moment.")
              : t("بانتظار الاتصال بالعصا", "Waiting for the cane")) +
            "</p></div>",
        )) +
    "<small>" +
    t(
      "تظهر الاستغاثات هنا أثناء الاتصال وفتح الصفحة. تُحفظ آخر ستة تنبيهات على العصا.",
      "Alerts appear while connected with this page open. The cane retains six recent alerts.",
    ) +
    "</small>"
  );
}
function settings() {
  return (
    header() +
    card(
      heading("globe", t("لغة التطبيق", "Language")) +
        chips("lang", { ar: "العربية", en: "English" }, language),
    ) +
    card(
      heading("sun", t("المظهر", "Appearance")) +
        chips(
          "theme",
          { light: t("فاتح", "Light"), dark: t("داكن", "Dark"), system: t("النظام", "System") },
          theme,
        ),
    ) +
    card(
      heading("radio", roleName()) +
        '<b id="motor"></b><small id="temperature"></small><span id="battery"></span><small>' +
        t("محاكاة للعرض · تنقص نقطة مئوية كل ٥ ساعات", "Simulated for display · drops 1% every 5 hours") +
        "</small>" +
        (primary()
          ? button("revoke", t("إلغاء مشاركة العصا", "Revoke sharing"), "secondary", 'id="revoke"')
          : button(
              "forget",
              t("نسيان الرابط على هذا الجوال", "Forget link on this phone"),
              "secondary",
            )) +
        button("switch", t("تغيير وضع الجوال", "Change phone role"), "secondary"),
    ) +
    (Relay.valid() ? button("copy", t("نسخ رابط المرافق", "Copy caregiver link"), "secondary") : "") +
    card(
      heading("phone", t("على الآيفون", "On iPhone")) +
        "<p>" +
        t(
          "للمرافق، افتح الرابط في Safari واضغط مشاركة ثم إضافة إلى الشاشة الرئيسية وفعّل فتح كتطبيق ويب. افتح الأيقونة واختر المرافق. للجوال الأساسي، افتح الرابط في Bluefy واترك شاشة الجوال مفتوحة.",
          "For a caregiver, use Safari → Share → Add to Home Screen → Open as Web App. Select Caregiver in the installed app. For the primary phone, keep the page open in Bluefy.",
        ) +
        "</p>",
    )
  );
}
const warningText = () =>
  ({
    "... --- ...": t("عائق قريب جدًا", "Very close obstacle"),
    "-..": t("انخفاض في مستوى الأرض", "Ground drop"),
    "..-.": t("عائق أمامي", "Obstacle ahead"),
    "....": t("حرارة مرتفعة", "High temperature"),
  })[data?.warning] || "";
function change() {
  if (!started) return;
  const active = (data?.alerts || []).filter((e) => !e.seen);
  $("urgent").hidden = !active.length || page === "sos";
  $("urgent").innerHTML = icon("sos") + t("تنبيه استغاثة · فتح", "SOS alert · Open");
  updateLinks();
  const battery = $("battery");
  if (battery && battery.dataset.level !== String(demoBattery())) {
    battery.innerHTML = batteryLine();
    battery.dataset.level = String(demoBattery());
  }
  if (page === "home") {
    $("connection").innerHTML =
      '<span class="row status ' +
      (!connected ? "danger" : "") +
      '">' +
      icon(connected ? "check" : "off") +
      (previewOnly
        ? t("معاينة", "Preview")
        : pairing
          ? t("جارٍ الاتصال", "Connecting")
          : connected
            ? t("متصلة", "Online")
            : t("غير متصلة", "Offline")) +
      "</span>";
    for (const k of ["front", "down"])
      $("" + k).textContent = connected && data[k] > 0 ? data[k] + (k === "front" ? " cm" : " mm") : "—";
    $("hazard").hidden = !connected || !warningText();
    $("hazard").textContent = warningText();
    $("count").hidden = !active.length;
    $("count").textContent = active.length;
  }
  if (page === "msg") {
    preview();
    recent();
  }
  if (page === "gear") {
    $("motor").textContent = !connected
      ? "—"
      : data.motor
        ? t("الهزاز جاهز", "Motor ready")
        : t("الهزاز غير مفعّل", "Motor disabled");
    $("temperature").textContent =
      connected && Number.isFinite(data.temp)
        ? t("الحرارة", "Temperature") + " · " + data.temp + " °C"
        : "";
  }
  if (page === "pin" || page === "sos" || page === "tests") {
    const html = page === "pin" ? gps() : page === "tests" ? tests() : alarms();
    if (lastHTML !== html) {
      $("panel").innerHTML = html;
      lastHTML = html;
    }
  }
}
paths.scope = "M2 12h5l3-8 4 16 3-8h5";
paths.bt = "M6 6l12 12-6 4V2l6 4L6 18";
paths.person = "M15.8 7a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 1 1 7.6 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2";
let role = read("role", ""),
  started = false,
  pairing = false,
  online = false,
  linked = "",
  error = "",
  packet = null,
  receipt = null,
  stamp = 0,
  reported = 0,
  problem = false,
  alarmKey = "",
  wakeLock;
const primary = () => role === "primary",
  roleName = () => (primary() ? t("الجوال الأساسي", "Primary phone") : t("المرافق", "Caregiver"));
const waiting = () => last.some((m) => m.status === "queued");
const intro = () => (!role ? "role" : "");
function wizard(step) {
  const row = (r, i, label, text) =>
    button(
      "role-" + r,
      '<span class="tile">' +
        icon(i) +
        '</span><span class="grow">' +
        label +
        "<small>" +
        text +
        "</small></span>" +
        icon(t("left", "right")),
      "card action role",
    );
  if (step === "language")
    return (
      '<div class="stack">' +
      icon("globe", "xl") +
      '<h1>اختر لغتك</h1><p dir="ltr">Choose your language</p></div>' +
      button("lang-ar", "العربية") +
      button("lang-en", "English", "secondary")
    );
  if (step === "theme")
    return (
      "<h1>" +
      t("اختر المظهر", "Choose appearance") +
      "</h1>" +
      [
        ["light", "sun", "فاتح", "Light"],
        ["dark", "moon", "داكن", "Dark"],
        ["system", "phone", "النظام", "System"],
      ]
        .map(([k, i, a, b]) => button("theme-" + k, icon(i) + t(a, b), "choice"))
        .join("")
    );
  return (
    '<div class="center hero">' +
    logo +
    "<h1>" +
    title() +
    "</h1></div><h2>" +
    t("كيف ستستخدم هذا الجوال؟", "How will you use this phone?") +
    "</h2>" +
    row(
      "primary",
      "bt",
      t("الجوال الأساسي", "Primary phone"),
      t(
        "يتصل بالعصا بالبلوتوث ويشارك موقعه مع من يملك الرابط.",
        "Connects over Bluetooth and shares its location with link holders.",
      ),
    ) +
    row(
      "care",
      "person",
      t("المرافق", "Caregiver"),
      t(
        "يتابع الموقع والتنبيهات ويرسل الرسائل عن بُعد.",
        "Checks location and alerts, and sends messages remotely.",
      ),
    ) +
    '<p class="hint">' +
    t("يمكنك تغيير اختيارك من الإعدادات.", "Change your choice in Settings anytime.") +
    "</p>" +
    button("lang-" + t("en", "ar"), t("English", "العربية"), "link")
  );
}
function linkControls() {
  const direct = primary()
    ? CaneBLE.supported() && !previewOnly
      ? '<div id="direct" class="stack">' +
        button("connect", icon("bt") + t("اتصال بالعصا", "Connect cane"), "", 'id="connect"') +
        '<small class="hint">' +
        t(
          "اختر Smart Cane ووافق على طلب البلوتوث إذا ظهر. يتم الربط تلقائيًا.",
          "Select Smart Cane and accept the Bluetooth prompt if it appears. Sharing is set up automatically.",
        ) +
        "</small></div>"
      : card(
          heading("bt", t("الاتصال بالبلوتوث", "Bluetooth connection")) +
            "<p>" +
            t(
              "على الآيفون افتح رابط الواجهة في Bluefy. على أندرويد استخدم Chrome. يلزم رابط HTTPS.",
              "Open the HTTPS link in Bluefy on iPhone or Chrome on Android.",
            ) +
            '</p><a href="https://apps.apple.com/sa/app/bluefy-web-ble-browser/id1492822055">Bluefy · App Store</a>' +
            button("copy", t("نسخ رابط الواجهة", "Copy app link"), "secondary"),
        )
    : "";
  if (primary())
    return (
      direct +
      '<div id="shareCane" hidden>' +
      button("copy", icon("person") + t("نسخ رابط المرافق", "Copy caregiver link"), "secondary") +
      "</div>"
    );
  if (Relay.valid()) return "";
  return card(
    heading("person", t("رابط المرافق", "Caregiver link")) +
      "<p>" +
      t(
        "افتح الرابط المرسل من الجوال الأساسي. بعد اتصاله بالعصا يظهر زر «نسخ رابط المرافق».",
        "Open the link sent from the primary phone. After connecting to the cane it offers Copy caregiver link.",
      ) +
      "</p>",
  );
}
function render() {
  appearance();
  lastHTML = "";
  document.querySelector('meta[name="theme-color"]').content =
    document.documentElement.classList.contains("dark") ? "#102C25" : "#F4F8F5";
  $("previewOnly").hidden = !previewOnly;
  $("previewOnly").textContent = t(
    "معاينة محلية · الاتصال يتطلب نشر الموقع",
    "Local preview · deploy to connect",
  );
  const step = intro();
  $("content").className = step ? "stack wizard" : "stack";
  if (step) {
    $("content").innerHTML = wizard(step);
    return;
  }
  if (!started) {
    started = true;
    mode = language;
    if (!previewOnly)
      Relay.start(role, {
        status: onStatus,
        command,
        live,
        problem: () => {
          problem = true;
        },
      });
  }
  $("content").innerHTML =
    page === "home"
      ? home()
      : page === "msg"
        ? compose()
        : page === "gear"
          ? settings()
          : page === "spots"
            ? header() + spots()
            : header() + '<div class="stack" id="panel"></div>';
  change();
}
function navigate(k) {
  location.hash = (Relay.valid() ? Relay.url().split("#")[1] + "/" : "") + k;
}
function route() {
  const target = location.hash.slice(1).split("/").pop();
  page = ["gear", "msg", "pin", "sos", "tests", ...(primary() ? ["spots"] : [])].includes(target)
    ? target
    : "home";
  render();
  scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
function onStatus(v) {
  const old = linked;
  online = v.online;
  linked = v.linked;
  error = v.error;
  if (!linked && old && !primary()) {
    data = null;
    packet = null;
    last = [];
    stamp = 0;
  }
  if (linked) {
    if (!old) reported = 0;
  }
  if (online) problem = false;
  check();
}
function live(v) {
  packet = v;
  if (v?.snapshot) {
    const validFix = (f) =>
      f &&
      Number.isFinite(f.lat) &&
      Math.abs(f.lat) <= 90 &&
      Number.isFinite(f.lon) &&
      Math.abs(f.lon) <= 180 &&
      f.at > 0
        ? f
        : null;
    const alerts = Object.values(v.snapshot.alerts || {})
      .filter((a) => a && Number.isSafeInteger(a.id))
      .map((a) => ({ ...a, fix: validFix(a.fix) }));
    data = { ...v.snapshot, fix: validFix(v.snapshot.fix), alerts };
  }
  if (v?.ble) stamp = v.time;
  if (!v?.snapshot) {
    data = null;
    stamp = 0;
  }
  check();
}
function check() {
  if (!started) return;
  if (!primary())
    connected = !!(online && linked && packet?.ble && data && Relay.now() - packet.time < 15000);
  else if (connected && Date.now() - stamp > 10000) connected = false;
  for (const m of last) {
    if (data?.id === m.id)
      m.status = !connected && ["playing", "received"].includes(data.status) ? "unknown" : data.status;
    else if (packet?.receipt?.key === m.id) m.status = packet.receipt.status;
    else if (m.status === "queued" && Date.now() - 1000 * m.time > 21000) m.status = "unknown";
    else if (["playing", "received"].includes(m.status) && (!connected || data?.id !== m.id))
      m.status = "unknown";
  }
  change();
}
async function wake() {
  if (
    !primary() ||
    !CaneBLE.live() ||
    document.hidden ||
    !navigator.wakeLock ||
    (wakeLock && !wakeLock.released)
  )
    return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
  } catch {}
}
function updateLinks() {
  const fresh = packet && online && Relay.now() - packet.time < 15000;
  let issue = "";
  if (error === "taken")
    issue = t(
      "يوجد جوال أساسي نشط. اختر المرافق أو أغلق الجوال السابق وانتظر 15 ثانية.",
      "Another primary phone is active. Select Caregiver or close it and wait 15 s.",
    );
  else if (error === "link" && (page !== "home" || Relay.valid()))
    issue = t(
      "تعذّر الربط. افتح رابط المرافق من الجوال الأساسي.",
      "Open the caregiver link from the primary phone.",
    );
  else if (!primary() && linked && !connected) {
    issue = !online
      ? t("انقطع اتصال هذا الجوال بالخدمة.", "This phone lost the cloud connection.")
      : !packet
        ? t("بانتظار اتصال الجوال الأساسي بالعصا.", "Waiting for the primary phone to connect.")
        : fresh && !packet.ble
          ? t(
              "انقطع اتصال البلوتوث بين العصا والجوال الأساسي.",
              "Bluetooth disconnected between the cane and primary phone.",
            )
          : t(
              "توقفت تحديثات الجوال الأساسي. تحقق من الإنترنت وفتح الواجهة.",
              "No recent update from the primary phone. Check its internet and keep the app open.",
            );
  } else if (primary() && stamp && !connected)
    issue = t("فُقد الاتصال بالعصا. أعد الاتصال بالبلوتوث.", "Cane disconnected. Reconnect Bluetooth.");
  else if (primary() && linked && (!online || problem))
    issue = t(
      "توقفت المشاركة عن بُعد. تعمل حساسات العصا محليًا.",
      "Sharing paused. Local obstacle detection remains active.",
    );
  else if (connected && !data.storage)
    issue = t("تعذر حفظ التنبيهات على العصا.", "Cannot persist cane alerts.");
  if ($("lost").textContent !== issue) $("lost").textContent = issue;
  $("lost").hidden = !issue;
  if ($("backup") && location.origin !== CaneSite.service) {
    const back = $("backup");
    back.hidden = !(Relay.valid() && error === "network");
    if (!back.hidden) {
      back.textContent = t(
        "تعذّر الربط عن بُعد. افتح النسخة الأصلية",
        "Relay unavailable. Open original site",
      );
      back.href = CaneSite.service + "/#" + Relay.url().split("#")[1];
    } else back.removeAttribute("href");
  }
  const sos = data?.alerts?.find((a) => !a.seen)?.id;
  const key = sos || issue;
  if (key && key !== alarmKey && navigator.vibrate) navigator.vibrate(sos ? [180, 100, 180] : 120);
  alarmKey = key;
  if ($("revoke")) {
    $("revoke").hidden = !Relay.valid();
    $("revoke").textContent = linked
      ? t("إيقاف المشاركة ومسح الجلسة", "Stop sharing and clear session")
      : t("استئناف المشاركة", "Resume sharing");
  }
  if (page !== "home") return;
  if ($("shareCane")) $("shareCane").hidden = !(connected && linked && Relay.valid());
  if ($("direct")) {
    $("direct").hidden = connected;
    $("connect").disabled = pairing;
  }
  $("ble").textContent =
    t("بلوتوث العصا", "Cane BLE") +
    " · " +
    (connected
      ? t("متصل", "Online")
      : primary() || fresh
        ? t("مفصول", "Offline")
        : t("غير معروف", "Unknown"));
  $("ble").className = "pip " + (connected ? "accent" : "");
  $("net").textContent =
    (primary() ? t("المشاركة", "Sharing") : t("الجوال الأساسي", "Primary")) +
    " · " +
    (linked
      ? online && !problem && (primary() || fresh)
        ? t("متصل", "Online")
        : t("متوقف", "Paused")
      : t("غير مرتبط", "Not linked"));
  $("net").className = "pip " + (linked && online && !problem && (primary() || fresh) ? "accent" : "");
  $("lastSeen").textContent = stamp
    ? t("آخر قراءة · ", "Last reading · ") + date(stamp / 1000)
    : t("بانتظار أول قراءة", "Waiting for first reading");
}
async function publish(force = false) {
  if (!primary() || !linked || (!connected && !stamp) || (!force && Date.now() - reported < 1050)) return;
  reported = Date.now();
  try {
    await Relay.publish(connected, data, receipt);
    problem = false;
  } catch {
    problem = true;
  }
}
function drop() {
  connected = false;
  Places.stop();
  pairing = false;
  wakeLock?.release().catch(() => {});
  check();
  publish(true);
}
function accept(s, force = false) {
  force =
    force ||
    !connected ||
    data?.revision !== s.revision ||
    data?.status !== s.status ||
    data?.warning !== s.warning;
  data = Places.attach(s);
  stamp = Date.now();
  failed = 0;
  connected = true;
  Places.start();
  Places.sync();
  check();
  publish(force);
}
async function refresh() {
  if (!started || previewOnly || !primary() || query || document.hidden || pairing) return;
  if (!CaneBLE.live()) {
    if (connected) drop();
    else if (stamp && Date.now() - stamp < 16000) publish();
    return;
  }
  query = true;
  try {
    accept(await CaneBLE.poll());
  } catch {
    if (++failed >= 2) {
      CaneBLE.reset();
      drop();
    }
  } finally {
    query = false;
  }
}
async function command(cmd, expired) {
  let result = "failed";
  try {
    if (expired || document.hidden) result = "expired";
    else if (!["ack", "refresh", "message"].includes(cmd.op)) return;
    else if (connected && cmd.op === "refresh") {
      Places.refresh();
      accept(await CaneBLE.poll(), true);
      result = "refreshed";
    } else if (connected) {
      const body =
        cmd.op === "ack" ? { id: cmd.alert } : { id: cmd.key, motor: cmd.motor, code: cmd.code };
      const s = await CaneBLE.send(cmd.op, body);
      result = cmd.op === "ack" ? "ack" : s.status;
      accept(s, true);
    }
  } catch (e) {
    if (e.message !== "409") result = "unknown";
  }
  receipt = { key: cmd.key, status: result };
  await publish(true);
}
async function api(op, body) {
  if (primary()) return accept(await CaneBLE.send(op, body), true);
  await Relay.submit(
    op === "ack"
      ? { op, key: id(), alert: body.id }
      : { op, key: body.id, code: body.code, motor: body.motor },
  );
  if (op === "ack") say(t("بانتظار تأكيد العصا", "Waiting for cane confirmation"));
}
function restart() {
  history.replaceState(null, "", Relay.url());
  location.reload();
}
async function handle(a, key, k, b) {
  if (a === "save") {
    const ok = Places.save($("spot").value.trim().toUpperCase());
    if (ok) {
      navigate("pin");
      say(t("حُفظ الاسم", "Place saved"));
    } else
      say(
        t("تحقق من الموقع واكتب اسمًا إنجليزيًا قصيرًا.", "Check the fix and enter a short English name."),
      );
    return true;
  }
  if (key === "remove") {
    Places.remove(Number(k));
    render();
    return true;
  }
  if (a === "buzz") {
    if (connected && data.motor && !data.busy)
      try {
        await api("message", { id: id(), motor: true, code: "." });
        say(t("طُلبت نبضة اختبار", "Test pulse requested"));
      } catch {
        say(t("تعذر الاختبار", "Test failed"));
      }
    return true;
  }
  if (a === "revoke") {
    if (!linked) {
      Relay.resume();
      await publish(true);
      return true;
    }
    if (
      confirm(
        t(
          "إيقاف مشاركة قراءات العصا ومسح آخر موقع من الخدمة؟",
          "Stop sharing and clear last shared location?",
        ),
      )
    ) {
      try {
        await Relay.revoke();
        say(t("توقفت المشاركة", "Sharing stopped"));
      } catch {
        say(t("توقف الرفع. تعذّر تأكيد المسح.", "Updates stopped. Deletion unconfirmed."));
      }
    }
    return true;
  }
  if (key === "role") {
    write("role", k);
    role = k;
    render();
    return true;
  }
  if (a === "resetlang") {
    write("lang", "");
    render();
    return true;
  }
  if (a === "retry") {
    restart();
    return true;
  }
  if (a === "switch" || a === "forget") {
    if (!confirm(t("سيُغلق الاتصال على هذا الجوال. متابعة؟", "Disconnect this phone and continue?")))
      return true;
    write("role", "");
    if (a === "forget") {
      localStorage.removeItem(CaneSite.prefix + "lite-secret");
      CaneBLE.reset();
      location.replace(CaneSite.base);
      return true;
    }
    CaneBLE.reset();
    restart();
    return true;
  }
  if (a === "copy") {
    try {
      await navigator.clipboard.writeText(Relay.url());
      say(t("نُسخ الرابط", "Link copied"));
    } catch {
      say(t("انسخ الرابط من شريط العنوان", "Copy the address from your browser"));
    }
    return true;
  }
  if (a !== "connect") return false;
  b.disabled = true;
  try {
    if (a === "connect") {
      pairing = true;
      change();
      await CaneBLE.pair(drop);
      let s;
      for (let i = 0; i < 18 && CaneBLE.live(); i++) {
        try {
          s = await CaneBLE.poll();
          break;
        } catch {
          await new Promise((r) => setTimeout(r, 950));
        }
      }
      if (!s) throw Error("pair");
      try {
        const session = await CaneBLE.session();
        await Relay.fromCane(session);
        history.replaceState(null, "", Relay.url());
      } catch {
        if (!Relay.valid())
          say(
            t(
              "البلوتوث متصل. حدّث برنامج العصا للربط التلقائي.",
              "Bluetooth connected. Update the cane firmware for automatic sharing.",
            ),
          );
      }
      if (!CaneBLE.live()) throw Error("offline");
      accept(s, true);
      wake();
    }
  } catch (e) {
    if (a === "connect") {
      CaneBLE.reset();
      drop();
    }
    say(
      t(
        "تحقق من البلوتوث. إذا سبق الاقتران وتعذّر الاتصال، انسَ Smart Cane في إعدادات البلوتوث ثم أعد المحاولة.",
        "Check Bluetooth. If pairing fails after an update, forget Smart Cane in Bluetooth settings and reconnect.",
      ),
    );
  } finally {
    pairing = false;
    b.disabled = false;
    change();
  }
  return true;
}

$("content").addEventListener("input", (e) => {
  if (e.target.id === "text") {
    draft = e.target.value;
    getTranslation();
    if ($("translation")) $("translation").value = reviewed;
  }
  if (e.target.id === "translation") reviewed = e.target.value;
  selectedId = "";
  preview();
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const a = b.dataset.action,
    [key, k] = a.split("-");
  if (await handle(a, key, k, b)) return;
  if (["home", "pin", "msg", "gear", "sos", "tests", "spots"].includes(a)) {
    navigate(a);
    return;
  }
  if (key === "lang") {
    language = k;
    write("lang", k);
    render();
    return;
  }
  if (key === "theme") {
    theme = k;
    write("theme", k);
    render();
    return;
  }
  if (key === "mode" || key === "quick") {
    if (key === "mode") {
      if (k === mode) return;
      mode = k;
      draft = "";
    } else draft = phrases[+k][mode === "ar" ? 0 : 1];
    selectedId = "";
    getTranslation();
    render();
    return;
  }
  if (a === "refresh") {
    if (primary()) {
      Places.refresh();
      await refresh();
    } else if (connected) {
      b.disabled = true;
      try {
        await Relay.submit({ op: "refresh", key: id() });
        say(
          t(
            "طلبنا موقع الجوال الأساسي. يبقى الموقع السابق حتى وصول التحديث.",
            "Reading requested. Last fix retained until a new one arrives.",
          ),
        );
      } catch {
        say(t("تعذّر طلب التحديث.", "Could not request update."));
      } finally {
        b.disabled = false;
      }
      return;
    }
    say(
      connected
        ? t("طلبنا تحديث موقع الجوال الأساسي", "Requested phone location")
        : t("العصا غير متصلة", "Cane offline"),
    );
    return;
  }
  if (!connected || pending) return;
  pending = true;
  b.disabled = true;
  try {
    if (key === "ack") {
      await api("ack", { id: Number(k) });
    }
    if (a === "send") {
      const code = preview();
      if (!code.ms || code.ms > Morse.limit || data.busy || !data.motor) return;
      const item = {
        id: selectedId || id(),
        text: draft,
        eng: mode === "ar" ? reviewed : "",
        code: code.morse,
        status: "queued",
        time: Date.now() / 1000,
      };
      selectedId = item.id;
      if (!last.some((x) => x.id === item.id)) last = [item, ...last].slice(0, 6);
      await api("message", { code: item.code, id: item.id, motor: true });
      const rec = last.find((x) => x.id === item.id);
      if (rec && primary() && data.id === rec.id) rec.status = data.status;
      if (selectedId === item.id) {
        draft = "";
        reviewed = "";
        originalTranslation = "";
        selectedId = "";
        if (page === "msg") render();
      }
      $("recent")?.scrollIntoView({ block: "nearest" });
    }
  } catch (ex) {
    for (const m of last) if (m.status === "queued") m.status = "unknown";
    say(
      ex.message === "409"
        ? t("العصا مشغولة، حاول بعد زوال التنبيه.", "Cane busy. Try after the alert.")
        : t("لم يتأكد وصول الطلب.", "Request not confirmed."),
    );
  } finally {
    pending = false;
    b.disabled = false;
    change();
    await refresh();
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    wake();
    refresh();
    check();
  }
});
appearance();
$("content").className = "stack wizard";
$("content").innerHTML = '<div class="center splash">' + logo + "<h1>" + title() + "</h1></div>";
setTimeout(route, 650);
if (!previewOnly) {
  setInterval(() => {
    if (started) {
      check();
      refresh();
      Relay.deliver();
    }
  }, 750);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
}
