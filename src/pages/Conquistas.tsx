import { useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { m, useMotionValue, useSpring } from 'motion/react';
import type { Conquista } from '../lib/conquistas';
import { useConquistas } from '../lib/conquistas-dados';
import { useEu } from '../lib/data';
import { entregar, useEntregues } from '../lib/medalhas';
import { memesOn, useVibe, useVoz } from '../lib/vibe';
import { useAlbum } from '../lib/figurinhas';
import { MEMES } from '../lib/memes';
import { Medalha, METAIS, metalDe, raridade } from '../components/Medalha';
import { Vitrine } from '../components/Vitrine';
import { Button, CountUp, cx, EMPHASIZED, SectionHeader, Skeleton, TopTitle } from '../components/ui';

export function Conquistas() {
  const lista = useConquistas();
  const { data: eu } = useEu();
  const ja = useEntregues();
  const v = useVoz();
  const quem = eu ? eu.primeiro_nome || eu.nome_usual.split(' ')[0] : '';
  // As mais raras primeiro; entre as que faltam, as que estão mais perto
  const feitas = useMemo(() => (lista ?? []).filter((c) => c.feita).sort((a, b) => raridade(a.id) - raridade(b.id)), [lista]);
  const faltam = useMemo(() => { const perto = (c: Conquista) => (c.passo ? c.passo.n / c.passo.de : 0); return (lista ?? []).filter((c) => !c.feita).sort((a, b) => perto(b) - perto(a)); }, [lista]);
  const [aberta, setAberta] = useState<{ itens: Conquista[]; inicio: number; entrega?: boolean; aviso?: string } | null>(null);

  // Primeira visita: entrega a mais rara de todas e guarda as outras. Depois, só o que for novo.
  useEffect(() => {
    if (!lista || !quem || aberta) return;
    const novas = feitas.filter((c) => !ja?.includes(c.id));
    if (!novas.length) { if (!ja) entregar([]); return; }
    setAberta(ja ? { itens: [...novas].reverse(), inicio: 0, entrega: true, aviso: v('conquista nova', 'olha o que você fez') } : { itens: [novas[0]], inicio: 0, entrega: true, aviso: novas.length > 1 ? `a mais rara das suas ${novas.length}` : undefined });
  }, [lista, quem]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lista) return <><TopTitle sub="Você" title="Conquistas" right={<AlbumBotao />} /><Skeleton className="h-96" /></>;
  return (
    <>
      <TopTitle sub="Você" title="Conquistas" right={<AlbumBotao />} />
      <header className="relative isolate mb-10 overflow-hidden rounded-2xl bg-[#12151c] text-white">
        <svg viewBox="-100 -100 200 200" aria-hidden className="spin-slow absolute top-1/2 right-[-80%] -z-10 w-[240%] -translate-y-1/2 opacity-[.05] md:right-[-72%] md:w-[200%]">{Array.from({ length: 16 }, (_, n) => <path key={n} d="M0 0L-9 -100H9Z" fill="#fff" transform={`rotate(${n * 22.5})`} />)}</svg>
        <div className="flex flex-col gap-2 p-6 md:flex-row md:items-center md:justify-between md:gap-10 md:p-10">
          <div className="md:pb-2">
            <p className="flex items-baseline gap-3"><span className="num text-[clamp(5rem,12vw,10rem)]"><CountUp value={feitas.length} /></span><span className="num text-2xl text-white/75 md:text-4xl">de {lista.length}</span></p>
            <p className="mt-5 max-w-xs text-lg leading-7 font-medium text-pretty">{v('Saem sozinhas do seu boletim e das suas aulas, desde o primeiro semestre.', feitas.length ? 'nenhuma dá certificado. todas dão moral' : 'nenhuma ainda. a primeira é só passar em alguma coisa')}</p>
          </div>
          {feitas.length > 0 && (
            <div className="relative mx-auto flex items-center justify-center py-4 md:mx-0">
              {[1, 0, 2].filter((n) => feitas[n]).map((n) => (
                <m.div key={feitas[n].id} initial={{ y: -320, rotate: n === 1 ? -60 : 60 }} animate={{ y: 0, rotate: n === 0 ? 0 : n === 1 ? -9 : 9 }} transition={{ type: 'spring', stiffness: 130, damping: 13, delay: 0.1 + n * 0.12 }}
                  className={cx(n === 0 ? 'z-10 w-[clamp(9.5rem,24vw,19rem)]' : 'w-[clamp(6rem,15vw,12rem)]', n === 1 && '-mr-7 md:-mr-10', n === 2 && '-ml-7 md:-ml-10')}>
                  <Inclina label={`Ver a medalha ${feitas[n].nome}`} onClick={() => setAberta({ itens: feitas, inicio: n })}><Medalha id={feitas[n].id} brilha={n === 0} className="w-full" /></Inclina>
                </m.div>
              ))}
            </div>
          )}
        </div>
      </header>

      {feitas.length > 0 && (
        <ul className="mb-12 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {feitas.map((c, i) => (
            <m.li key={c.id} initial={{ opacity: 0, y: 40, scale: 0.7 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 230, damping: 17, delay: (i % 5) * 0.06 }} className="flex flex-col items-center text-center">
              <Inclina label={`Ver a medalha ${c.nome}`} onClick={() => setAberta({ itens: feitas, inicio: i })} className="w-[min(100%,11rem)]"><Medalha id={c.id} className="w-full" /></Inclina>
              <p className="mt-3 text-lg leading-6 font-semibold tracking-tight text-balance">{c.nome}</p>
              <p className="mt-1 text-sm leading-5 text-on-surface-variant text-balance">{c.onde ?? METAIS[metalDe(c.id)].nome}</p>
            </m.li>
          ))}
        </ul>
      )}

      {faltam.length > 0 && (
        <>
          <SectionHeader title={v('Ainda dá para ganhar', 'ainda te esperando')} />
          <ul className="grid gap-1 overflow-hidden rounded-2xl md:grid-cols-2">
            {faltam.map((c, i) => (
              <li key={c.id}>
                <button type="button" onClick={() => setAberta({ itens: faltam, inicio: i })} className="state flex size-full items-center gap-5 rounded-sm bg-surface-container-low p-4 text-left md:p-5">
                  <Medalha id={c.id} apagada className="w-20 shrink-0 md:w-24" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-6 font-semibold tracking-tight">{c.nome}</span>
                    <span className="mt-0.5 block text-[15px] leading-5 text-on-surface-variant text-pretty">{v(c.como, c.zueira)}</span>
                    {c.passo && c.passo.n > 0 && (
                      <span className="mt-3 flex items-center gap-3">
                        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-container-highest"><m.span initial={{ width: 0 }} whileInView={{ width: `${(c.passo.n / c.passo.de) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: EMPHASIZED }} className="block h-full rounded-full" style={{ background: METAIS[metalDe(c.id)].cor[1] }} /></span>
                        <span className="text-sm font-semibold tabular">{c.passo.n} de {c.passo.de}</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {aberta && <Vitrine {...aberta} quem={quem} onVista={(id) => { if (aberta.entrega) entregar([id]); }} onClose={() => { if (aberta.entrega) entregar(feitas.map((c) => c.id)); setAberta(null); }} />}
    </>
  );
}

/** Inclina a medalha na direção do ponteiro, como quem pega na mão. */
function Inclina({ children, label, onClick, className }: { children: ReactNode; label: string; onClick: () => void; className?: string }) {
  const rotateX = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 }), rotateY = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const mexe = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - r.left) / r.width - 0.5) * 38);
    rotateX.set(((e.clientY - r.top) / r.height - 0.5) * -38);
  };
  return (
    <m.button type="button" aria-label={label} onClick={onClick} onPointerMove={mexe} onPointerLeave={() => { rotateX.set(0); rotateY.set(0); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.94 }}
      style={{ rotateX, rotateY, transformPerspective: 700 }} className={cx('group block w-full cursor-pointer rounded-full', className)}>{children}</m.button>
  );
}

/** O álbum de figurinhas mora aqui, junto das outras coleções; só existe para quem ligou os memes. */
function AlbumBotao() {
  const vibe = useVibe();
  const { vistas } = useAlbum();
  if (!memesOn(vibe)) return null;
  return <Button variant="tonal" icon="style" to="/figurinhas">Figurinhas · {vistas.length} de {Object.keys(MEMES).length}</Button>;
}
