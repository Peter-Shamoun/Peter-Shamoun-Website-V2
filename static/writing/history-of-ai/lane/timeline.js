(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const stage = $('#stage'),
    rail = $('.rail'),
    scale = $('.scale');
  const head = $('.playhead'),
    divisions = $('.divisions'),
    preview = $('.preview');
  const sheet = $('#sheet'),
    details = $('#details');
  const companion = $('.companion');
  const split = matchMedia('(min-width: 950px) and (min-height: 510px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const last = events.length - 1;
  const between = (x, lo = 0, hi = last) => Math.min(hi, Math.max(lo, x));
  const two = (x) => String(x).padStart(2, '0');
  const icon = (name) => '<svg aria-hidden="true" class="icon"><use href="#' + name + '"/></svg>';
  const { year, fullDate } = laneNavigation;
  let positions = laneNavigation.scale(events);
  const matches = laneNavigation.search(events);
  const nameOf = (i) => year(events[i]) + ' · ' + events[i].title;
  const pageTitle = document.title;
  const timelineTitle = $('.brand').textContent.trim();
  const datedName = (i) => fullDate(events[i].date) + ' · ' + events[i].title;
  const stops = new Map();
  let index = -1,
    position = 0,
    animation = 0;
  const labels = [],
    markers = [];
  let labelGap = 0,
    scaleWidth = 0,
    scrubbing = null,
    drag = null;

  // Native scroll commands don't always produce a wheel event. Keep their
  // scroll distance inside the timeline, so jumping to a distant date never
  // moves the document viewport. Preserve page scrolling for enlarged text.
  const exhibition = $('.exhibition');
  const journey = $('.journey');
  let stride = 0,
    scrollEnd = 0;
  function syncScroll() {
    clearTimeout(scrollEnd);
    scrollEnd = 0;
    if (stride && !scrubbing && Math.abs(journey.scrollTop - index * stride) > 0.5) {
      journey.scrollTop = index * stride;
    }
  }
  function setScrollRange() {
    const height = document.documentElement.clientHeight;
    const length = exhibition.offsetHeight <= height + 1 ? between(Math.round(height / 4), 144, 220) : 0;
    if (length === stride) return;
    stride = length;
    journey.classList.toggle('has-track', !!stride);
    journey.style.setProperty('--travel', stride * last + 'px');
    syncScroll();
  }
  journey.addEventListener(
    'scroll',
    () => {
      if (!stride || sheet.open || scrubbing || drag) return;
      if (Math.abs(journey.scrollTop - index * stride) < 0.6) {
        if (scrollEnd) go(index, true);
        return;
      }
      const progress = between(journey.scrollTop / stride);
      cancelAnimationFrame(animation);
      clearTimeout(scrollEnd);
      if (!reduced.matches) paint(progress);
      scrollEnd = setTimeout(() => go(Math.round(progress)), 110);
    },
    { passive: true }
  );

  let hashTimer,
    lastHash = -Infinity,
    canLink = true;
  function updateURL() {
    clearTimeout(hashTimer);
    if (!canLink || scrubbing || (!location.hash && index === 0)) return;
    const key = '#' + events[index].id;
    if (location.hash === key) return;
    // WebKit and Chromium both rate-limit rapid writes to session history.
    const delay = 160 - (performance.now() - lastHash);
    if (delay > 0) {
      hashTimer = setTimeout(updateURL, delay + 1);
      return;
    }
    lastHash = performance.now();
    try {
      history.replaceState(null, '', key);
    } catch (error) {
      // Some local file viewers and srcdoc frames forbid history updates.
      // A blocked address bar must not block the underlying timeline.
      if (error.name !== 'SecurityError') throw error;
      canLink = false;
    }
  }
  function makeScale() {
    const width = scale.clientWidth;
    if (!width || width === scaleWidth) return;
    scaleWidth = width;
    positions = laneNavigation.scale(events, width);
    preview.hidden = true;
    const step = width < 500 ? 54 : 70;
    let previous = -Infinity;
    const nodes = [];
    labels.length = markers.length = 0;
    labelGap = 48 / width;
    const mark = (at, type, label = '') => {
      const item = document.createElement('span');
      item.className = type;
      item.style.setProperty('--at', at * 100 + '%');
      item.textContent = label;
      nodes.push(item);
      return item;
    };
    positions.forEach((at, i) => {
      markers.push(mark(at, 'milestone'));
      const x = at * width;
      const regular = !i || i === last || (x - previous > step && width - x > step);
      labels.push({ i, regular, node: mark(at, 'tick-label', year(events[i])) });
      if (regular) previous = x;
      if (i === last) return;
      const gap = positions[i + 1] - at;
      const count = Math.round((gap * width) / 7);
      for (let j = 1; j < count; j++) mark(at + (gap * j) / count, j === count / 2 ? 'tick mid' : 'tick');
    });
    divisions.replaceChildren(...nodes);
    moveHead(position);
  }

  function moveHead(pos, pointer) {
    const a = Math.floor(pos),
      b = Math.ceil(pos),
      fraction = pos - a;
    const at = pointer ?? positions[a] + (positions[b] - positions[a]) * fraction;
    const currentYear = Math.round(
      Number(year(events[a])) * (1 - fraction) + Number(year(events[b])) * fraction
    );
    head.style.setProperty('--at', at * 100 + '%');
    head.dataset.year = currentYear;
    for (const { i, regular, node } of labels) {
      const hidden =
        !regular || Math.abs(positions[i] - at) < labelGap || Number(year(events[i])) === currentYear;
      if (node.hidden !== hidden) node.hidden = hidden;
      markers[i].classList.toggle('active', Math.abs(positions[i] - at) < labelGap * 0.12);
    }
  }
  function makeStop(i) {
    if (stops.has(i)) return stops.get(i);
    const e = events[i];
    const article = document.createElement('article');
    article.className = 'stop';
    article.dataset.event = e.id;
    article.setAttribute('aria-labelledby', 'title-' + i);
    article.innerHTML = `<div class="copy">
      <time class="year" datetime="${e.date}">${year(e)}</time>
      <h2 class="title" id="title-${i}">${e.title}</h2>
      <p class="summary">${e.line}</p>
      <button class="read" aria-haspopup="dialog">${icon('add')}Read the story</button>
      </div><figure></figure>`;
    const figure = article.querySelector('figure');
    figure.append(figures.plate(e));
    if (e.caption) {
      const caption = document.createElement('figcaption');
      caption.innerHTML = '<span class="number">Fig. ' + two(i + 1) + '</span>' + e.caption;
      figure.append(caption);
    }
    article.querySelector('.read').addEventListener('click', () => showStory(i));
    stage.append(article);
    stops.set(i, article);
    return article;
  }

  // The stage is a strip in event coordinates. Dragging positions it directly,
  // while clicks and keystrokes animate to a whole event.
  function paint(pos, pointer) {
    position = between(pos);
    const left = Math.floor(position),
      right = Math.ceil(position);
    for (let i = left; i <= right; i++) makeStop(i);
    for (const [i, article] of stops) {
      const hidden = i < left || i > right;
      if (article.hidden !== hidden) article.hidden = hidden;
      if (article.inert !== (i !== index)) article.inert = i !== index;
      if (article.hidden) continue;
      const dx = i - position;
      article.style.transform = 'translate3d(' + dx * 100 + '%,0,0)';
    }
    moveHead(position, pointer);
    if (drag || scrubbing) $('.counter b').textContent = two(Math.round(position) + 1);
  }
  function animate(destination) {
    const start = performance.now(),
      origin = position;
    const duration = 270 + Math.min(1, Math.abs(destination - origin)) * 210;
    function frame(now) {
      const t = between((now - start) / duration, 0, 1);
      const step = 1 - (1 - t) ** 3 * (1 + 1.8 * t);
      paint(t < 1 ? origin + (destination - origin) * step : destination);
      if (t < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }
  function go(n, instant = false) {
    const target = between(n);
    cancelAnimationFrame(animation);
    $('.counter b').textContent = two(target + 1);
    if (target !== index) {
      index = target;
      updateURL();
      document.title = index === 0 ? pageTitle : nameOf(index) + ' — ' + timelineTitle;
      $('.controls').classList.toggle('at-end', index === last);
      $('#prev').disabled = !index;
      const again = index === last;
      $('#next use').setAttribute('href', again ? '#again' : '#arrow');
      $('#next').setAttribute('aria-label', again ? 'Back to 1943' : 'Next event');
      $('#next').title = again ? 'Back to 1943' : nameOf(index + 1);
      $('#prev').title = index ? nameOf(index - 1) : '';
      rail.setAttribute('aria-valuenow', index + 1);
      rail.setAttribute('aria-valuetext', datedName(index));
      $('#announce').textContent = nameOf(index) + ', ' + (index + 1) + ' of ' + events.length;
    }
    syncScroll();
    if (instant || reduced.matches || Math.abs(index - position) > 1.9 || index === position) paint(index);
    else animate(index);
  }

  function openPanel(mode, label, content) {
    // A pending native scroll or interrupted slide must not change a story
    // while the reader is open.
    go(index, true);
    sheet.dataset.mode = mode;
    $('.panel-head span').textContent = label;
    details.innerHTML = content;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    $('.panel').scrollTop = 0;
    $('.close').focus({ preventScroll: true });
  }
  $('.close').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', (e) => {
    const { left, right } = sheet.getBoundingClientRect();
    if (e.target === sheet && (e.clientX < left || e.clientX > right)) sheet.close();
  });
  // There is only one copy of the artwork and each working example. Reparent
  // them on rotation too, so an unfinished experiment keeps its state.
  function arrangeReader() {
    if (!sheet.open || sheet.dataset.mode !== 'story') return;
    const example = sheet.querySelector('.experiment');
    const illustration = sheet.querySelector('.archive');
    const stageItem = stops.get(index);
    if (example) {
      const standalone = events[index].id !== 'mcculloch-pitts';
      (split.matches && standalone ? companion : $('.inline-example')).append(example);
      if (standalone) return;
    }
    if (illustration) {
      (split.matches ? companion : $('.inline-figure')).append(illustration);
    } else if (split.matches && stageItem.querySelector('figure')) {
      companion.append(stageItem.querySelector('figure'));
    } else if (!split.matches && companion.querySelector('figure')) {
      stageItem.append(companion.querySelector('figure'));
    }
  }
  split.addEventListener('change', arrangeReader);
  function returnFigure() {
    const figure = companion.querySelector('figure:not(.archive)');
    if (figure) stops.get(Number(figure.dataset.story)).append(figure);
    companion.replaceChildren();
  }
  sheet.addEventListener('close', () => {
    returnFigure();
    if (sheet.dataset.mode === 'story') {
      stops.get(index)?.querySelector('.read').focus({ preventScroll: true });
    }
  });
  const prevStory = $('.story-prev'),
    nextStory = $('.story-next');
  prevStory.addEventListener('click', () => showStory(index - 1));
  nextStory.addEventListener('click', () => showStory(index + 1));
  function showStory(i) {
    if (i < 0 || i > last) return;
    const trigger = document.activeElement;
    returnFigure();
    go(i, true);
    const e = events[i],
      image = e.photo;
    stops.get(i).querySelector('figure').dataset.story = i;
    const example = experiments[e.id];
    const archive =
      image && !example
        ? `<figure class="archive">
      <img src="${image.file}" alt="${image.alt || image.title}">
      <figcaption>${image.title}</figcaption>
    </figure>`
        : '';
    const credit = image
      ? `<div class="credit">
      <h3>Image credit</h3>
      ${archive ? '' : '<p>' + image.title + '</p>'}
      <p><a href="${image.url}" target="_blank" rel="noopener">${image.author}</a> · <a href="${image.rights}" target="_blank" rel="noopener">${image.licence}</a></p>
      ${image.note ? '<p>' + image.note + '</p>' : ''}
    </div>`
      : '';
    const links = e.sources
      .map(
        (s) => `
      <li><a href="${s.url}" target="_blank" rel="noopener">${s.label}${icon('arrow')}</a></li>
    `
      )
      .join('');
    openPanel(
      'story',
      'Story ' + two(i + 1) + ' / ' + two(events.length),
      `
      <time datetime="${e.date}">${fullDate(e.date)}</time>
      <h2 id="panel-title">${e.title}</h2>
      <div class="prose"><p>${e.line}</p>${e.story
        .split('\n')
        .map((p) => '<p>' + p + '</p>')
        .join('')}</div>
      ${example ? '<div class="inline-example"><section class="experiment"></section></div>' : ''}
      ${archive ? '<div class="inline-figure">' + archive + '</div>' : ''}
      <button id="copy-url">${icon('copy')}<span>Copy link to this event</span></button>
      <div class="sources"><h3>Sources</h3><ol>${links}</ol></div>
      ${credit}
      <button id="next-story">${i === last ? 'Back to 1943' : 'Next · ' + events[i + 1].title}${icon('arrow')}</button>
    `
    );
    if (example) example($('.experiment'));
    arrangeReader();
    prevStory.disabled = i === 0;
    nextStory.disabled = i === last;
    prevStory.title = i > 0 ? nameOf(i - 1) : '';
    nextStory.title = i < last ? nameOf(i + 1) : '';
    if (trigger === prevStory || trigger === nextStory) {
      (trigger.disabled ? (i === last ? prevStory : nextStory) : trigger).focus({ preventScroll: true });
    }
    const copyButton = $('#copy-url');
    if (!canLink || !['https:', 'http:', 'file:'].includes(location.protocol)) copyButton.remove();
    else if (location.protocol === 'file:')
      copyButton.querySelector('span').textContent = 'Copy local event link';
    copyButton.addEventListener('click', async () => {
      const url = location.href.split('#')[0] + '#' + e.id;
      const output = $('#copy-url span');
      try {
        await navigator.clipboard.writeText(url);
        output.textContent = 'Link copied';
      } catch {
        const fallback = document.createElement('input');
        fallback.setAttribute('aria-label', 'Event link');
        fallback.readOnly = true;
        fallback.value = url;
        output.closest('button').replaceWith(fallback);
        fallback.select();
      }
    });
    $('#next-story').addEventListener('click', () => {
      if (i < last) showStory(i + 1);
      else {
        sheet.close();
        go(0, true);
      }
    });
  }
  function showIndex() {
    openPanel(
      'index',
      timelineTitle,
      `
      <h2 id="panel-title">Index</h2>
      <label class="find">${icon('search')}<input id="search-events" type="search" placeholder="Find a year, name or idea" aria-label="Search events" autocomplete="off"></label>
      <p id="results" class="sr-only" role="status"></p>
      <ol class="entries"></ol>
      <div id="empty" hidden><p>No matching events.</p><button>Clear search</button></div>
    `
    );
    const list = $('.entries'),
      query = $('#search-events');
    for (const [i, e] of events.entries()) {
      const item = document.createElement('li');
      const sharedYear = events.some((other) => other !== e && year(other) === year(e));
      const month =
        sharedYear && e.date.length > 4
          ? new Date(e.date).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) + ' '
          : '';
      item.innerHTML = `<button${i === index ? ' aria-current="step"' : ''}>
        <time datetime="${e.date}">${month}${year(e)}</time><span>${e.title}</span>${icon('arrow')}</button>`;
      item.firstElementChild.addEventListener('click', () => {
        sheet.close();
        go(i);
      });
      list.append(item);
    }
    function filter() {
      let count = 0;
      Array.from(list.children).forEach((item, i) => {
        item.hidden = !matches(query.value, i);
        if (!item.hidden) count++;
      });
      $('#empty').hidden = count > 0;
      $('#results').textContent = count + (count === 1 ? ' matching event' : ' matching events');
    }
    $('#empty button').addEventListener('click', () => {
      query.value = '';
      filter();
      query.focus();
    });
    query.addEventListener('input', filter);
    query.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat && query.value.trim()) list.querySelector('li:not([hidden]) button')?.click();
      }
    });
    if (matchMedia('(pointer:fine)').matches) query.focus({ preventScroll: true });
  }
  $('#open-index').addEventListener('click', showIndex);
  $('#open-about').addEventListener('click', () => {
    openPanel(
      'about',
      timelineTitle,
      `
      <time datetime="2026-12">December 2026</time>
      <h2 id="panel-title">About the timeline</h2>
      <div class="prose">
        <p>In 1943, two researchers drew a nerve cell as a switch. By 2026, a mathematician was working with a language model on a question about primes that had been open for 167 years.</p>
        <p>There are ${events.length} stories here. Each comes with sources. In three of them you can try the idea yourself. Flip a switch in 1943, place a point in 1967 or replay Lee Sedol’s second game against AlphaGo in 2016.</p>
      </div>
      <h3>Exploring the timeline</h3>
      <dl class="keys">
        <div><dt>Go forward</dt><dd>Drag left or scroll down</dd></div>
        <div><dt>Go back</dt><dd>Drag right or scroll up</dd></div>
        <div><dt>One event at a time</dt><dd>← &nbsp; →</dd></div>
        <div><dt>First or last event</dt><dd>Home &nbsp; End</dd></div>
        <div><dt>Jump to a year</dt><dd>Click or drag the ruler</dd></div>
        <div><dt>Close a panel</dt><dd>Esc</dd></div>
      </dl>
      <p class="byline">A project by <a href="https://www.petershamoun.com/" target="_blank" rel="noopener">Peter Shamoun</a></p>
    `
    );
  });

  function hashIndex() {
    const alias = {
      now: 'crypto-weakness',
      cryptography: 'crypto-weakness',
      'navier-stokes': 'ns-forced-blowup',
      riemann: 'riemann-alpoge',
      deepseek: 'deepseek-r1',
      llama: 'deepseek-r1',
      weathernext: 'ns-forced-blowup',
      neocognitron: 'lenet',
      'attention-bahdanau': 'transformer',
      instructgpt: 'chatgpt',
    };
    const id = location.hash.slice(1);
    const key = alias[id] || id;
    return Math.max(
      0,
      events.findIndex((e) => e.id === key)
    );
  }
  $('.brand').addEventListener('click', (e) => {
    e.preventDefault();
    go(0);
  });
  $('#prev').addEventListener('click', () => go(index - 1));
  $('#next').addEventListener('click', () => go(index === last ? 0 : index + 1));
  window.addEventListener('hashchange', () => {
    sheet.close();
    go(hashIndex());
  });
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || scrubbing || drag) return;
    if (sheet.open) {
      if (
        sheet.dataset.mode === 'story' &&
        !e.target.closest('input,.experiment') &&
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      ) {
        e.preventDefault();
        showStory(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
      return;
    }
    if (e.key === ' ' && e.target.closest('button,a,input')) return;
    if (e.target === rail && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      go(index + (e.key === 'ArrowUp' ? 1 : -1));
      return;
    }
    switch (e.key) {
      case 'Home':
        go(0);
        break;
      case 'End':
        go(last);
        break;
      case ' ':
        go(index + (e.shiftKey ? -1 : 1));
        break;
      case 'ArrowDown':
      case 'ArrowRight':
      case 'PageDown':
        go(index + 1);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
      case 'PageUp':
        go(index - 1);
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  const wheelStep = laneNavigation.wheelSteps();
  window.addEventListener(
    'wheel',
    (e) => {
      if (sheet.open || e.ctrlKey || e.metaKey || drag || scrubbing) return;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const delta =
        (horizontal ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? innerHeight : 1);
      if (!delta) return;
      // At high browser zoom allow the reader to scroll to the end of a long
      // entry, retaining keyboard, horizontal wheel and on-screen navigation.
      if (
        !horizontal &&
        !stride &&
        document.body.scrollHeight > innerHeight + 1 &&
        (delta < 0 ? scrollY > 0 : scrollY + innerHeight < document.body.scrollHeight - 1)
      )
        return;
      e.preventDefault();
      const step = wheelStep(delta, performance.now());
      if (step) go(index + step);
    },
    { passive: false }
  );

  // Take over the strip only once the pointer moves. A tap keeps the current
  // transition going, and a new pull can catch a slide in mid-flight.
  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button || scrubbing || drag || e.target.closest('button,a')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, samples: [] };
    stage.setPointerCapture(e.pointerId);
  });

  function pull(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY;
    if (!drag.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      drag.from = position;
      const extent = drag.axis === 'x' ? stage.clientWidth : stage.clientHeight;
      drag.step = laneNavigation.dragStep(extent, e.pointerType === 'touch');
      drag.samples.push([e.timeStamp - 16, position]);
      cancelAnimationFrame(animation);
      clearTimeout(scrollEnd);
      scrollEnd = 0;
      stage.classList.add('dragging');
    }
    const delta = drag.axis === 'x' ? dx : dy;
    const pos = between(drag.from + delta / drag.step);
    const samples = drag.samples;
    while (samples.length && samples[0][0] < e.timeStamp - 100) samples.shift();
    samples.push([e.timeStamp, pos]);
    paint(reduced.matches ? Math.round(pos) : pos);
  }
  stage.addEventListener('pointermove', pull);
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'pointerup' && drag.axis) pull(e);
    const d = drag;
    drag = null;
    stage.classList.remove('dragging');
    if (!d.axis) return;
    if (e.type !== 'pointerup') {
      go(index, true);
      return;
    }
    const [start, first] = d.samples[0],
      [end, pos] = d.samples.at(-1);
    const velocity = (pos - first) / Math.max(end - start, 16);
    go(laneNavigation.landing(d.from, pos, velocity));
  }
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'])
    stage.addEventListener(type, release);

  function scrub(e) {
    if (drag || !e.isPrimary || (scrubbing && scrubbing.id !== e.pointerId)) return;
    const bounds = scale.getBoundingClientRect();
    const at = between((e.clientX - bounds.left) / bounds.width, 0, 1);
    const i = laneNavigation.nearestMark(positions, at);
    if (scrubbing) {
      scrubbing.target = i;
      paint(i, at);
    }
    // A finger already has the whole spread as a preview. Keep it clear.
    if (bounds.width < 650 || e.pointerType === 'touch') return;
    if (preview.hidden || preview.dataset.index !== String(i)) {
      preview.dataset.index = i;
      preview.textContent = datedName(i);
      preview.hidden = false;
      const x = positions[i] * bounds.width + scale.offsetLeft - preview.offsetWidth / 2;
      preview.style.left = between(x, 0, rail.clientWidth - preview.offsetWidth) + 'px';
    }
  }
  rail.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button || drag || scrubbing) return;
    cancelAnimationFrame(animation);
    clearTimeout(scrollEnd);
    scrollEnd = 0;
    scrubbing = { id: e.pointerId, target: index };
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('scrubbing');
    scrub(e);
  });
  function endScrub(e) {
    if (!scrubbing || e.pointerId !== scrubbing.id) return;
    if (e.type === 'pointerup') scrub(e);
    const target = e.type === 'pointerup' ? scrubbing.target : index;
    scrubbing = null;
    preview.hidden = true;
    rail.classList.remove('scrubbing');
    go(target, true);
    updateURL();
  }
  rail.addEventListener('pointermove', scrub);
  rail.addEventListener('pointerleave', () => {
    preview.hidden = true;
  });
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'])
    rail.addEventListener(type, endScrub);
  rail.setAttribute('aria-valuemax', events.length);
  $('.counter span:last-child').textContent = two(events.length);
  go(hashIndex(), true);
  makeScale();
  new ResizeObserver(makeScale).observe(scale);
  setScrollRange();
  new ResizeObserver(setScrollRange).observe(exhibition);
  window.addEventListener('resize', setScrollRange);
})();
