// Numbers into words: FLOP counts, human comparisons, durations, big factors.

const SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
export const sup = (n) => String(n).replace(/[0-9-]/g, (c) => SUP[c]);

export function power(log) {
  let e = Math.floor(log + 1e-9);
  let m = Math.pow(10, log - e);
  m = m >= 9.95 ? (e++, 1) : m;
  const ms = m < 1.05 ? "" : (m < 9.95 ? m.toFixed(1).replace(/\.0$/, "") : Math.round(m)) + " × ";
  return `${ms}10${sup(e)}`;
}

export const flopText = (log) => `${power(log)} FLOP`;

// The same with <sup>, for text set in Virgil (it has no superscript digits past ³).
export function powerHTML(log) {
  let e = Math.floor(log + 1e-9);
  let m = Math.pow(10, log - e);
  m = m >= 9.95 ? (e++, 1) : m;
  const ms = m < 1.05 ? "" : (m < 9.95 ? m.toFixed(1).replace(/\.0$/, "") : Math.round(m)) + " × ";
  return `${ms}10<sup>${e}</sup>`;
}
export const flopHTML = (log) => `${powerHTML(log)} FLOP`;
export const bigNumberHTML = (x) => (x >= 1e15 ? powerHTML(Math.log10(x)) : bigNumber(x));

const WORDS = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]];
export function bigNumber(x) {
  if (x < 1e6) return Math.round(x).toLocaleString("en-US");
  if (x >= 1e15) return power(Math.log10(x));
  for (const [v, w] of WORDS) if (x >= v) {
    const n = x / v;
    return `${n < 10 ? n.toFixed(1).replace(/\.0$/, "") : Math.round(n)} ${w}`;
  }
}

// Three significant figures, trailing zeros trimmed: 175 billion, 692 million, 836,000.
export function params(n) {
  const p3 = (x) => +x.toPrecision(3);
  if (n >= 1e12) return `${p3(n / 1e12)} trillion parameters`;
  if (n >= 1e9) return `${p3(n / 1e9)} billion parameters`;
  if (n >= 1e6) return `${p3(n / 1e6)} million parameters`;
  return `${p3(n).toLocaleString("en-US")} parameters`;
}

// For screen readers: "4.7 times 10 to the 17 FLOP".
export function flopWords(log) {
  let e = Math.floor(log + 1e-9);
  let m = Math.pow(10, log - e);
  m = m >= 9.95 ? (e++, 1) : m;
  const ms = m < 1.05 ? "" : (m < 9.95 ? m.toFixed(1).replace(/\.0$/, "") : Math.round(m)) + " times ";
  return `${ms}10 to the ${e} FLOP`;
}

const UNITS = [[31557600, "year"], [2629800, "month"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]];
export function duration(sec) {
  for (const [u, name] of UNITS) {
    if (sec >= u * 0.95 || u === 1) {
      const n = sec / u;
      if (n < 1.5) return (name === "hour" ? "an " : "a ") + name;
      const r = n < 10 ? Math.round(n * 2) / 2 : n < 1000 ? Math.round(n) : +n.toPrecision(2);
      return `${r.toLocaleString("en-US")} ${name}s`;
    }
  }
}

// Rates behind the comparisons (also written out in the outro):
// you by hand ~1 FLOP/s, a phone ~1e12 FLOP/s, a gaming GPU ~1e14 FLOP/s,
// every smartphone on Earth ~5e9 phones x 1e12 = 5e21 FLOP/s.
export function compare(log) {
  const v = Math.pow(10, log);
  if (v < 3e7) return `About ${duration(v)} of you doing one sum a second, no breaks`;
  if (v < 1e12) return "Your phone does this much arithmetic in under a second";
  if (v < 1e18) return `About ${duration(v / 1e12)} of your phone running flat out`;
  if (v < 1e23) return `About ${duration(v / 1e14)} on one gaming graphics card`;
  return `Every smartphone on Earth, all at once, for about ${duration(v / 5e21)}`;
}
