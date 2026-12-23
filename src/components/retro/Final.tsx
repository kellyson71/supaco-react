// O fim da retrospectiva: a roleta dos tipos de estudante e o resumo do ano, os dois prontos para compartilhar.
import { inst } from '../../lib/instituicao';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from 'react';
import { m } from 'motion/react';
import { compartilharCartao, compartilharLink } from '../../lib/compartilhar';
import { vezes } from '../../lib/comparacoes';
import { caminhoDoConvite, nomeDoPerfil, PERFIS, TIPOS, type Convite, type Perfil } from '../../lib/perfis';
import type { Resumo, Texto } from '../../lib/retro';
import { SITE_URL } from '../../lib/seo';
import { contarAcao } from '../../lib/uso';
import { tamanho } from '../Cinetico';
import { CORES, Personagem } from '../Personagem';
import { Icon } from '../ui';
import { Chamada, em, FATO, golpe, Letras, PRONTA, surge, useBatida } from './tempo';
import { Assinatura } from './Assinatura';

/** Poucos cartões e sem arrancada: menos de um por segundo, para não cansar a vista. */
const PAROU = 14, ALVO = 5;
const cor = (p: Perfil): CSSProperties => ({ background: CORES[p].fundo, color: CORES[p].tinta });

/** A roleta corre devagar o bastante para dar para ver cada um, e o escolhido abre em tela cheia. */
export function Tipo({ perfil, dia, ano, t, nome, zueira, pausar }: { perfil: Perfil; dia: number | null; ano: number; t: Texto; nome: string; zueira: boolean; pausar: () => void }) {
  const b = useBatida(), p = PERFIS[perfil], v = zueira ? 1 : 0;
  const cartao = useRef<HTMLDivElement>(null);
  const outros = TIPOS.filter((k) => k !== perfil), fita = [...outros.slice(0, ALVO), perfil, ...outros.slice(ALVO)];
  const linhas = [['bolt', 'Superpoder', p.poder[v]], ['warning', 'Ponto fraco', p.fraco[v]], ['forum', 'Frase clássica', p.frase[v]]];
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && b < PAROU + 2 && <Roleta fita={fita} alvo={ALVO} dia={dia} />}
      {b >= PAROU && (
        <m.div initial={b === PRONTA ? false : { clipPath: 'inset(24% 34% 24% 34% round 40px)' }} animate={{ clipPath: 'inset(0% 0% 0% 0% round 0px)' }} transition={{ duration: 0.6, ease: [0.6, 0, 0.1, 1] }} style={cor(perfil)} className="absolute inset-0 overflow-hidden">
          <div className="flex h-full flex-col px-6 pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:flex-row-reverse md:items-center md:gap-10 md:px-16 md:pt-20 md:pb-10">
            <m.div initial={{ scale: 0.55 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 12 }} className="mx-auto flex min-h-0 w-full flex-1 items-center justify-center md:h-full md:w-[42%] md:flex-none"><Personagem tipo={perfil} className="h-full max-h-[34rem] w-full" /></m.div>
            <div className="min-w-0 md:flex-1">
              <m.p {...surge} className="text-lg font-semibold md:text-2xl">{t.antes}</m.p>
              <Letras s={t.titulo} atraso={0.15} className="mt-1 leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(t.titulo, 12, 7)} />
              <m.p initial={false} animate={b >= 16 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-3 max-w-[34rem] text-lg leading-6 font-medium text-pretty md:mt-5 md:text-2xl md:leading-8">{t.depois}</m.p>
              <dl className="mt-4 grid gap-1.5 md:mt-7 md:gap-2.5">
                {linhas.map(([icone, k, x], n) => (
                  <m.div key={k} initial={false} animate={b >= 21 + n * 2 ? { x: 0, opacity: 1 } : { x: -30, opacity: 0 }} transition={golpe} className="flex items-baseline gap-2.5 md:gap-3">
                    <Icon name={icone} size={20} fill className="translate-y-1" /><dt className="shrink-0 text-sm font-semibold md:text-lg">{k}</dt><dd className="text-sm leading-5 font-medium text-pretty md:text-lg md:leading-6">{x}</dd>
                  </m.div>
                ))}
              </dl>
              <m.div initial={false} animate={b >= 28 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-4 flex items-center gap-3 md:mt-6">
                <span style={cor(p.par)} className="size-14 shrink-0 overflow-hidden rounded-2xl md:size-20"><Personagem tipo={p.par} className="size-full" /></span>
                <p className="text-sm leading-5 md:text-lg md:leading-6"><b className="font-semibold">Combina com {PERFIS[p.par].nome}.</b> {p.porque[v]}</p>
              </m.div>
              <m.div initial={false} animate={b >= 30 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} inert={b < 30} className="mt-4 md:mt-7">
                <Mandar cartao={cartao} arquivo={`supaco-${ano}-${perfil}.png`} convite={{ ano, perfil, dia, nome }} style={{ background: CORES[perfil].tinta, color: CORES[perfil].fundo }} aoTocar={pausar} />
              </m.div>
            </div>
          </div>
        </m.div>
      )}
      {b >= PAROU && <div aria-hidden className="fixed top-0 left-[300vw]"><CartaoTipo ref={cartao} perfil={perfil} dia={dia} ano={ano} frase={t.depois} poder={p.poder[v]} fraco={p.fraco[v]} /></div>}
    </>
  );
}

