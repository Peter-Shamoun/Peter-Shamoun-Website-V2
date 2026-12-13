// Optional, local examples in the reader. The board and the spatial classifier
// use the same coordinates and records as their full-size illustrations.
const experiments = (() => {
  function neuron(section) {
    section.innerHTML = `
      <div class="experiment-title">
        <h3>Try the neuron</h3>
        <div class="modes" role="group" aria-label="Firing rule">
          <button aria-pressed="true">AND</button>
          <button aria-pressed="false">OR</button>
        </div>
      </div>
      <p class="instructions">Switch the inputs on and off.</p>
      <div class="circuit">
        <div class="inputs">
          <button aria-pressed="true">A <span>1</span></button>
          <button aria-pressed="false">B <span>0</span></button>
        </div>
        <svg aria-hidden="true" viewBox="0 0 200 100" preserveAspectRatio="none">
          <path d="M0 25H42L94 50M0 75H42L94 50H200" fill="none" stroke="currentColor" stroke-width="1.5"/>
        </svg>
        <span class="threshold" aria-hidden="true">≥ 2</span>
        <output aria-live="polite"></output>
      </div>`;
    const modes = section.querySelectorAll('.modes button');
    const inputs = section.querySelectorAll('.inputs button');
    const output = section.querySelector('output');
    function refresh() {
      const threshold = modes[0].ariaPressed === 'true' ? 2 : 1;
      for (const button of inputs) button.setAttribute('aria-label', 'Input ' + button.textContent);
      const sum = Array.from(inputs).filter((b) => b.ariaPressed === 'true').length;
      section.querySelector('.threshold').textContent = '≥ ' + threshold;
      const fires = sum >= threshold;
      output.textContent = fires ? '1 · Fires' : '0 · Quiet';
      output.classList.toggle('firing', fires);
      section.querySelector('.instructions').textContent =
        threshold === 2 ? 'Turn on both inputs to fire.' : 'Either input can fire the neuron.';
    }
    for (const button of modes)
      button.onclick = () => {
        for (const mode of modes) mode.ariaPressed = String(button === mode);
        refresh();
      };
    for (const button of inputs)
      button.onclick = () => {
        const on = button.ariaPressed !== 'true';
        button.ariaPressed = String(on);
        button.querySelector('span').textContent = Number(on);
        refresh();
      };
    refresh();
  }

  function neighbour(section) {
    section.innerHTML = `
      <h3>Place a new point</h3>
      <p class="instructions">Tap the plot or move the point with the arrow keys.</p>
      <button class="plot" aria-label="Place a point. Use arrow keys to move."></button>
      <output aria-live="polite"></output>`;
    const plot = section.querySelector('.plot');
    const svg = document.querySelector('[data-event="nearest-neighbour"] .plate svg').cloneNode(true);
    svg.setAttribute('viewBox', '60 43 674 500');
    svg.querySelector('defs').remove();
    svg.querySelector('.callout').remove();
    for (const cell of svg.querySelectorAll('polygon')) cell.setAttribute('fill', 'none');
    plot.append(svg);
    let x = 417,
      y = 305;
    const cells = svg.querySelectorAll('polygon');
    const distance = svg.querySelector('.distance');
    const point = svg.querySelector('.query');
    function move(a, b) {
      x = Math.min(703, Math.max(91, a));
      y = Math.min(512, Math.max(74, b));
      const match = figures.nearest(x, y);
      svg.querySelector('.match')?.classList.remove('match');
      cells[match.index].classList.add('match');
      distance.setAttribute('d', `M${x} ${y}L${match.point}`);
      point.setAttribute('transform', `translate(${x} ${y})`);
      section.querySelector('output').textContent = 'Closest match · ' + match.label;
    }
    function locate(e) {
      const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      move(local.x, local.y);
    }
    plot.onpointerdown = (e) => {
      if (!e.isPrimary || e.button) return;
      plot.setPointerCapture(e.pointerId);
      locate(e);
    };
    plot.onpointermove = (e) => {
      if (plot.hasPointerCapture(e.pointerId)) locate(e);
    };
    plot.onkeydown = (e) => {
      const offset = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[
        e.key
      ];
      if (offset) {
        e.preventDefault();
        move(x + offset[0], y + offset[1]);
      }
    };
    plot.onclick = (e) => {
      if (!e.detail) move(x > 400 ? 248 : 552, 293);
    };
    move(x, y);
  }

  function match(section) {
    section.innerHTML = `
      <h3>Game two · The first 37 moves</h3>
      <p class="instructions">AlphaGo played black. The red ring marks the latest move.</p>
      <svg class="board" viewBox="-26 -26 484 484" role="img" aria-label="Game two board"></svg>
      <div class="move-control">
        <button class="round earlier" aria-label="Previous move"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
        <input type="range" min="0" max="37" step="1" value="37" aria-label="Game two move">
        <button class="round later" aria-label="Next move"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
      </div>
      <output aria-live="polite"></output>`;
    const slider = section.querySelector('input'),
      board = section.querySelector('.board');
    const earlier = section.querySelector('.earlier'),
      later = section.querySelector('.later');
    function display() {
      const n = slider.valueAsNumber;
      board.innerHTML = figures.goBoard(n);
      const text = n ? 'Move ' + n + ' · ' + figures.moveName(n) : figures.moveName(0);
      board.setAttribute('aria-label', text);
      slider.setAttribute('aria-valuetext', text);
      section.querySelector('output').textContent = text;
      earlier.disabled = n === 0;
      later.disabled = n === 37;
    }
    earlier.onclick = () => {
      slider.stepDown();
      display();
    };
    later.onclick = () => {
      slider.stepUp();
      display();
    };
    slider.oninput = display;
    display();
  }
  return { 'mcculloch-pitts': neuron, 'nearest-neighbour': neighbour, alphago: match };
})();
