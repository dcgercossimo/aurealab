import Head from 'next/head';
import Link from 'next/link';
import { parseYear } from 'lib/natal/validation';
import styles from './natal.module.css';

export default function NatalAno({ year }) {
  return (
    <main className={styles.dashboard}>
      <Head>
        <title>{`Natal entre Amigos ${year}`}</title>
      </Head>
      <Link href='/natal-entre-amigos'>← Todos os anos</Link>
      <iframe title={`Painel Natal entre Amigos ${year}`} src={`/natal-entre-amigos/dashboard.html?ano=${year}`} />
    </main>
  );
}

export function getServerSideProps({ params }) {
  try {
    return { props: { year: parseYear(params.ano) } };
  } catch (_) {
    return { notFound: true };
  }
}
