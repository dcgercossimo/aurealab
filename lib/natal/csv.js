import { invalid, normalize } from './validation';

function parseCSV(input) {
  if (typeof input !== 'string' || input.length > 1000000) invalid('CSV inválido ou maior que 1 MB.');
  const csv = input.replace(/^\uFEFF/, '');
  const first = csv.split(/\r?\n/, 1)[0];
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [],
    field = '',
    quoted = false,
    afterQuote = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (quoted) {
      if (ch === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
        afterQuote = true;
      } else field += ch;
    } else if (ch === '"' && !field && !afterQuote) quoted = true;
    else if (ch === sep || ch === '\r' || ch === '\n') {
      row.push(field);
      field = '';
      afterQuote = false;
      if (ch !== sep) {
        if (ch === '\r' && csv[i + 1] === '\n') i++;
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
      }
    } else if (afterQuote || ch === '"') invalid('CSV contém aspas inválidas.');
    else field += ch;
  }
  if (quoted) invalid('CSV contém aspas não fechadas.');
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function number(value, integer) {
  let text = String(value ?? '')
    .trim()
    .replace(/^R\$\s*/, '');
  if (!text) invalid('O CSV contém um número vazio.');
  if (text.includes(',') && text.includes('.')) text = text.replace(/\./g, '').replace(',', '.');
  else text = text.replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) invalid('O CSV contém um número inválido.');
  const result = Number(text);
  if (
    !Number.isFinite(result) ||
    result > 9999999999 ||
    (integer && (!Number.isSafeInteger(result) || result > 2147483647))
  ) {
    invalid('O CSV contém um número fora do limite.');
  }
  return result;
}

export function decodeReport(input) {
  const table = parseCSV(input);
  if (table.length < 2) invalid('O relatório CSV está vazio.');
  const headers = table.shift().map(normalize);
  const required = ['NOME', 'E-MAIL', 'BILHETES VENDIDOS', 'TOTAL DE PEDIDOS', 'VALOR TOTAL', 'TOTAL DE COMISSAO'];
  const indexes = required.map((header) => headers.indexOf(header));
  if (indexes.some((index) => index < 0) || indexes.some((index, position) => indexes.indexOf(index) !== position)) {
    invalid('O CSV deve conter as seis colunas do relatório de afiliados.');
  }
  if (table.length > 10000) invalid('O relatório excede 10.000 registros.');
  return table.map((row) => {
    const [name, email, tickets, orders, revenue, commission] = indexes.map((index) => row[index]);
    if (!name || !name.trim() || name.trim().length > 200 || !email || email.trim().length > 254) {
      invalid('O CSV contém nome ou e-mail inválido.');
    }
    return {
      name: name.trim(),
      email: email.trim(),
      tickets: number(tickets, true),
      orders: number(orders, true),
      revenue: number(revenue, false),
      commission: number(commission, false),
    };
  });
}
