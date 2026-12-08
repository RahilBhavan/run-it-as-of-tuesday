const get = id => document.getElementById(id);
const fixtureInput = get('fixture');
const orderInput = get('order');
const rowFilter = get('row-filter');
const stages = get('stage-list');
const records = get('records');
const reports = await load();
let active;
let step;
let recordId;
let stageButtons = [];

function text(target, value) {
  get(target).textContent = value;
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

async function load() {
  try {
    const response = await fetch('./report.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data) || !data.length) throw new Error('Empty report');
    return data;
  } catch {
    text('message', 'Could not load the replay. Serve the site directory over HTTP and reload.');
    return [];
  }
}

const display = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const value = fraction => (fraction.n / fraction.d) * 100;
const percent = fraction => display.format(value(fraction)) + '%';
const delta = fraction => (fraction.n > 0 ? '+' : '') + display.format(value(fraction)) + ' pp';
const ruleName = rule => rule === 'accuracy/v1' ? 'Accuracy' : 'Balanced accuracy';
const labelName = positive => positive ? 'Intervene' : 'Continue';
const bucketName = { tp: 'Correct intervention', tn: 'Correct continue', fp: 'False intervention', fn: 'Missed intervention' };

function endpointMeta(state, time) {
  return ruleName(state.rule) + ' · ' + state.details.length + ' clips · ' + day.format(new Date(time));
}

function chooseRun() {
  const entry = reports.find(item => item.id === fixtureInput.value);
  active = entry.comparisons[orderInput.value];
  const final = active.states.at(-1);
  const first = active.states[0];
  text('scenario-description', entry.description);
  text('original-score', percent(first.score));
  text('latest-score', percent(final.score));
  text('original-meta', endpointMeta(first, active.originalTime));
  text('latest-meta', endpointMeta(final, active.latestTime));
  text('net-change', delta(active.net));
  stageButtons = active.states.map(renderStage);
  stages.replaceChildren(...stageButtons);
  chooseStep(active.states.length - 1);
}

function renderStage(state, index) {
  const button = element('button', undefined, 'stage');
  button.type = 'button';
  const label = element('span', undefined, 'stage-label');
  const ordinal = element('span', String(index + 1).padStart(2, '0'), 'stage-index');
  ordinal.setAttribute('aria-hidden', 'true');
  label.append(ordinal, state.label);
  const track = element('span', undefined, 'track');
  track.setAttribute('aria-hidden', 'true');
  const fill = element('span', undefined, 'track-fill');
  fill.style.width = value(state.score) + '%';
  track.append(fill);
  const stepDelta = index === 0 ? '—' : delta(state.delta);
  const score = element('span', percent(state.score), 'stage-score');
  const change = element('span', stepDelta, 'stage-delta');
  change.setAttribute('aria-hidden', 'true');
  button.setAttribute('aria-label', state.label + ', ' + percent(state.score) +
    (index === 0 ? '' : ', change ' + delta(state.delta).replace(' pp', ' percentage points')));
  button.append(label, track, score, change);
  button.addEventListener('click', () => chooseStep(index));
  return button;
}

function chooseStep(index) {
  step = index;
  const state = active.states[index];
  const { tp, tn, fp, fn } = state.counts;
  text('evidence-summary', state.label + ' · ' + ruleName(state.rule) +
    ' at a ' + state.threshold + '% threshold · ' + (tp + tn) + ' correct, ' + (fp + fn) + ' incorrect');
  for (let i = 0; i < stageButtons.length; i++) {
    stageButtons[i].setAttribute('aria-pressed', i === index);
  }
  const lines = get('fingerprints');
  lines.replaceChildren(
    ...version('Published run', active.original), ...version('Revised run', active.latest),
    ...version('This step’s metric', state.metricRef), ...version('Replay bridge v1', active.bridgeRef),
    ...active.bridge.historicalPredictions.flatMap(({ id, ref }) =>
      version('Historical-model prediction · ' + id, ref)),
  );
  updateRows();
}

function changed(row, before, state) {
  // New members, label/prediction objects and threshold-driven classification changes.
  return step > 0 && (state.touched.includes(row.id) ||
    (before && row.predicted !== before.predicted));
}

function updateRows() {
  const state = active.states[step];
  const previous = active.states[step - 1];
  const priorById = new Map(previous?.details.map(row => [row.id, row]) ?? []);
  const visible = state.details.filter(row =>
    rowFilter.value === 'all' ||
    (rowFilter.value === 'incorrect' && !row.correct) ||
    (rowFilter.value === 'changed' && changed(row, priorById.get(row.id), state)),
  );
  recordId = visible.some(row => row.id === recordId) ? recordId : visible[0]?.id;
  records.replaceChildren();
  for (const row of visible) {
    const tr = element('tr');
    const scenario = element('th');
    scenario.scope = 'row';
    const button = element('button');
    button.type = 'button';
    button.dataset.record = row.id;
    button.append(element('span', row.id, 'record-id'), row.title);
    button.addEventListener('click', () => {
      recordId = row.id;
      updateInspector(row, priorById.get(row.id));
    });
    scenario.append(button);
    tr.append(scenario, element('td', labelName(row.actual)), element('td', labelName(row.predicted)),
      element('td', row.correct ? 'Correct' : 'Error', 'result-cell'));
    records.append(tr);
  }
  if (!visible.length) {
    const cell = element('td', 'No records match this filter at this step.');
    cell.colSpan = 4;
    const row = element('tr');
    row.append(cell);
    records.append(row);
  }
  updateInspector(visible.find(row => row.id === recordId), priorById.get(recordId));
}

function version(title, ref) {
  const definition = element('dd');
  definition.append(element('code', ref));
  return [element('dt', title), definition];
}

function updateInspector(row, before) {
  for (const button of records.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.record === recordId);
  }
  const refs = get('record-versions');
  refs.replaceChildren();
  if (!row) {
    text('record-title', 'No matching record');
    text('record-outcome', 'Choose another filter or replay step.');
    return;
  }
  text('record-title', row.id + ' · ' + row.title);
  const details = bucketName[row.bucket] + ' · Model score ' + row.confidence + '%.';
  const comparison = before ? ' Previous step: ' + bucketName[before.bucket].toLowerCase() + ' at ' +
    before.confidence + '%.' : step === 0 ? '' : ' This clip entered at this step.';
  text('record-outcome', details + comparison);
  refs.append(...version('Label object', row.label), ...version('Prediction object', row.prediction));
}

if (reports.length) {
  fixtureInput.replaceChildren(...reports.map(({ id, name }) => new Option(name, id)));
  fixtureInput.addEventListener('change', () => {
    recordId = undefined;
    chooseRun();
  });
  orderInput.addEventListener('change', chooseRun);
  rowFilter.addEventListener('change', updateRows);
  chooseRun();
  get('message').hidden = true;
  get('investigate').hidden = false;
  get('evidence').hidden = false;
}
