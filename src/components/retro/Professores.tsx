// Os professores do ano: cada crachá desce de costas pelo cordão, vira, ganha a medalha e é puxado de volta. Se houver mais gente, no fim ficam todos no mural.
import { AnimatePresence, m } from 'motion/react';
import { BATIDA, ler } from '../../lib/ritmo';
import type { Ponto, PremioDeProfessor } from '../../lib/professores';
import type { Cena, Texto } from '../../lib/retro';
import { tamanho } from '../Cinetico';
import { corDoCordao, Cracha, FotoDoProfessor, nomeCurto } from '../Cracha';
import { MedalhaDoAno } from '../Trofeu';
import { cx } from '../ui';
import { Chamada, Conta, em, FATO, golpe, Letras, PRONTA, surge, useBatida } from './tempo';

type Professores = Extract<Cena, { tipo: 'professores' }>;
const SOLO = 3;
export const fala = (x: PremioDeProfessor, zueira: boolean) => (zueira ? x.zueira : x.serio);
/** Quem tem a tela só para si e em que batida entra; a última é a do mural. */
export function chamadaDosProfessores(c: Professores, zueira: boolean) {
  const solo = c.itens.slice(0, SOLO);
  return { solo, temMural: c.itens.length > SOLO, quando: solo.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.titulo, nomeCurto(x.nome), x.medida, fala(x, zueira)) + (x.linha ? 2.3 : 1.8)) / BATIDA)], [FATO]) };
}

export function Professores({ c, t, zueira }: { c: Professores; t: Texto; zueira: boolean }) {
  const b = useBatida(), { solo, temMural, quando } = chamadaDosProfessores(c, zueira);
  // Sem ninguém novo para mostrar, o mural só repetiria: o último crachá fica até o fim
  const mural = (temMural || b === PRONTA) && b >= quando[solo.length];
  const k = solo.findIndex((_, i) => b >= quando[i] && (b < quando[i + 1] || (!mural && !temMural && i === solo.length - 1))), x = solo[k];
  return (
    <>
      <Chamada s={t.antes} />
      <AnimatePresence mode="wait">
        {x && (
          <m.div key={x.id} exit={{ opacity: 1, transition: { duration: 0.32 } }} className="absolute inset-0 flex flex-col px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:flex-row-reverse md:items-center md:gap-16 md:px-16 md:pb-0">
            {/* O cordão vem do alto da tela, e o balanço gira em torno dele */}
            <m.div initial={{ y: '-115%', rotate: k % 2 ? 13 : -13 }} animate={{ y: 0, rotate: k % 2 ? 1.5 : -1.5 }} exit={{ y: '-125%', transition: { duration: 0.32, ease: [0.6, 0, 0.9, 0.4] } }} transition={{ y: { type: 'spring', stiffness: 100, damping: 20, delay: 0.35 }, rotate: { type: 'spring', stiffness: 24, damping: 3.4, delay: 0.35 } }} className="relative mx-auto w-[min(60vw,29dvh)] max-md:[@media(max-height:720px)]:w-[24dvh] shrink-0 origin-[50%_-30dvh] pt-[13dvh] md:mr-[7vw] md:w-[min(24vw,40dvh)] md:self-start md:pt-[17dvh]">
              <Cordao cor={corDoCordao(k)} />
              <Cracha x={x} n={k} vira={em(2.2)} className="relative" />
            </m.div>
            <m.div exit={{ opacity: 0, y: -24, transition: { duration: 0.22 } }} className="mt-auto md:mt-0 md:min-w-0 md:flex-1">
              <Letras s={x.titulo} atraso={em(2.6)} passo={0.03} className="leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(x.titulo, 14, 8)} />
              <m.p {...surge} transition={{ ...golpe, delay: em(3.2) }} className="mt-2.5 text-[1.4rem] leading-8 font-semibold text-balance md:mt-6 md:text-4xl md:leading-[1.15]"><Valor v={x.valor} atraso={em(3.2)} /> {x.medida}</m.p>
              {x.linha && <LinhaDoDiario pontos={x.linha} atraso={em(3.7)} className="mt-4 text-sm leading-5 md:mt-8 md:max-w-[44rem] md:text-base" />}
              <m.p {...surge} transition={{ ...golpe, delay: em(x.linha ? 5.4 : 4.1) }} className="mt-3 text-lg leading-6 font-medium text-balance md:mt-6 md:text-2xl md:leading-9">{fala(x, zueira)}</m.p>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
      {mural && (
        <div className="absolute inset-0 flex flex-col px-5 pt-24 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-16 md:pt-28 md:pb-12">
          <Letras s={t.titulo} className="text-[min(9.6vw,5.5rem)] leading-[1] font-semibold tracking-[-0.045em]" />
          <m.p {...surge} transition={{ ...golpe, delay: em(1) }} className="mt-2 text-lg leading-6 font-medium text-balance md:mt-3 md:text-2xl">{t.depois}</m.p>
          <ul className={cx('mt-5 grid min-h-0 flex-1 content-center gap-2.5 md:mt-8 md:gap-4', temMural && b !== PRONTA ? 'max-md:[@media(max-height:720px)]:[&>li:nth-child(-n+3)]:hidden' : 'max-md:[@media(max-height:720px)]:[&>li:nth-child(n+4)]:hidden', c.itens.length > 2 && 'md:grid-cols-2', c.itens.length > 4 && 'lg:grid-cols-3')}>
            {c.itens.map((y, i) => <m.li key={y.id} initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 21, delay: em(0.6) + i * 0.12 }} className="min-h-0"><Ficha x={y} n={i} /></m.li>)}
          </ul>
        </div>
      )}
    </>
  );
}

