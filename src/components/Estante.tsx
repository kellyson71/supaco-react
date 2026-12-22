// Os troféus do ano na página da retrospectiva: os que vieram nas prateleiras, e a silhueta dos que não vieram.
import { useState } from 'react';
import { m } from 'motion/react';
import { TROFEUS, type Trofeu as Premio } from '../lib/trofeus';
import { useVoz } from '../lib/vibe';
import { naVitrine, PECA_TROFEU, queFaltou, Trofeu } from './Trofeu';
import { Vitrine } from './Vitrine';


export function Estante({ ano, trofeus, quem }: { ano: number; trofeus: Premio[]; quem: string }) {
  const v = useVoz();
  const [aberto, setAberto] = useState<number | null>(null);
  const faltaram = Object.keys(TROFEUS).filter((id) => !trofeus.some((t) => t.id === id));
  const todos = [...trofeus.map(naVitrine), ...faltaram.map(queFaltou)];
  const grupos = [{ nome: 'Seus', lado: 'voce' }, { nome: 'Das suas aulas', lado: 'aulas' }] as const;
  return (
    <section className="mt-10 rounded-2xl bg-[#3b0d1b] px-4 py-7 text-[#fff1dc] md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 px-2">
        <h2 className="text-[clamp(2rem,6vw,4rem)] leading-none font-semibold tracking-[-0.04em]">{v(`Troféus de ${ano}`, `prêmio supaco ${ano}`)}</h2>
        <p className="text-lg font-semibold"><span className="num text-4xl">{trofeus.length}</span> de {todos.length}</p>
      </div>
      {grupos.map(({ nome, lado }) => {
        const itens = todos.map((c, i) => ({ c, i })).filter(({ c }) => c.feita && TROFEUS[c.id].lado === lado);
        return itens.length > 0 && (
          <div key={lado} className="mt-8">
            <h3 className="px-2 text-xl font-semibold tracking-tight">{nome}</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
              {itens.map(({ c, i }, n) => (
                <m.li key={c.id} initial={{ opacity: 0, y: -40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 240, damping: 16, delay: (n % 5) * 0.06 }} className="flex flex-col">
                  <button type="button" onClick={() => setAberto(i)} aria-label={`Ver o troféu ${c.nome}`} className="group flex flex-1 flex-col items-center text-center">
                    <span className="flex w-full justify-center border-b-8 border-[#8f5a33] shadow-[0_8px_0_#5b351c]"><Trofeu id={c.id} valor={c.valor} className="w-[min(82%,11rem)] origin-bottom transition-transform duration-300 group-hover:scale-105" /></span>
                    <span className="mt-5 text-base leading-5 font-semibold tracking-tight text-balance md:text-lg md:leading-6">{c.nome}</span>
                  </button>
                </m.li>
              ))}
            </ul>
          </div>
        );
      })}
      {faltaram.length > 0 && (
        <details className="mt-8 px-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-semibold underline decoration-1 underline-offset-4">{v(`Os ${faltaram.length} que não vieram`, `os ${faltaram.length} que você deixou passar`)}</summary>
          <ul className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-9">
            {faltaram.map((id, n) => <li key={id}><button type="button" aria-label={`Ver o troféu ${TROFEUS[id].nome}`} onClick={() => setAberto(trofeus.length + n)} className="state w-full rounded-xl p-1.5"><Trofeu id={id} falta className="w-full" /></button></li>)}
          </ul>
        </details>
      )}
      {aberto !== null && <Vitrine peca={PECA_TROFEU} itens={todos} inicio={aberto} quem={quem} onClose={() => setAberto(null)} />}
    </section>
  );
}
