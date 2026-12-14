// RackWatch dashboard. Talks to the API when there is one; on GitHub Pages it
// runs in demo mode and simulates the sensors in the browser, using the same
// compiled alarm rules as the server (lib/alarms.js).
import { evaluate, worst } from './lib/alarms.js';

const $ = (id) => document.getElementById(id);
const RACKS = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'B01', 'B02', 'B03', 'B04', 'B05', 'B06'];
const params = new URLSearchParams(location.search);

async function api(path) {
  const res = await fetch(path, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

/** Demo mode: a small sensor simulation with one rack drifting hot. */
function demoSource() {
  let tick = 0;
  const base = Object.fromEntries(RACKS.map((id, i) => [id, 21 + (i % 4) * 0.8]));
  return async () => {
    tick++;
    const at = new Date().toISOString();
    return RACKS.map((rackId, i) => {
      const drift = rackId === 'B04' ? Math.min(12, tick * 0.6) : 0;
      const wobble = Math.sin((tick + i) / 3) * 0.6;
      const reading = {
        rackId,
        tempC: Math.round((base[rackId] + drift + wobble) * 10) / 10,
        humidity: rackId === 'A05' ? 63 : 42 + (i % 3) * 4,
        at,
      };
      const alarms = evaluate(reading);
      return { rackId, latest: reading, alarms, severity: worst(alarms) };
    });
  };
}

function render(racks) {
  const count = (s) => racks.filter((r) => r.severity === s).length;
  $('sRacks').textContent = racks.length;
  $('sOk').textContent = count('ok');
  $('sWarn').textContent = count('warning');
  $('sCrit').textContent = count('critical');

  $('hall').replaceChildren(
    ...racks.map((r) => {
      const el = document.createElement('div');
      el.className = `rack ${r.severity}`;
      el.setAttribute('role', 'listitem');
      el.dataset.rack = r.rackId;
      el.innerHTML = `<div class="id"></div><div class="temp"></div><div class="rh"></div>`;
      el.querySelector('.id').textContent = r.rackId;
      el.querySelector('.temp').textContent = `${r.latest.tempC.toFixed(1)} °C`;
      el.querySelector('.rh').textContent = `${r.latest.humidity} % RH`;
      el.title = r.alarms.map((a) => a.message).join('\n') || 'Healthy';
      return el;
    }),
  );

  const alarms = racks.flatMap((r) => r.alarms);
  const order = { critical: 0, warning: 1 };
  alarms.sort((a, b) => order[a.severity] - order[b.severity] || a.rackId.localeCompare(b.rackId));
  const body = $('alarms');
  if (!alarms.length) {
    body.innerHTML = '<tr><td colspan="4" class="muted">No alarms</td></tr>';
    return;
  }
  body.replaceChildren(
    ...alarms.map((a) => {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td></td><td></td><td></td><td></td>';
      const [rack, sev, msg, time] = tr.children;
      rack.textContent = a.rackId;
      sev.textContent = a.severity;
      sev.className = `sev ${a.severity}`;
      msg.textContent = a.message;
      time.textContent = new Date(a.at).toLocaleTimeString();
      return tr;
    }),
  );
}

async function start() {
  let source;
  try {
    if (params.has('demo')) throw new Error('demo requested');
    const health = await api('healthz');
    $('mode').textContent = 'live API';
    $('version').textContent = health.version;
    source = () => api('api/racks');
  } catch {
    $('mode').textContent = 'demo mode';
    $('version').textContent = 'simulated sensors';
    source = demoSource();
  }
  const refresh = async () => {
    try {
      render(await source());
    } catch (err) {
      $('mode').textContent = 'offline';
      console.warn(err);
    }
  };
  await refresh();
  setInterval(refresh, Number(params.get('every') ?? 3000));
}

start();
