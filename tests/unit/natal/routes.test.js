import yearsHandler from 'pages/api/v1/natal-entre-amigos';
import yearHandler from 'pages/api/v1/natal-entre-amigos/[ano]';
import natal from 'models/natal';

jest.mock('models/natal', () => ({
  list: jest.fn(),
  read: jest.fn(),
  importRoster: jest.fn(),
  importReport: jest.fn(),
  link: jest.fn(),
}));
const previousToken = process.env.NATAL_CSV_TOKEN;
function response() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), setHeader: jest.fn() };
}
function request(method, body, token) {
  return {
    url: '/',
    method,
    body,
    query: { ano: '2026' },
    cookies: {},
    headers: token ? { 'x-natal-csv-token': token } : {},
  };
}
beforeEach(() => {
  jest.clearAllMocks();
  process.env.NATAL_CSV_TOKEN = 'exemplo';
});
afterAll(() => {
  if (previousToken === undefined) delete process.env.NATAL_CSV_TOKEN;
  else process.env.NATAL_CSV_TOKEN = previousToken;
});

test('lista anos e consulta promoção sem cache', async () => {
  natal.list.mockResolvedValue([2026]);
  let res = response();
  await yearsHandler(request('GET'), res);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({ years: [2026] });
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  natal.read.mockResolvedValue({ year: 2026 });
  res = response();
  await yearHandler(request('GET'), res);
  expect(natal.read).toHaveBeenCalledWith('2026');
  expect(res.json).toHaveBeenCalledWith({ year: 2026 });
});

test.each([
  ['roster', { html: 'arquivo' }, 'importRoster', ['2026', 'arquivo']],
  ['link', { name: 'Pessoa', code: 'G1' }, 'link', ['2026', 'Pessoa', 'G1']],
])('aceita %s publicamente sem token', async (type, body, method, args) => {
  natal[method].mockResolvedValue({ ok: true });
  const res = response();
  await yearHandler(request('POST', { type, ...body }), res);
  expect(natal[method]).toHaveBeenCalledWith(...args);
  expect(res.json).toHaveBeenCalledWith({ ok: true });
});

test('registra CSV com token válido', async () => {
  natal.importReport.mockResolvedValue({ count: 1 });
  const res = response();
  await yearHandler(request('POST', { type: 'report', csv: 'relatório', date: '2026-11-10' }, 'exemplo'), res);
  expect(natal.importReport).toHaveBeenCalledWith('2026', 'relatório', '2026-11-10');
  expect(res.status).toHaveBeenCalledWith(200);
});

test('recusa CSV sem token, com token incorreto ou sem configuração', async () => {
  const body = { type: 'report', csv: 'relatório', date: '2026-11-10' };
  let res = response();
  await yearHandler(request('POST', body), res);
  expect(res.status).toHaveBeenCalledWith(403);
  res = response();
  await yearHandler(request('POST', body, 'incorreto'), res);
  expect(res.status).toHaveBeenCalledWith(403);
  delete process.env.NATAL_CSV_TOKEN;
  res = response();
  await yearHandler(request('POST', body, 'exemplo'), res);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(natal.importReport).not.toHaveBeenCalled();
});

test('recusa operação inválida e método não permitido', async () => {
  let res = response();
  await yearHandler(request('POST', { type: 'outra' }), res);
  expect(res.status).toHaveBeenCalledWith(400);
  res = response();
  await yearHandler(request('DELETE'), res);
  expect(res.status).toHaveBeenCalledWith(405);
});
