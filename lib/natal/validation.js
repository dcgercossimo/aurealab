import { ValidationError } from 'infra/errors';

export function invalid(message) {
  throw new ValidationError({ message });
}

export function parseYear(value) {
  if (!/^\d{4}$/.test(String(value)) || Number(value) < 2026 || Number(value) > 9999) {
    invalid('Informe um ano válido a partir de 2026.');
  }
  return Number(value);
}

export function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function validDate(value, year) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid('Informe a data do relatório.');
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value || date.getUTCFullYear() !== year) {
    invalid('A data do relatório deve pertencer ao ano da promoção.');
  }
  return value;
}
