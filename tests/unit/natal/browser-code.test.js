/* global Promise */
import { TextEncoder } from 'node:util';

class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.classList = { add: jest.fn(), remove: jest.fn(), toggle: jest.fn() };
    this.hidden = false;
    this.value = '';
  }
  append(...children) {
    children.forEach((child) => {
      child.parent = this;
      this.children.push(child);
    });
  }
  replaceChildren() {
    this.children = [];
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  addEventListener(name, fn) {
    this.listeners[name] = fn;
  }
  setAttribute(name, value) {
    this[name] = value;
  }
  scrollIntoView() {}
  click() {}
  querySelectorAll() {
    return this.children.filter((child) => child.dataset.view && child.dataset.view !== 'geral');
  }
}

const teams = [
  { key: 'T1', name: 'Um', leader: 'Líder 1', displayPosition: 0 },
  { key: 'T2', name: 'Dois', leader: 'Líder 2', displayPosition: 1 },
  { key: 'T3', name: 'Três', leader: 'Líder 3', displayPosition: 2 },
];
const data = {
  teams,
  participants: [
    { code: 'P1', name: 'Pessoa', grade: 'CI', team: 'T1' },
    { code: 'P2', name: 'Outra', grade: 'QM', team: 'T2' },
  ],
  aliases: { PESSOA: 'P1' },
  rows: [
    { name: 'Pessoa', tickets: 3, orders: 1, revenue: 36 },
    { name: 'Pendente', tickets: 2, orders: 1, revenue: 24 },
  ],
  reportDate: '2026-11-10',
};
const gradient = { addColorStop: jest.fn() };
const draw = {};
for (const method of [
  'save',
  'beginPath',
  'roundRect',
  'fill',
  'stroke',
  'restore',
  'fillText',
  'moveTo',
  'lineTo',
  'fillRect',
  'clearRect',
  'drawImage',
])
  draw[method] = jest.fn();
draw.createLinearGradient = jest.fn(() => gradient);
draw.createRadialGradient = jest.fn(() => gradient);

test('interações do painel tratam sucesso, falhas, filtros, exportação e impressão', async () => {
  const ids = {};
  for (const id of [
    'art',
    'rankTitle',
    'rankRows',
    'pendingRows',
    'pendingPanel',
    'csvInput',
    'rosterInput',
    'csvToken',
    'status',
    'rosterControl',
    'exportCurrent',
    'exportAll',
    'togglePending',
    'printBtn',
    'year',
  ])
    ids[id] = new Element();
  ids.art.getContext = () => draw;
  ids.art.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1080, height: 1920 });
  ids.art.toBlob = (callback) => callback(new Blob(['imagem']));
  ids.pendingPanel.hidden = true;
  const nav = new Element('nav');
  const all = new Element('button');
  all.dataset.view = 'geral';
  nav.append(all);
  global.document = {
    getElementById: (id) => ids[id],
    querySelector: () => nav,
    querySelectorAll: () => nav.children,
    createElement: (tag) => new Element(tag),
    body: new Element('body'),
  };
  global.location = { search: '?ano=2026' };
  global.window = { print: jest.fn() };
  let headerImage;
  global.Image = class {
    constructor() {
      headerImage = this;
      this.complete = true;
      this.naturalWidth = 1;
    }
  };
  global.Option = class extends Element {
    constructor(text, value) {
      super('option');
      this.textContent = text;
      this.value = value;
    }
  };
  global.TextEncoder = TextEncoder;
  global.alert = jest.fn();
  global.URL.createObjectURL = jest.fn(() => 'blob:teste');
  global.URL.revokeObjectURL = jest.fn();
  let fail = false;
  global.fetch = jest.fn(async (url, options) => ({
    ok: !fail,
    json: async () => (fail ? { message: 'Erro de teste' } : options?.method === 'POST' ? {} : data),
  }));
  jest.useFakeTimers();
  jest.isolateModules(() => {
    require('public/natal-entre-amigos/dashboard');
  });
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(ids.rankRows.children).toHaveLength(2);
  expect(ids.pendingRows.children).toHaveLength(1);
  headerImage.onload();
  nav.listeners.click({ target: { closest: () => nav.children[1] } });
  expect(ids.rankRows.children).toHaveLength(1);
  ids.art.listeners.click({ clientX: 50, clientY: 1750 });
  expect(ids.rankRows.children).toHaveLength(2);
  ids.togglePending.listeners.click();
  expect(ids.pendingPanel.hidden).toBe(false);
  ids.printBtn.listeners.click();
  expect(global.window.print).toHaveBeenCalled();
  const file = { name: 'relatorio-10-11-2026.csv', text: async () => 'dados' };
  await ids.csvInput.listeners.change({ target: { files: [file] } });
  expect(ids.status.textContent).toBe('Informe o token para carregar o CSV.');
  ids.csvToken.value = 'exemplo';
  await ids.csvInput.listeners.change({ target: { files: [file] } });
  const upload = global.fetch.mock.calls.find(
    ([, opts]) => opts?.method === 'POST' && JSON.parse(opts.body).type === 'report',
  );
  expect(upload[1].headers['X-Natal-CSV-Token']).toBe('exemplo');
  expect(ids.csvToken.value).toBe('');
  expect(ids.status.textContent).toBe('Relatório carregado e salvo.');
  await ids.rosterInput.listeners.change({ target: { files: [file] } });
  expect(ids.status.textContent).toBe('Equipes cadastradas.');
  const select = ids.pendingRows.children[0].children[2];
  select.value = 'P1';
  await select.listeners.change();
  await ids.exportCurrent.listeners.click();
  await ids.exportAll.listeners.click({ currentTarget: ids.exportAll });
  expect(ids.status.textContent).toContain('Quatro JPGs');
  await ids.csvInput.listeners.change({ target: { files: [] } });
  await ids.rosterInput.listeners.change({ target: { files: [] } });
  const unusedSelect = ids.pendingRows.children[0].children[2];
  await unusedSelect.listeners.change();
  headerImage.complete = false;
  headerImage.onload();
  ids.art.toBlob = (callback) => callback(null);
  await ids.exportCurrent.listeners.click();
  await ids.exportAll.listeners.click({ currentTarget: ids.exportAll });
  expect(global.alert).toHaveBeenCalled();
  ids.art.toBlob = (callback) => callback(new Blob(['imagem']));
  data.rows = [];
  data.reportDate = null;
  const undated = { name: 'relatorio.csv', lastModified: Date.UTC(2026, 10, 10), text: async () => 'dados' };
  ids.csvToken.value = 'exemplo';
  await ids.csvInput.listeners.change({ target: { files: [undated] } });
  expect(ids.pendingRows.children[0].textContent).toContain('Todos os nomes');
  fail = true;
  await select.listeners.change();
  ids.csvToken.value = 'incorreto';
  await ids.csvInput.listeners.change({ target: { files: [file] } });
  expect(ids.status.textContent).toBe('Erro de teste');
  await ids.rosterInput.listeners.change({ target: { files: [file] } });
  jest.runAllTimers();
  jest.useRealTimers();
  for (const key of ['document', 'location', 'window', 'Image', 'Option', 'TextEncoder', 'alert', 'fetch'])
    delete global[key];
});
