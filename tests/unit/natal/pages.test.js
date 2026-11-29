import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useSWR from 'swr';
import Natal from 'pages/natal-entre-amigos';
import NatalAno, { getServerSideProps } from 'pages/natal-entre-amigos/[ano]';

jest.mock('swr');

test('lista os anos retornados e mostra falha de carregamento', () => {
  useSWR.mockReturnValue({ data: { years: [2027, 2026] }, mutate: jest.fn() });
  const html = renderToStaticMarkup(<Natal />);
  expect(html).toContain('/natal-entre-amigos/2026');
  expect(html).toContain('/natal-entre-amigos/2027');
  useSWR.mockReturnValue({ error: new Error('indisponível') });
  expect(renderToStaticMarkup(<Natal />)).toContain('Não foi possível carregar as promoções');
  useSWR.mockReturnValue({});
  expect(renderToStaticMarkup(<Natal />)).toContain('Carregando');
});

test('abre o painel do ano e rejeita anos inválidos', () => {
  expect(getServerSideProps({ params: { ano: '2026' } })).toEqual({ props: { year: 2026 } });
  expect(getServerSideProps({ params: { ano: '2025' } })).toEqual({ notFound: true });
  expect(renderToStaticMarkup(<NatalAno year={2026} />)).toContain('dashboard.html?ano=2026');
});
