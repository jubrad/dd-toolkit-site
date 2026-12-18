const $ = selector => document.querySelector(selector);
const initial = [12, 9, 15];
const controls = initial.map((_, i) => {
  const row = $('#seller').content.cloneNode(true);
  const name = 'Seller ' + 'ABC'[i];
  const [active, slider] = row.querySelectorAll('input');
  const label = row.querySelector('output');
  row.querySelector('span').textContent = name;
  slider.setAttribute('aria-label', name + ' price');
  $('#quotes').append(row);
  return {active, slider, label};
});

let worker, timer, best;
const history = [];
function submit() {
  const prices = controls.map(({active, slider, label}) => {
    slider.disabled = !active.checked;
    const price = active.checked ? slider.valueAsNumber : 0;
    label.textContent = price ? '$' + price : '—';
    return price;
  });
  worker.postMessage(prices);
}

function draw() {
  history.push(best);
  if (history.length > 32) history.shift();
  let path = '';
  let previous = 0;
  history.forEach((price, index) => {
    const x = 474 - (history.length - 1 - index) * 15;
    const y = 106 - price * 5;
    if (previous) path += 'H' + x;
    if (price) path += previous ? 'V' + y : 'M' + (x - 14) + ' ' + y + 'H' + x;
    previous = price;
  });
  $('#line').setAttribute('d', path);
  $('#last').setAttribute('cy', 106 - best * 5);
  $('#last').setAttribute('visibility', best ? 'visible' : 'hidden');
}

function render({data}) {
  if (data.error) return fail(data.error);
  const {epoch, offers, changes} = data;
  const body = $('tbody');
  const row = body.insertRow(0);
  row.insertCell().textContent = epoch;
  row.insertCell().textContent = offers.map(n => n ? '$' + n : '—').join(' · ');
  const cell = row.insertCell();
  for (const change of changes) {
    const tag = document.createElement('span');
    tag.className = change < 0 ? 'remove' : 'add';
    tag.textContent = (change < 0 ? '−1' : '+1') + ' × $' + Math.abs(change);
    cell.append(tag);
    best = change < 0 ? 0 : change;
  }
  if (!changes.length) {
    cell.className = 'same';
    cell.textContent = 'No change';
  }
  if (body.rows.length > 6) body.deleteRow(-1);
  $('#epoch').textContent = 'Epoch ' + epoch;
  $('#best').textContent = best ? '$' + best : '—';
  draw();
  if (epoch === 0) {
    $('#status').textContent = 'Running in your browser';
    $('#status').className = 'ready';
    $('#quotes').disabled = $('#play').disabled = false;
  }
}

function pause() {
  clearInterval(timer);
  timer = null;
  $('#play').textContent = 'Auto-play';
}

function fail(message) {
  pause();
  worker.terminate();
  $('#status').className = '';
  $('#status').textContent = message + ' Try Reset.';
  $('#quotes').disabled = $('#play').disabled = true;
}

function reset() {
  pause();
  worker?.terminate();
  best = 0;
  history.length = 0;
  $('tbody').replaceChildren();
  $('#best').textContent = '—';
  $('#epoch').textContent = '';
  $('#line').setAttribute('d', '');
  $('#last').setAttribute('visibility','hidden');
  $('#status').className = '';
  $('#status').textContent = 'Starting WebAssembly…';
  $('#quotes').disabled = $('#play').disabled = true;
  controls.forEach(({active,slider},i) => {
    active.checked = true;
    slider.value = initial[i];
  });
  worker = new Worker('./worker.js?v=5336cc156f6058c3');
  worker.onmessage = render;
  worker.onerror = () => fail('The dataflow stopped.');
  submit();
}

$('#play').onclick = () => {
  if (timer) return pause();
  $('#play').textContent = 'Pause';
  let index = 0;
  function tick() {
    const {slider,active} = controls[index++ % controls.length];
    active.checked = true;
    slider.value = (slider.valueAsNumber + 3 + Math.floor(Math.random() * 12)) % 20 + 1;
    submit();
  }
  tick();
  timer = setInterval(tick, 1100);
};
$('#quotes').oninput = () => { pause(); submit(); };
$('#reset').onclick = reset;
reset();