/** As duas pontas da fita, que se encontram na presilha. */
const Cordao = ({ cor }: { cor: string }) => (
  <span aria-hidden className="absolute inset-x-[34%] top-[-40dvh] h-[calc(53dvh+0.9rem)] md:h-[calc(57dvh+1.2rem)]">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full"><path d="M8 0 50 97 92 0" fill="none" stroke={cor} strokeWidth="13" vectorEffect="non-scaling-stroke" /></svg>
    <span className="absolute bottom-0 left-1/2 z-10 h-7 w-3 -translate-x-1/2 rounded-[4px] bg-gradient-to-r from-[#8f949b] via-[#e9ecef] to-[#8f949b] md:h-9 md:w-4" />
  </span>
);

/** O número conta; o que vem colado nele ("94+", "62/80") fica parado. */
function Valor({ v, atraso }: { v: string; atraso: number }) {
  const [, n, resto] = v.match(/^(\d+)(.*)$/) ?? [];
  return <span className="num text-[1.6em] text-[#b3261e]">{n ? <><span className="sr-only">{v}</span><span aria-hidden><Conta ate={Number(n)} batidas={2} atraso={atraso} />{resto}</span></> : v}</span>;
}

/** Em cima, o dia de cada aula; embaixo, o dia em que ela entrou no diário. Em dia, a linha desce reta; o resto se vê pela inclinação. */
export function LinhaDoDiario({ pontos, atraso = 0, className, altura = 'h-[9dvh] md:h-[14dvh]' }: { pontos: Ponto[]; atraso?: number; className?: string; altura?: string }) {
  const pronta = useBatida() === PRONTA, x = (v: number) => 2 + v * 96;
  const d = (l: Ponto[], f: (p: Ponto) => string) => l.map(f).join('');
  const risco = (p: Ponto) => `M${x(p.aula)} 0V8L${x(p.diario)} 92V100`, fortes = pontos.filter((p) => p.forte), resto = pontos.filter((p) => !p.forte);
  const linha = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const tela = { viewBox: '0 0 100 100', preserveAspectRatio: 'none', className: 'absolute inset-0 h-full w-full overflow-visible' } as const;
  // Primeiro o semestre inteiro, da esquerda para a direita; depois, as aulas do prêmio caem no diário
  const abre = (de: string, delay: number, duration: number) => ({ initial: pronta ? false as const : { clipPath: de }, animate: { clipPath: 'inset(-10% -3% -10% -3%)' }, transition: { delay, duration, ease: [0.45, 0, 0.2, 1] as const } });
  const some = { initial: pronta ? false as const : { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: atraso, duration: 0.3 } };
  return (
    <figure className={cx('font-medium text-[#6b5646]', className ?? 'text-sm leading-5')}>
      <figcaption className="sr-only">Quando cada aula aconteceu e quando entrou no diário</figcaption>
      <m.p aria-hidden {...some}>dia da aula</m.p>
      <div aria-hidden className={cx('relative my-1.5 w-full', altura)}>
        <m.svg {...tela} {...abre('inset(-10% 103% -10% -3%)', atraso, em(1.2))}><path d={d(resto, risco)} {...linha} stroke="#2b1d16" strokeOpacity=".2" strokeWidth="2" /></m.svg>
        <m.svg {...tela} {...abre('inset(-10% -3% 110% -3%)', atraso + em(1), em(1.6))}>
          <path d={d(fortes, risco)} {...linha} stroke="#d8432f" strokeWidth={fortes.length > 6 ? 2 : 3} />
          <path d={d(fortes, (p) => `M${x(p.aula)} 0h0M${x(p.diario)} 100h0`)} {...linha} stroke="#d8432f" strokeWidth="9" />
        </m.svg>
      </div>
      <m.p aria-hidden {...some}>dia em que foi lançada</m.p>
    </figure>
  );
}