function Roleta({ fita, alvo, dia }: { fita: Perfil[]; alvo: number; dia: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const a = ref.current!.animate([{ transform: 'translateX(0)' }, { transform: `translateX(calc(var(--w) * ${-alvo}))` }], { duration: em(PAROU - FATO - 1) * 1000, easing: 'cubic-bezier(.35,.4,.45,1)', fill: 'both' });
    return () => a.cancel();
  }, [alvo]);
  return (
    <m.div aria-hidden initial={{ y: '60vh' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 150, damping: 22 }} className="absolute inset-0 flex items-center [--w:min(64vw,40dvh)]">
      <div ref={ref} className="flex shrink-0" style={{ marginLeft: 'calc(50vw - var(--w) / 2)' }}>
        {fita.map((k, n) => (
          <div key={n} className="w-(--w) shrink-0 px-[calc(var(--w)*.03)]">
            <div style={cor(k)} className="flex aspect-[4/5] flex-col items-center justify-between rounded-[28px] p-[calc(var(--w)*.06)] text-center">
              <Personagem tipo={k} className="min-h-0 w-full flex-1" /><p className="text-[calc(var(--w)*.085)] leading-[1.05] font-semibold tracking-[-0.03em]">{nomeDoPerfil(k, dia)}</p>
            </div>
          </div>
        ))}
      </div>
      <span className="absolute top-[calc(50%-var(--w)*.76)] left-1/2 size-8 -translate-x-1/2 rotate-45 rounded-md bg-current" />
    </m.div>
  );
}

/** Os dois jeitos de compartilhar: a imagem (com o link na legenda) e só o link, que abre com a prévia do tipo. */
export function Mandar({ cartao, arquivo, convite, style, aoTocar, frase: dita }: { cartao: RefObject<HTMLDivElement | null>; arquivo: string; convite: Convite; style: CSSProperties; aoTocar?: () => void; frase?: string }) {
  const [estado, setEstado] = useState<'' | 'indo' | 'salva' | 'copiado' | 'erro'>('');
  const url = SITE_URL + caminhoDoConvite(convite), frase = dita ?? `Na minha retrospectiva de ${convite.ano} deu ${nomeDoPerfil(convite.perfil, convite.dia)}. E você?`;
  const mandar = async (oque: 'imagem' | 'link') => {
    if (estado === 'indo') return;
    aoTocar?.();
    contarAcao(oque === 'imagem' ? 'retro-enviada' : 'retro-link');
    if (oque === 'imagem') setEstado('indo');
    try {
      const r = oque === 'link' ? await compartilharLink(url, frase) : await compartilharCartao(cartao.current!, arquivo, `${frase} ${url}`);
      setEstado(r === 'enviada' ? '' : r);
    } catch { setEstado('erro'); }
  };
  return (
    <div onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap gap-2 md:gap-2.5">
        <button type="button" onClick={() => void mandar('imagem')} style={style} className="state inline-flex h-12 items-center gap-1.5 rounded-full max-[375px]:gap-1 max-[375px]:text-sm px-3.5 text-[15px] font-semibold max-[375px]:px-3 md:h-14 md:gap-2 md:px-7 md:text-base"><Icon name={estado === 'indo' ? 'progress_activity' : 'image'} size={22} />{estado === 'indo' ? 'Gerando' : 'Mandar imagem'}</button>
        <button type="button" onClick={() => void mandar('link')} className="state inline-flex h-12 items-center gap-1.5 rounded-full max-[375px]:gap-1 max-[375px]:text-sm border-2 border-current px-3.5 text-[15px] font-semibold max-[375px]:px-3 md:h-14 md:gap-2 md:px-7 md:text-base"><Icon name="link" size={22} />Mandar link</button>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm font-medium">{estado === 'salva' ? 'Imagem salva' : estado === 'copiado' ? 'Link copiado' : estado === 'erro' ? 'Não deu certo. Tente de novo.' : ''}</p>
    </div>
  );
}

