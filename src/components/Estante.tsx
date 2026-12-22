// Os prêmios do ano na página da retrospectiva: os troféus na prateleira, as medalhas com o motivo, e a silhueta do que não veio.
import { useState } from 'react';
import { m } from 'motion/react';
import { TROFEUS, type Trofeu as Premio } from '../lib/trofeus';
import { useVoz } from '../lib/vibe';
import { Motivo, naVitrine, Peca, PECA_TROFEU, queFaltou } from './Trofeu';
import { Vitrine } from './Vitrine';

export function Estante({ ano, trofeus, quem }: { ano: number; trofeus: Premio[]; quem: string }) {
  const v = useVoz();
  const [aberto, setAberto] = useState<number | null>(null);
  const faltaram = Object.keys(TROFEUS).filter((id) => !trofeus.some((t) => t.id === id));
  const todos = [...trofeus.map(naVitrine), ...faltaram.map(queFaltou)], ganhos = todos.map((c, i) => ({ c, i })).filter(({ c }) => c.feita);
  const tacas = ganhos.filter(({ c }) => c.taca);
  const medalhas = [{ nome: v('Suas medalhas', 'suas medalhas'), lado: 'voce' }, { nome: v('Medalhas das suas aulas', 'das suas aulas'), lado: 'aulas' }].map((g) => ({ ...g, itens: ganhos.filter(({ c }) => !c.taca && TROFEUS[c.id].lado === g.lado) })).filter((g) => g.itens.length);
  return (
    <section className="mt-10 rounded-2xl bg-[#3b0d1b] px-4 py-7 text-[#fff1dc] md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 px-2">
        <h2 className="text-[clamp(2rem,6vw,4rem)] leading-none font-semibold tracking-[-0.04em]">{v(`Prêmios de ${ano}`, `prêmio supaco ${ano}`)}</h2>
        <p className="text-lg font-semibold"><span className="num text-4xl">{trofeus.length}</span> de {todos.length}</p>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 max-md:[&>li:first-child:nth-last-child(odd)]:col-span-2 md:auto-cols-fr md:grid-flow-col md:grid-cols-none md:gap-x-6">
        {tacas.map(({ c, i }, n) => (
          <m.li key={c.id} initial={{ opacity: 0, y: -40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 240, damping: 16, delay: n * 0.08 }}>
            <button type="button" onClick={() => setAberto(i)} aria-label={`Ver o troféu ${c.nome}`} className="group flex w-full flex-col items-center text-center">
              <span className="flex w-full justify-center border-b-8 border-[#8f5a33] shadow-[0_8px_0_#5b351c]"><Peca taca id={c.id} valor={c.valor} className="w-[min(82%,12rem)] origin-bottom transition-transform duration-300 group-hover:scale-105" /></span>
              <span className="mt-5 text-lg leading-6 font-semibold tracking-tight text-balance md:text-xl">{c.nome}</span>
              <span className="mt-1 text-[15px] leading-5 text-balance"><Motivo c={c} /></span>
            </button>
          </m.li>
        ))}
      </ul>
      {medalhas.map(({ nome, lado, itens }) => (
        <div key={lado} className="mt-10">
          <h3 className="px-2 text-2xl font-semibold tracking-tight">{nome}</h3>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {itens.map(({ c, i }, n) => (
              <m.li key={c.id} initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 240, damping: 22, delay: (n % 6) * 0.05 }}>
                <button type="button" onClick={() => setAberto(i)} aria-label={`Ver a medalha ${c.nome}`} className="state group flex h-full w-full items-center gap-4 overflow-hidden rounded-[24px] bg-[#561a2b] pr-5 pl-4 text-left">
                  <Peca id={c.id} valor={c.valor} className="w-[88px] shrink-0 origin-top pb-3 transition-transform duration-300 group-hover:rotate-[5deg]" />
                  <span className="min-w-0 py-3"><b className="block text-lg leading-[1.15] font-semibold tracking-tight text-balance">{c.nome}</b><span className="mt-1 line-clamp-2 text-[15px] leading-5"><Motivo c={c} /></span></span>
                </button>
              </m.li>
            ))}
          </ul>
        </div>
      ))}
      {faltaram.length > 0 && (
        <details className="mt-8 px-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-semibold underline decoration-1 underline-offset-4">{v(`Os ${faltaram.length} que não vieram`, `os ${faltaram.length} que você deixou passar`)}</summary>
          <ul className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-9">
            {faltaram.map((id, n) => <li key={id}><button type="button" aria-label={`Ver o prêmio ${TROFEUS[id].nome}`} onClick={() => setAberto(trofeus.length + n)} className="state w-full rounded-xl p-1.5"><Peca taca={TROFEUS[id].metal === 'prisma'} id={id} falta className="w-full" /></button></li>)}
          </ul>
        </details>
      )}
      {aberto !== null && <Vitrine peca={PECA_TROFEU} itens={todos} inicio={aberto} quem={quem} onClose={() => setAberto(null)} />}
    </section>
  );
}