/** Uma linha do mural, usada também na página: foto, prêmio, motivo e de quem é. */
export function Ficha({ x, n, frase }: { x: PremioDeProfessor; n: number; frase?: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[22px] bg-white text-[#2b1d16]"><div className="flex flex-1 items-stretch">
      <FotoDoProfessor src={x.foto} className="my-3 ml-3 w-[60px] shrink-0 self-center rounded-lg md:my-4 md:ml-4 md:w-[84px]" />
      <div className="min-w-0 flex-1 self-center px-3.5 py-2.5 md:px-5 md:py-4">
        <p className="truncate text-sm leading-5 font-medium text-[#6b5646] md:text-base">{nomeCurto(x.nome)}</p>
        <p className="text-lg leading-[1.12] font-semibold tracking-tight text-balance md:text-2xl">{x.titulo}</p>
        <p className="mt-0.5 text-[15px] leading-5 md:text-lg md:leading-6"><b className="font-bold text-[#b3261e]">{x.valor}</b> {x.medida}</p>
      </div>
      <MedalhaDoAno id={x.medalha} icone={x.icone} valor={x.valor} className="mr-3 w-[52px] shrink-0 self-start md:mr-5 md:w-[72px]" />
      <span aria-hidden className="w-1.5 shrink-0" style={{ background: corDoCordao(n) }} />
    </div>
    {frase && <p className="border-t border-[#eadfce] px-4 py-3 text-[15px] leading-5 md:px-5 md:text-base md:leading-6">{frase}{x.onde && <span className="block text-sm leading-5 text-[#6b5646]">{x.onde}</span>}</p>}
    {frase && x.linha && <LinhaDoDiario pontos={x.linha} className="px-4 pb-3 text-sm leading-5 md:px-5 md:text-base" />}
    {frase && x.tambem.length > 0 && <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[#eadfce] px-4 py-3 text-[15px] leading-5 md:px-5">{x.tambem.map((y) => <li key={y.titulo}>{y.titulo}: <b className="font-bold text-[#b3261e]">{y.valor}</b> {y.medida}</li>)}</ul>}
    </div>
  );
}