/** Cartão de 40 por 50, com tudo medido em `em`: a imagem sai igual em qualquer tela. */
export const Cartao = ({ ref, perfil, fonte, children }: { ref: Ref<HTMLDivElement>; perfil: Perfil; fonte: string; children: ReactNode }) => (
  <div style={{ fontSize: fonte }}><div ref={ref} style={cor(perfil)} className="relative flex h-[50em] w-[40em] flex-col overflow-hidden">{children}</div></div>
);

export function CartaoTipo({ ref, fonte = '9px', perfil, dia, ano, frase, poder, fraco }: { ref: Ref<HTMLDivElement>; fonte?: string; perfil: Perfil; dia: number | null; ano: number; frase: string; poder: string; fraco: string }) {
  const titulo = nomeDoPerfil(perfil, dia);
  return (
    <Cartao ref={ref} perfil={perfil} fonte={fonte}>
      <div className="flex h-full flex-col p-[2.4em] pt-[1.6em] pb-[1.8em]">
        <Personagem tipo={perfil} className="mx-auto min-h-0 w-[26em] flex-1" />
        <p className="leading-[0.95] font-semibold tracking-[-0.045em]"><span style={{ fontSize: `${Math.min(6, 62 / Math.max(...titulo.split(' ').map((w) => w.length), titulo.length / 2)).toFixed(2)}em` }}>{titulo}</span></p>
        <p className="mt-[0.5em] text-[2.2em] leading-[1.15] font-semibold text-balance">{frase}</p>
        <div className="mt-[1.6em] grid grid-cols-2 gap-[1.4em] border-t-[0.2em] border-current pt-[1.2em]">
          {[['Superpoder', poder], ['Ponto fraco', fraco]].map(([k, x]) => <div key={k}><p className="text-[1.5em] font-semibold">{k}</p><p className="mt-[0.1em] text-[1.75em] leading-[1.15] font-medium">{x}</p></div>)}
        </div>
        <Assinatura ano={ano} className="mt-[1.3em]" />
      </div>
    </Cartao>
  );
}

