// Geometry and gesture decisions are independent of rendering and the current URL.
const laneNavigation = (() => {
  function year(event) {
    return event.date.slice(0, 4);
  }
  function fullDate(date) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-GB', {
      day: d ? 'numeric' : undefined,
      month: m ? 'long' : undefined,
      year: 'numeric',
    });
  }

  // Keep events in the same month distinct, and give long historical gaps
  // extra space without dedicating most of the ruler to the early decades.
  function scale(items, width = Infinity) {
    const dates = items.map((e) => Date.parse(e.date) / 31556952000);
    const units = [0];
    for (let i = 1; i < items.length; i++) {
      units.push(units[i - 1] + 0.55 + Math.sqrt(dates[i] - dates[i - 1]));
    }
    if (units.length === 1) return [0];
    const stops = units.map((u) => u / units.at(-1));
    // At phone widths a cluster of recent releases would otherwise leave
    // four pixels per stop. Take only the extra space needed from wider gaps.
    const smallest = Math.min(...stops.slice(1).map((at, i) => at - stops[i]));
    const uniform = 1 / (stops.length - 1);
    const target = Math.min(10 / width, uniform * 0.8);
    if (smallest >= target) return stops;
    const mix = (target - smallest) / (uniform - smallest);
    return stops.map((at, i) => at * (1 - mix) + i * uniform * mix);
  }

  // A long pull crosses several stops. A short, deliberate flick still moves
  // one. Discard velocity when the reader has stopped to look before letting go.
  function dragStep(extent, touch) {
    return Math.min(500, Math.max(160, extent * (touch ? 0.72 : 0.42)));
  }

  function landing(origin, pos, velocity) {
    const destination = Math.round(pos);
    const delta = pos - origin;
    if (
      destination === Math.round(origin) &&
      Math.abs(delta) >= 0.08 &&
      Math.abs(velocity) >= 0.001 &&
      Math.sign(delta) === Math.sign(velocity)
    ) {
      return Math.round(origin) + Math.sign(delta);
    }
    return destination;
  }

  // Mark spacing is deliberately uneven. The thumb follows the pointer,
  // while the story changes at the midpoint between adjacent marks.
  function nearestMark(positions, fraction) {
    const next = positions.findIndex((p) => p >= fraction);
    if (next < 0) return positions.length - 1;
    if (!next) return 0;
    return positions[next] - fraction < fraction - positions[next - 1] ? next : next - 1;
  }

  // A wheel notch, a trackpad swipe and its long tail of small deltas each
  // have different rhythms. A sustained scroll can continue across events.
  function wheelSteps() {
    let last = -Infinity,
      stepAt = -Infinity,
      distance = 0,
      direction = 0,
      peak = 0;
    return (delta, now) => {
      if (!delta) return 0;
      const amount = Math.abs(delta);
      const fresh = now - last > 140 || Math.sign(delta) !== direction;
      if (fresh) {
        stepAt = -Infinity;
        peak = distance = 0;
        direction = Math.sign(delta);
      }
      last = now;
      peak = Math.max(peak, amount);
      distance += amount;
      const elapsed = now - stepAt;
      const first = stepAt === -Infinity;
      const deliberate = amount >= Math.min(peak * 0.6, 50);
      if (
        (first && distance >= 26) ||
        (elapsed > 105 && amount >= 90 && deliberate) ||
        (elapsed > 295 && distance >= 170 && deliberate)
      ) {
        stepAt = now;
        distance = 0;
        return direction;
      }
      return 0;
    };
  }

  const normal = (value) =>
    value
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/\b(?:reimann?|rieman)\b/g, 'riemann')
      .replace(/\bdeep[ -]seek\b/g, 'deepseek')
      .replace(/\b(gpt|llama|alphafold|o|r)[- ](?=\d{1,2}\b)/g, '$1')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  function search(items) {
    const catalogue = items.map((e) =>
      normal(
        [fullDate(e.date), e.title, e.line, e.story, e.caption, e.id, ...e.sources.map((s) => s.label)].join(
          ' '
        )
      )
    );
    return (query, i) =>
      normal(query)
        .split(' ')
        .every((word) => {
          if (/^\d{4}$/.test(word)) return year(items[i]) === word;
          if (/^[a-z]+\d+$/.test(word)) return (' ' + catalogue[i]).includes(' ' + word);
          return catalogue[i].includes(word);
        });
  }

  return { year, fullDate, scale, dragStep, landing, nearestMark, wheelSteps, search };
})();
