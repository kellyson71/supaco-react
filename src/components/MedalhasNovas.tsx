import { useEffect, useState } from 'react';
import type { Conquista } from '../lib/conquistas';
import { useConquistas } from '../lib/conquistas-dados';
import { useEu } from '../lib/data';
import { entregar, entregues } from '../lib/medalhas';
import { useVoz } from '../lib/vibe';
import { raridade } from './Medalha';
import { Vitrine } from './Vitrine';

/** Na Hoje: se alguma conquista saiu desde a última visita, a entrega acontece ali mesmo. */
export function MedalhasNovas() {
  const lista = useConquistas();
  const { data: eu } = useEu();
  const v = useVoz();
  const [novas, setNovas] = useState<Conquista[] | null>(null);
  useEffect(() => {
    const ja = entregues();
    if (novas || !lista || !ja) return;
    const n = lista.filter((c) => c.feita && !ja.includes(c.id)).sort((a, b) => raridade(b.id) - raridade(a.id));
    if (n.length) setNovas(n);
  }, [lista, novas]);
  if (!novas?.length || !eu) return null;
  return <Vitrine itens={novas} entrega aviso={v('conquista nova', 'olha o que você fez')} quem={eu.primeiro_nome || eu.nome_usual.split(' ')[0]} onVista={(id) => entregar([id])} onClose={() => { entregar(novas.map((c) => c.id)); setNovas([]); }} />;
}
