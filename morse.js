(function (root) {
  const table = Object.fromEntries(
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?!'-/:"].map((c, i) => [
      c,
      ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----. .-.-.- --..-- ..--.. -.-.-- .----. -....- -..-. ---...".split(
        " ",
      )[i],
    ]),
  );
  function encode(text, unit = 200) {
    const clean = text
      .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15))
      .replace(/[a-z]/g, (c) => c.toUpperCase())
      .trim()
      .replace(/\s+/gu, " ");
    const bad = [...new Set([...clean].filter((c) => c !== " " && !table[c]))];
    if (!clean || bad.length) return { bad, ms: 0, morse: "" };
    let units = 0;
    const morse = clean
      .split(" ")
      .map((word, i) => {
        if (i) units += 7;
        return [...word]
          .map((c, j) => {
            if (j) units += 3;
            const seq = table[c];
            units += seq.length - 1;
            for (const mark of seq) units += mark === "." ? 1 : 3;
            return seq;
          })
          .join(" ");
      })
      .join(" / ");
    return { morse, ms: units * unit, bad, clean };
  }
  root.Morse = { encode, table, limit: 60000 };
})(globalThis);
