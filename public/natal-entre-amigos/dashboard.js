/* global Promise, Uint8Array, DataView */
'use strict';
const HEAD_URL = '/natal-entre-amigos/cabecalho.webp';
let PARTICIPANTS = [];
let ALIASES = {};

let TEAM_NAMES = [];
let TEAM_META = {};
let displayTeams = [];
const teamLabel = (key) => 'Equipe ' + (TEAM_META[key]?.name || key);
let csvRows = [];
let activeView = 'geral';
let reportDate = '—';
const year = new URLSearchParams(location.search).get('ano');
const api = '/api/v1/natal-entre-amigos/' + encodeURIComponent(year || '');
let personalOverrides = Object.create(null);

const canvas = document.getElementById('art');
const c = canvas.getContext('2d');
const headerImg = new Image();
headerImg.onload = () => render();
headerImg.src = HEAD_URL;
const byCode = Object.create(null);
PARTICIPANTS.forEach((p, i) => {
  p.order = i;
  byCode[p.code] = p;
});
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
let aliasKeys = Object.create(null);
const formatNum = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const formatBRL = (n) =>
  Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
function getStats() {
  const people = Object.create(null);
  for (const p of PARTICIPANTS) people[p.code] = { ...p, tickets: 0, orders: 0, revenue: 0 };
  const teams = Object.create(null);
  for (const t of TEAM_NAMES)
    teams[t] = { name: t, tickets: 0, orders: 0, revenue: 0, active: 0, people: [], members: 0 };
  const unknown = Object.create(null);
  let tickets = 0,
    orders = 0,
    revenue = 0,
    assigned = 0;
  for (const row of csvRows) {
    tickets += row.tickets;
    orders += row.orders;
    revenue += row.revenue;
    const key = norm(row.name);
    const code = Object.hasOwn(personalOverrides, key) ? personalOverrides[key] : aliasKeys[key];
    if (code && people[code]) {
      people[code].tickets += row.tickets;
      people[code].orders += row.orders;
      people[code].revenue += row.revenue;
      assigned += row.tickets;
    } else {
      if (!unknown[key]) unknown[key] = { name: row.name, tickets: 0, orders: 0, revenue: 0, records: 0, key };
      unknown[key].tickets += row.tickets;
      unknown[key].orders += row.orders;
      unknown[key].revenue += row.revenue;
      unknown[key].records++;
    }
  }
  for (const p of Object.values(people)) {
    const t = teams[p.team];
    t.tickets += p.tickets;
    t.orders += p.orders;
    t.revenue += p.revenue;
    t.members++;
    t.people.push(p);
    if (p.tickets > 0) t.active++;
  }
  const sortPeople = (a, b) => b.tickets - a.tickets || a.order - b.order;
  const sortedPeople = Object.values(people).sort(sortPeople);
  const sortedTeams = Object.values(teams).sort(
    (a, b) => b.tickets - a.tickets || TEAM_NAMES.indexOf(a.name) - TEAM_NAMES.indexOf(b.name),
  );
  sortedTeams.forEach((t) => t.people.sort(sortPeople));
  const pending = Object.values(unknown).sort((a, b) => b.tickets - a.tickets || a.name.localeCompare(b.name));
  return {
    tickets,
    orders,
    revenue,
    assigned,
    unassigned: tickets - assigned,
    participants: PARTICIPANTS.length,
    teams,
    sortedTeams,
    people: sortedPeople,
    pending,
    pendingActive: pending.filter((p) => p.tickets > 0).length,
  };
}
const rgb = {
  navy: '#06172d',
  white: '#f5faff',
  gold: '#ffca62',
  silver: '#a8e7ff',
  cyan: '#31d9ff',
  green: '#54efb6',
  muted: '#afc7da',
  dark: '#071a32',
};
function rect(x, y, w, h, r, fill, stroke, glow = 0) {
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (glow) {
    c.shadowColor = stroke || fill;
    c.shadowBlur = glow;
    c.shadowOffsetY = 0;
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.shadowBlur = 0;
  if (stroke) {
    c.lineWidth = 2.5;
    c.strokeStyle = stroke;
    c.stroke();
  }
  c.restore();
}
function gradient(x, y, w, h, top, bottom) {
  let g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
}
function text(str, x, y, size = 26, weight = 700, color = rgb.white, align = 'left', maxWidth) {
  c.save();
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.font = `${weight} ${size}px Arial, sans-serif`;
  c.fillStyle = color;
  if (maxWidth) c.fillText(String(str), x, y, maxWidth);
  else c.fillText(String(str), x, y);
  c.restore();
}
function line(x1, y1, x2, y2, color, width = 3) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function glowBackground() {
  c.fillStyle = gradient(0, 0, 1080, 1920, '#0a3155', '#041428');
  c.fillRect(0, 0, 1080, 1920);
  let g = c.createRadialGradient(540, 700, 20, 540, 700, 800);
  g.addColorStop(0, 'rgba(15,88,125,.22)');
  g.addColorStop(1, 'rgba(10,10,35,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 1080, 1920);
}
function mainCard(x, y, w, h, label, val, extra, accent) {
  rect(x, y, w, h, 31, gradient(x, y, w, h, '#0c304e', '#061a32'), accent, 14);
  text(label.toUpperCase(), x + w / 2, y + 43, 27, 800, rgb.white, 'center');
  text(val, x + w / 2, y + 128, val.length > 10 ? 56 : 76, 900, rgb.gold, 'center', w - 36);
  text(extra, x + w / 2, y + h - 22, 22, 500, rgb.muted, 'center', w - 38);
}
function miniCard(x, y, w, h, label, val, sub) {
  rect(x, y, w, h, 23, gradient(x, y, w, h, '#0a3454', '#091d39'), '#2aa4d4', 5);
  text(label.toUpperCase(), x + w / 2, y + 36, 19, 750, rgb.white, 'center', w - 15);
  text(val, x + w / 2, y + 86, 49, 900, rgb.white, 'center');
  text(sub, x + w / 2, y + h - 10, 17, 500, rgb.muted, 'center', w - 16);
}
function rankTeamCard(x, y, w, h, idx, t, max) {
  const accent = [rgb.gold, rgb.cyan, rgb.green][idx] || rgb.gold;
  rect(x, y, w, h, 24, gradient(x, y, w, h, idx === 0 ? '#15436a' : '#093056', '#081f3b'), accent, idx === 0 ? 8 : 5);
  // medal
  rect(x + 15, y + 17, 80, 69, 17, '#0a2340', accent, 4);
  text(idx + 1 + 'º', x + 55, y + 66, 44, 900, accent, 'center');
  const meta = TEAM_META[t.name] || { name: t.name, leader: t.name };
  text('EQUIPE ' + meta.name.toUpperCase(), x + 115, y + 43, 37, 900, rgb.white, 'left', 440);
  text('Líder: ' + meta.leader, x + 116, y + 74, 19, 500, rgb.muted, 'left', 420);
  text(formatBRL(t.revenue), x + w - 155, y + 49, 27, 900, rgb.gold, 'right', 220);
  text('arrecadados', x + w - 155, y + 72, 16, 500, rgb.muted, 'right');
  text(formatNum(t.tickets), x + w - 25, y + 46, 40, 900, rgb.white, 'right');
  text('bilhetes', x + w - 25, y + 73, 16, 600, rgb.muted, 'right');
  rect(x + 115, y + h - 19, w - 152, 8, 4, '#22496a');
  const progress = Math.min(1, t.tickets / Math.max(1, max));
  if (progress > 0.005) rect(x + 115, y + h - 19, (w - 152) * progress, 8, 4, accent);
}
function rankSellerRow(x, y, w, h, idx, p, showTeam) {
  rect(x, y, w, h, 18, gradient(x, y, w, h, '#0c3457', '#081f3d'), '#2a7ca9', 3);
  rect(x + 12, y + 17, 68, h - 34, 12, '#082645', rgb.gold, 2);
  text(String(idx + 1).padStart(2, '0'), x + 46, y + 57, 31, 900, rgb.gold, 'center');
  let pName = p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name;
  text(pName, x + 97, y + 42, 27, 800, rgb.white, 'left', w - 355);
  text(showTeam ? `${teamLabel(p.team)} · ${p.grade}` : p.grade, x + 97, y + 72, 19, 500, rgb.muted, 'left', w - 355);
  line(x + w - 233, y + 18, x + w - 233, y + h - 18, '#b48e4e', 2);
  text(formatNum(p.tickets), x + w - 155, y + 40, 33, 900, rgb.white, 'center');
  text('bilhetes', x + w - 155, y + 68, 17, 500, rgb.muted, 'center');
  text(formatBRL(p.revenue), x + w - 22, y + 57, 25, 800, rgb.gold, 'right', 160);
}
function labelBar(x, y, label) {
  text(label, x, y, 33, 900, rgb.white);
  line(70, y + 13, 1010, y + 13, '#2b6992', 2);
}
let HIT_TAB_RECTS = [{ view: 'geral', x: 45, y: 1734, w: 225, h: 121 }];
function drawTabs() {
  const buttons = [['GERAL', '', ''], ...displayTeams.map((t) => ['EQUIPE', t.name.toUpperCase(), t.leader])];
  HIT_TAB_RECTS.forEach((tab, i) => {
    const active = activeView === tab.view;
    rect(
      tab.x,
      tab.y,
      tab.w,
      tab.h,
      24,
      active
        ? gradient(tab.x, tab.y, tab.w, tab.h, '#ffda72', '#b97b17')
        : gradient(tab.x, tab.y, tab.w, tab.h, '#0b3556', '#08213f'),
      active ? rgb.gold : '#39cfff',
      active ? 8 : 4,
    );
    text(
      buttons[i][0],
      tab.x + tab.w / 2,
      tab.y + (i === 0 ? 80 : 49),
      i === 0 ? 34 : 20,
      900,
      active ? '#122d40' : rgb.white,
      'center',
      tab.w - 15,
    );
    if (i !== 0) {
      text(buttons[i][1], tab.x + tab.w / 2, tab.y + 79, 29, 900, active ? '#122d40' : rgb.white, 'center', tab.w - 14);
      text(
        'Líder: ' + buttons[i][2],
        tab.x + tab.w / 2,
        tab.y + 103,
        14,
        500,
        active ? '#254056' : rgb.muted,
        'center',
        tab.w - 10,
      );
    }
  });
}
function render() {
  const st = getStats();
  c.clearRect(0, 0, 1080, 1920);
  glowBackground();
  if (headerImg.complete && headerImg.naturalWidth) c.drawImage(headerImg, 0, 0, 1080, 267);
  const stripe = gradient(0, 250, 1080, 38, 'rgba(5,22,41,.0)', 'rgba(5,22,41,.95)');
  c.fillStyle = stripe;
  c.fillRect(0, 250, 1080, 38);
  text('RANKING DE VENDAS', 540, 304, 38, 900, rgb.white, 'center');
  const m = TEAM_META[activeView];
  text(
    activeView === 'geral' ? 'NATAL ENTRE AMIGOS' : 'EQUIPE ' + m.name.toUpperCase(),
    540,
    366,
    53,
    900,
    rgb.gold,
    'center',
  );
  text(
    activeView === 'geral' ? 'Visão geral da campanha' : 'Líder: ' + m.leader + '  ·  Natal Entre Amigos ' + year,
    540,
    402,
    22,
    500,
    rgb.muted,
    'center',
  );
  rect(313, 414, 454, 37, 17, '#0b2844', '#b18d40');
  text('RIFEI  •  ' + reportDate, 540, 440, 22, 800, rgb.gold, 'center');
  let ticket = st.tickets,
    rev = st.revenue,
    ord = st.orders,
    member = st.participants,
    active = 0,
    detail = st.people;
  if (activeView !== 'geral') {
    const t = st.teams[activeView];
    ticket = t.tickets;
    rev = t.revenue;
    ord = t.orders;
    member = t.members;
    active = t.active;
    detail = t.people;
  }
  mainCard(
    45,
    473,
    480,
    201,
    'Bilhetes vendidos',
    formatNum(ticket),
    activeView === 'geral'
      ? formatNum(st.assigned) + ' atribuídos'
      : formatNum(active) + ' de ' + formatNum(member) + ' venderam',
    rgb.gold,
  );
  mainCard(
    555,
    473,
    480,
    201,
    'Valor arrecadado',
    formatBRL(rev),
    activeView === 'geral'
      ? formatNum(st.unassigned) + ' bilhetes em conferência'
      : formatNum(ord) + ' pedidos registrados',
    rgb.cyan,
  );
  miniCard(45, 691, 309, 117, 'Pedidos', formatNum(ord), 'registrados');
  miniCard(
    385,
    691,
    309,
    117,
    'Participantes',
    formatNum(member),
    activeView === 'geral' ? 'na campanha' : 'na equipe',
  );
  miniCard(
    725,
    691,
    310,
    117,
    activeView === 'geral' ? 'Pendências' : 'Vendedores ativos',
    formatNum(activeView === 'geral' ? st.pendingActive : active),
    activeView === 'geral' ? 'nomes a conferir' : 'com vendas',
  );
  if (activeView === 'geral') {
    labelBar(80, 859, 'CLASSIFICAÇÃO DAS EQUIPES');
    const max = Math.max(1, ...st.sortedTeams.map((t) => t.tickets));
    st.sortedTeams.forEach((t, i) => rankTeamCard(45, 887 + i * 112, 990, 99, i, t, max));
    labelBar(80, 1252, 'TOP 4 • VENDEDORES');
    st.people.slice(0, 4).forEach((p, i) => rankSellerRow(45, 1273 + i * 101, 990, 90, i, p, true));
    text(
      formatNum(st.unassigned) + ' bilhetes aguardam identificação de equipe.',
      540,
      1712,
      21,
      600,
      rgb.muted,
      'center',
    );
  } else {
    labelBar(80, 859, 'RANKING DA EQUIPE');
    text('Bilhetes e valores de cada vendedor', 80, 893, 21, 500, rgb.muted);
    detail.slice(0, 8).forEach((p, i) => rankSellerRow(45, 916 + i * 93, 990, 85, i, p, false));
    const zero = detail.filter((p) => p.tickets === 0).length;
    text(
      'Exibindo o Top 8 · ' + zero + ' participante(s) sem vendas registradas.',
      540,
      1712,
      20,
      600,
      rgb.muted,
      'center',
    );
  }
  drawTabs();
  text('Imagem para WhatsApp e Stories · 1080 × 1920 px', 80, 1896, 17, 500, rgb.muted);
  text(reportDate, 1000, 1896, 18, 600, rgb.gold, 'right');
  drawHTMLRanking(st);
  drawPending(st);
}
function drawHTMLRanking(st) {
  const t = activeView === 'geral' ? null : st.teams[activeView];
  const list = t ? t.people : st.people;
  document.getElementById('rankTitle').textContent = t
    ? 'Ranking completo — ' + teamLabel(t.name) + ' (' + list.length + ' participantes) · Líder: ' + t.name
    : 'Ranking geral dos vendedores';
  const target = document.getElementById('rankRows');
  target.replaceChildren();
  list.forEach((p, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'rankrow';
    const pos = document.createElement('div');
    pos.className = 'position';
    pos.textContent = String(i + 1).padStart(2, '0');
    const person = document.createElement('div');
    person.className = 'person';
    person.textContent = p.name;
    const meta = document.createElement('div');
    meta.className = 'small';
    meta.textContent = t ? p.grade : teamLabel(p.team) + ' · ' + p.grade;
    person.append(meta);
    const sums = document.createElement('div');
    sums.className = 'sums';
    sums.textContent = formatNum(p.tickets) + ' bilhetes';
    const value = document.createElement('small');
    value.textContent = formatBRL(p.revenue);
    sums.append(value);
    wrap.append(pos, person, sums);
    target.append(wrap);
  });
}
function drawPending(st) {
  const target = document.getElementById('pendingRows');
  target.replaceChildren();
  if (!st.pending.length) {
    const p = document.createElement('p');
    p.textContent = 'Todos os nomes do CSV foram associados aos participantes.';
    target.append(p);
    return;
  }
  st.pending.forEach((record) => {
    const wrap = document.createElement('div');
    wrap.className = 'pendingline';
    const name = document.createElement('strong');
    name.textContent = record.name;
    const details = document.createElement('span');
    details.textContent = `${formatNum(record.tickets)} bilhetes · ${formatBRL(record.revenue)} · ${formatNum(record.orders)} pedidos`;
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Associar ' + record.name);
    select.append(new Option('— Manter em conferência —', ''));
    PARTICIPANTS.forEach((p) =>
      select.append(new Option(p.name + ' — ' + teamLabel(p.team) + ' (' + p.grade + ')', p.code)),
    );
    select.addEventListener('change', async () => {
      if (!select.value) return;
      try {
        await save({ type: 'link', name: record.name, code: select.value });
        await load();
      } catch (err) {
        showError(err);
      }
    });
    wrap.append(name, details, select);
    target.append(wrap);
  });
}
function changeView(v) {
  activeView = v;
  document.querySelectorAll('[data-view]').forEach((b) => {
    b.classList.toggle('on', b.dataset.view === v);
    b.setAttribute('aria-pressed', String(b.dataset.view === v));
  });
  render();
}
document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]');
  if (b) changeView(b.dataset.view);
});
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect(),
    x = ((e.clientX - r.left) * 1080) / r.width,
    y = ((e.clientY - r.top) * 1920) / r.height;
  const selected = HIT_TAB_RECTS.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h);
  if (selected) changeView(selected.view);
});
document.getElementById('csvInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const tokenInput = document.getElementById('csvToken');
  if (!tokenInput.value) {
    showError(new Error('Informe o token para carregar o CSV.'));
    e.target.value = '';
    return;
  }
  try {
    const match = file.name.match(/(\d{2})[-_.](\d{2})[-_.](\d{4})/);
    const date = match
      ? `${match[3]}-${match[2]}-${match[1]}`
      : new Date(file.lastModified || Date.now()).toISOString().slice(0, 10);
    await save({ type: 'report', csv: await file.text(), date }, tokenInput.value);
    tokenInput.value = '';
    await load();
    document.getElementById('status').textContent = 'Relatório carregado e salvo.';
  } catch (err) {
    showError(err);
  } finally {
    e.target.value = '';
  }
});
document.getElementById('rosterInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    await save({ type: 'roster', html: await file.text() });
    await load();
    document.getElementById('status').textContent = 'Equipes cadastradas.';
  } catch (err) {
    showError(err);
  } finally {
    e.target.value = '';
  }
});
async function save(body, csvToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (csvToken) headers['X-Natal-CSV-Token'] = csvToken;
  const response = await fetch(api, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.message || 'Falha ao salvar.');
  return data;
}
function showError(err) {
  const status = document.getElementById('status');
  status.classList.add('error');
  status.textContent = err.message;
}
async function load() {
  const response = await fetch(api, { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw Error(data.message || 'Falha ao carregar a promoção.');
  PARTICIPANTS = data.participants;
  ALIASES = data.aliases;
  csvRows = data.rows;
  personalOverrides = Object.create(null);
  TEAM_NAMES = data.teams.map((t) => t.key);
  TEAM_META = Object.fromEntries(data.teams.map((t) => [t.key, { name: t.name, leader: t.leader }]));
  displayTeams = [...data.teams].sort((a, b) => a.displayPosition - b.displayPosition);
  const nav = document.querySelector('.tabs');
  nav.querySelectorAll('[data-view]:not([data-view="geral"])').forEach((b) => b.remove());
  HIT_TAB_RECTS = [{ view: 'geral', x: 45, y: 1734, w: 225, h: 121 }];
  const positions = [
    { x: 278, w: 225 },
    { x: 512, w: 225 },
    { x: 745, w: 290 },
  ];
  displayTeams.forEach((team, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.view = team.key;
    b.textContent = team.name;
    const small = document.createElement('small');
    small.textContent = 'Líder: ' + team.leader;
    b.append(small);
    nav.append(b);
    HIT_TAB_RECTS.push({ view: team.key, ...positions[i], y: 1734, h: 121 });
  });
  if (activeView !== 'geral' && !TEAM_META[activeView]) activeView = 'geral';
  Object.keys(byCode).forEach((k) => delete byCode[k]);
  PARTICIPANTS.forEach((p, i) => {
    p.order = i;
    byCode[p.code] = p;
  });
  aliasKeys = Object.create(null);
  for (const [name, code] of Object.entries(ALIASES)) aliasKeys[norm(name)] = code;
  reportDate = data.reportDate ? data.reportDate.split('-').reverse().join('/') : 'Sem relatório';
  const status = document.getElementById('status');
  status.classList.remove('error');
  status.textContent = data.reportDate
    ? 'Relatório de ' + reportDate + '.'
    : 'Cadastre as equipes e carregue um relatório CSV para começar.';
  document.getElementById('rosterControl').hidden = PARTICIPANTS.length > 0;
  changeView(activeView);
}

function jpgBlob() {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível gerar o JPG.'))), 'image/jpeg', 0.96);
  });
}
function fileBase() {
  return (
    'Rifei_Natal_Entre_Amigos_' +
    year +
    '_' +
    (activeView === 'geral' ? 'Geral' : 'Equipe_' + TEAM_META[activeView].name) +
    '_' +
    reportDate.replace(/\//g, '-')
  );
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3500);
}
document.getElementById('exportCurrent').addEventListener('click', async () => {
  try {
    downloadBlob(await jpgBlob(), fileBase() + '.jpg');
  } catch (err) {
    alert(err.message);
  }
});
// Minimal offline ZIP packer; stores JPEGs (already compressed) without extra libraries.
const CRC32_TABLE = (() => {
  let t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC32_TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeZIP(files) {
  const enc = new TextEncoder();
  const chunks = [],
    central = [];
  let offset = 0;
  for (const file of files) {
    const name = enc.encode(file.name),
      data = file.bytes,
      crc = crc32(data);
    const local = new Uint8Array(30 + name.length),
      v = new DataView(local.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x0800, true);
    v.setUint16(8, 0, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, name.length, true);
    local.set(name, 30);
    chunks.push(local, data);
    const cen = new Uint8Array(46 + name.length),
      d = new DataView(cen.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x0800, true);
    d.setUint16(10, 0, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, data.length, true);
    d.setUint32(24, data.length, true);
    d.setUint16(28, name.length, true);
    d.setUint32(42, offset, true);
    cen.set(name, 46);
    central.push(cen);
    offset += local.length + data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array(22),
    d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true);
  d.setUint16(8, files.length, true);
  d.setUint16(10, files.length, true);
  d.setUint32(12, centralSize, true);
  d.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, end], { type: 'application/zip' });
}
document.getElementById('exportAll').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const prior = activeView;
  btn.disabled = true;
  btn.textContent = 'Gerando imagens...';
  try {
    const files = [];
    for (const v of ['geral', ...displayTeams.map((t) => t.key)]) {
      changeView(v);
      const b = await jpgBlob();
      const bytes = new Uint8Array(await b.arrayBuffer());
      files.push({ name: fileBase() + '.jpg', bytes });
    }
    downloadBlob(makeZIP(files), 'Rankings_Natal_Entre_Amigos_' + reportDate.replace(/\//g, '-') + '.zip');
    document.getElementById('status').textContent = 'Quatro JPGs reunidos em um arquivo ZIP.';
  } catch (err) {
    alert(err.message);
  } finally {
    changeView(prior);
    btn.disabled = false;
    btn.textContent = '⬇ Exportar 4 JPGs (ZIP)';
  }
});
document.getElementById('togglePending').addEventListener('click', () => {
  const p = document.getElementById('pendingPanel');
  p.hidden = !p.hidden;
  if (!p.hidden) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.getElementById('printBtn').addEventListener('click', () => window.print());
document.getElementById('year').textContent = year || '';
document.title = 'Ranking Rifei — Natal Entre Amigos ' + (year || '');
load().catch(showError);
