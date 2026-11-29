import Head from 'next/head';
import Link from 'next/link';
import useSWR from 'swr';
import styles from './natal.module.css';

async function request(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || 'Não foi possível concluir a operação.');
  return body;
}

export default function Natal() {
  const { data, error } = useSWR('/api/v1/natal-entre-amigos', request);
  return (
    <main className={styles.container}>
      <Head>
        <title>Natal entre Amigos</title>
        <meta name='viewport' content='width=device-width, initial-scale=1' />
      </Head>
      <h1>Natal entre Amigos</h1>
      <p>Escolha o ano da promoção.</p>
      {error ? (
        <p role='alert'>Não foi possível carregar as promoções.</p>
      ) : !data ? (
        <p>Carregando…</p>
      ) : (
        <ul>
          {data.years.map((year) => (
            <li key={year}>
              <Link href={`/natal-entre-amigos/${year}`}>{year}</Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
