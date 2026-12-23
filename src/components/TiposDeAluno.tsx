// Os 12 tipos de estudante, um embaixo do outro no fim da retrospectiva: o que faz alguém cair em cada um e, ao tocar,
// o personagem em tela cheia.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { PERFIS, TIPOS, type Perfil } from '../lib/perfis';
import { useVoz } from '../lib/vibe';
import { CORES, Personagem } from './Personagem';
import { Icon } from './ui';

const cor = (p: Perfil): CSSProperties => ({ background: CORES[p].fundo, color: CORES[p].tinta });

export function TiposDeAluno({ meu }: { meu?: Perfil }) {
  const v = useVoz();
  const [aberto, setAberto] = useState<Perfil | null>(null);
  return (
    <section id="tipos" className="mt-12 scroll-mt-20">
      <h2 className="text-[clamp(2rem,6vw,4rem)] leading-none font-semibold tracking-[-0.04em] text-balance">{v('Todos os tipos de aluno', 'quem é quem na turma')}</h2>
      <p className="mt-3 max-w-[34rem] text-base leading-6 text-pretty text-on-surface-variant md:text-lg">Quem combina com mais de um fica com o que aparece primeiro aqui.</p>
      <ul className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {TIPOS.map((k) => (
          <li key={k}>
            <button type="button" onClick={() => setAberto(k)} style={cor(k)} className="state group relative flex h-full w-full flex-col rounded-3xl p-4 pb-5 text-left md:p-6">
              {k === meu && <span style={{ background: CORES[k].tinta, color: CORES[k].fundo }} className="absolute top-3 left-3 rounded-full px-3 py-1 text-sm font-semibold">Você</span>}
              <Personagem tipo={k} className="mx-auto w-[86%] max-w-48 transition-transform duration-300 group-hover:scale-105" />
              <span className="mt-2 text-lg leading-[1.1] font-semibold tracking-tight text-balance md:text-2xl">{PERFIS[k].nome}</span>
              <span className="mt-1.5 text-[15px] leading-5 font-medium text-pretty md:text-base">{PERFIS[k].como}</span>
            </button>
          </li>
        ))}
      </ul>
      {aberto && <TipoAberto tipo={aberto} meu={aberto === meu} onTroca={setAberto} onClose={() => setAberto(null)} />}
    </section>
  );
}

/** Um tipo em tela cheia. As setas, na tela e no teclado, passam para o vizinho. */
function TipoAberto({ tipo, meu, onTroca, onClose }: { tipo: Perfil; meu: boolean; onTroca: (p: Perfil) => void; onClose: () => void }) {
  const v = useVoz();
  const p = PERFIS[tipo], n = v('', 'sim') === 'sim' ? 1 : 0;
  const box = useRef<HTMLDivElement>(null), rolo = useRef<HTMLDivElement>(null);
  const vizinho = (d: number) => onTroca(TIPOS[(TIPOS.indexOf(tipo) + d + TIPOS.length) % TIPOS.length]);
  const linhas = [['bolt', 'Superpoder', p.poder[n]], ['warning', 'Ponto fraco', p.fraco[n]], ['forum', 'Frase clássica', p.frase[n]]];

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.documentElement.style.overflow = rolagem; antes?.focus?.(); };
  }, []);
  useEffect(() => { rolo.current?.scrollTo(0, 0); }, [tipo]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') vizinho(1);
      else if (e.key === 'ArrowLeft') vizinho(-1);
      else if (e.key === 'Tab') {
        const b = [...box.current!.querySelectorAll('button')], i = b.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const botao = 'state grid size-12 place-items-center rounded-full';
  return createPortal(
    <m.div ref={box} role="dialog" aria-modal="true" aria-label={p.nome} tabIndex={-1} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} style={cor(tipo)} className="fixed inset-0 z-[95] flex flex-col outline-none transition-colors duration-300">
      <div className="flex shrink-0 items-center gap-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8">
        <button type="button" onClick={onClose} aria-label="Fechar" className={botao}><Icon name="close" size={26} /></button>
        <span className="flex-1" />
        <button type="button" onClick={() => vizinho(-1)} aria-label="Tipo anterior" className={botao}><Icon name="chevron_left" size={30} /></button>
        <button type="button" onClick={() => vizinho(1)} aria-label="Próximo tipo" className={botao}><Icon name="chevron_right" size={30} /></button>
      </div>
      <div ref={rolo} className="min-h-0 flex-1 overflow-y-auto">
        <div key={tipo} className="flex min-h-full flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:flex-row-reverse md:items-center md:gap-14 md:px-16">
          <m.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 190, damping: 14 }} className="mx-auto w-[min(68vw,36dvh)] shrink-0 md:w-[min(40vw,68dvh)]"><Personagem tipo={tipo} className="w-full" /></m.div>
          <div className="mt-2 min-w-0 md:mt-0 md:flex-1">
            <h3 className="text-[clamp(2.5rem,11vw,6rem)] leading-[0.96] font-semibold tracking-[-0.045em] text-balance md:text-[clamp(3rem,6vw,6rem)]">{p.nome}</h3>
            <p className="mt-3 max-w-[34rem] text-lg leading-6 font-semibold text-pretty md:mt-5 md:text-2xl md:leading-8">{p.como}.{meu && ' É o seu!'}</p>
            {n === 1 && <p className="mt-2 max-w-[34rem] text-base leading-6 font-medium text-pretty md:text-xl md:leading-7">{p.zueira[0]}</p>}
            <dl className="mt-5 grid gap-2 md:mt-7 md:gap-2.5">
              {linhas.map(([icone, k, x]) => (
                <div key={k} className="flex items-baseline gap-2.5 md:gap-3"><Icon name={icone} size={20} fill className="translate-y-1" /><dt className="shrink-0 text-base font-semibold md:text-lg">{k}</dt><dd className="text-base leading-5 font-medium text-pretty md:text-lg md:leading-6">{x}</dd></div>
              ))}
            </dl>
            <button type="button" onClick={() => onTroca(p.par)} style={cor(p.par)} className="state mt-5 flex w-full max-w-[26rem] items-center gap-3 rounded-3xl py-2 pr-4 pl-2 text-left md:mt-7">
              <Personagem tipo={p.par} className="size-16 shrink-0" />
              <span className="min-w-0 flex-1 text-base leading-5 font-semibold">Combina com {PERFIS[p.par].nome}</span><Icon name="arrow_forward" size={22} />
            </button>
          </div>
        </div>
      </div>
    </m.div>,
    document.body,
  );
}