/** O resumo do ano: personagem, as mais assistidas, os assuntos e as horas. Só entra o que dá gosto de mostrar. */
function CartaoAno({ ref, r, nome }: { ref: Ref<HTMLDivElement>; r: Resumo; nome: string }) {
  const c = CORES[r.perfil], titulo = nomeDoPerfil(r.perfil, r.dia);
  const listas: [string, string[]][] = [['Mais assistidas', r.materias], ...(r.assuntos.length >= 3 ? [['Assuntos do ano', r.assuntos] as [string, string[]]] : [])];
  return (
    <Cartao ref={ref} perfil={r.perfil} fonte="calc(var(--f) / 50)">
      <p aria-hidden className="num absolute -top-[0.06em] -left-[0.04em] text-[12em] opacity-15">{r.ano}</p>
      <div className="relative flex h-[15.4em] items-end justify-between px-[2.4em]">
        <div className="min-w-0 flex-1 pb-[0.4em]"><p className="text-[1.6em] font-semibold">{nome} {inst.em}</p><p className="mt-[0.2em] leading-[0.96] font-semibold tracking-[-0.04em]"><span style={{ fontSize: titulo.length > 20 ? '3em' : '3.6em' }}>{titulo}</span></p></div>
        <Personagem tipo={r.perfil} className="-mr-[1em] h-[16em] w-[16em] shrink-0" />
      </div>
      <div className="relative mt-[1.3em] grid gap-[1.6em] px-[2.4em]" style={{ gridTemplateColumns: listas.length > 1 ? '1.35fr 1fr' : '1fr' }}>
        {listas.map(([k, l]) => (
          <div key={k} className="min-w-0"><p className="text-[1.35em] font-semibold">{k}</p>
            <ol className="mt-[0.5em]">{l.map((x, n) => <li key={x} className="flex items-baseline gap-[0.55em] text-[1.28em] leading-[1.6] font-semibold"><span className="num w-[0.8em] shrink-0 text-[0.92em]">{n + 1}</span><span className="truncate">{x}</span></li>)}</ol>
          </div>
        ))}
      </div>
      <div className="relative mt-auto -mb-[0.1em] px-[2.4em] pt-[1.5em] pb-[1.7em]" style={{ background: c.tinta, color: c.fundo }}>
        <div className="flex items-end justify-between gap-[1.2em]">
          <div className="shrink-0"><p className="num text-[5.4em]">{r.aulas}</p><p className="mt-[0.35em] text-[1.35em] font-semibold">aulas assistidas</p></div>
          {r.destaques.map((d) => <div key={d.nome} className="max-w-[9em]"><p className="num text-[3em]">{d.valor}</p><p className="mt-[0.35em] text-[1.25em] leading-[1.15] font-semibold">{d.nome}</p></div>)}
        </div>
        {r.comparacao && <p className="mt-[0.9em] text-[1.4em] leading-[1.25] font-medium">Nesse tempo, {r.comparacao.antes} {r.comparacao.nome} <span className="whitespace-nowrap">{vezes(r.comparacao.vezes)}.</span></p>}
        <Assinatura ano={r.ano} className="mt-[1.1em]" />
      </div>
    </Cartao>
  );
}

export function Fim({ r, t, nome, aoVerTipos }: { r: Resumo; t: Texto; nome: string; aoVerTipos: () => void }) {
  const cartao = useRef<HTMLDivElement>(null);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 overflow-y-auto px-6 pt-24 pb-5 md:flex-row md:gap-20 md:px-16 md:pt-16">
      <m.div initial={{ y: '110vh', rotate: 24 }} animate={{ y: 0, rotate: -2 }} transition={{ type: 'spring', stiffness: 90, damping: 15 }} className="shrink-0 overflow-hidden rounded-[22px] [--f:min(52dvh,calc((100vw-3rem)*1.25))] md:[--f:min(80dvh,46rem,56vw)] shadow-[0_8px_40px_rgb(0_0_0/.28)]"><CartaoAno ref={cartao} r={r} nome={nome} /></m.div>
      <div className="w-full max-w-md">
        <Letras s={t.titulo} atraso={em(1)} className="text-3xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance md:text-6xl" />
        <p className="mt-2 text-base leading-6 font-medium text-pretty md:mt-5 md:text-2xl md:leading-8">{t.depois}</p>
        <div className="mt-4 md:mt-8"><Mandar cartao={cartao} arquivo={`supaco-${r.ano}.png`} convite={{ ano: r.ano, perfil: r.perfil, dia: r.dia, nome }} style={{ background: 'var(--md-on-primary)', color: 'var(--md-primary)' }} /></div>
        <p className="mt-1 text-xs leading-5 md:text-sm">O link leva só o primeiro nome, o ano e o tipo.</p>
        <button type="button" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={aoVerTipos} className="mt-1 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold underline decoration-1 underline-offset-4 md:text-base">Ver todos os tipos de aluno</button>
      </div>
    </div>
  );
}
