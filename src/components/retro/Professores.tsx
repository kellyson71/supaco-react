// Os professores do ano: cada crachá desce balançando no cordão, com o prêmio ao lado. Se houver mais gente, no fim ficam todos no mural.
import { m } from 'motion/react';
import { BATIDA, ler } from '../../lib/ritmo';
import type { Ponto, PremioDeProfessor } from '../../lib/professores';
import type { Cena, Texto } from '../../lib/retro';
import { tamanho } from '../Cinetico';
import { corDoCordao, Cracha, FotoDoProfessor, nomeCurto } from '../Cracha';
import { MedalhaDoAno } from '../Trofeu';
import { cx } from '../ui';
import { Chamada, em, FATO, golpe, Letras, PRONTA, surge, useBatida } from './tempo';

type Professores = Extract<Cena, { tipo: 'professores' }>;
const SOLO = 3;
const fala = (x: PremioDeProfessor, zueira: boolean) => (zueira ? x.zueira : x.serio);
/** Quem tem a tela só para si e em que batida entra; a última é a do mural. */
export function chamadaDosProfessores(c: Professores, zueira: boolean) {
  const solo = c.itens.slice(0, SOLO);
  return { solo, temMural: c.itens.length > SOLO, quando: solo.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.titulo, nomeCurto(x.nome), x.medida, fala(x, zueira)) + (x.linha ? 2.2 : 0.9)) / BATIDA)], [FATO]) };
}

export function Professores({ c, t, zueira }: { c: Professores; t: Texto; zueira: boolean }) {
  const b = useBatida(), { solo, temMural, quando } = chamadaDosProfessores(c, zueira);
  // Sem ninguém novo para mostrar, o mural só repetiria: o último crachá fica até o fim
  const mural = (temMural || b === PRONTA) && b >= quando[solo.length];
  const k = solo.findIndex((_, i) => b >= quando[i] && (b < quando[i + 1] || (!mural && !temMural && i === solo.length - 1))), x = solo[k];
  return (
    <>
      <Chamada s={t.antes} />
      {x && (
        <div key={k} className="absolute inset-0 flex flex-col px-6 pb-[max(2rem,env(safe-area-inset-bottom))] md:flex-row-reverse md:items-center md:gap-16 md:px-16 md:pb-0">
          {/* O cordão vem do alto da tela, e o balanço gira em torno dele */}
          <m.div initial={{ y: '-110%', rotate: -16 }} animate={{ y: 0, rotate: k % 2 ? 2 : -2 }} transition={{ y: { type: 'spring', stiffness: 95, damping: 17 }, rotate: { type: 'spring', stiffness: 26, damping: 4.2 } }} className={cx('relative mx-auto shrink-0 origin-[50%_-30dvh] pt-[13dvh] md:mr-[6vw] md:w-[min(30vw,52dvh)] md:self-start md:pt-[15dvh]', x.linha ? 'w-[min(46vw,24dvh)] max-md:[@media(max-height:720px)]:w-[20dvh]' : 'w-[min(62vw,32dvh)]')}>
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-[34%] top-[-40dvh] h-[calc(53dvh+1rem)] w-[32%] md:h-[calc(55dvh+1rem)]"><path d="M8 0 50 100 92 0" fill="none" stroke={corDoCordao(k)} strokeWidth="13" vectorEffect="non-scaling-stroke" /></svg>
            <Cracha x={x} n={k} className="relative" />
          </m.div>
          <div className="mt-auto md:mt-0 md:min-w-0 md:flex-1">
            <Letras s={x.titulo} atraso={em(1)} passo={0.025} className="leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(x.titulo, 13, 7.5)} />
            <m.p {...surge} transition={{ ...golpe, delay: em(2) }} className="mt-3 text-xl leading-7 font-semibold text-balance md:mt-6 md:text-4xl md:leading-[1.15]"><span className="num text-[1.5em] text-[#b3261e]">{x.valor}</span> {x.medida}</m.p>
            {x.linha && <LinhaDoDiario pontos={x.linha} atraso={em(2.4)} className="mt-4 md:mt-8 md:max-w-[44rem]" />}
            <m.p {...surge} transition={{ ...golpe, delay: em(3) }} className="mt-2 text-lg leading-6 font-medium text-balance md:mt-4 md:text-2xl md:leading-9">{fala(x, zueira)}</m.p>
            {x.onde && <m.p {...surge} transition={{ ...golpe, delay: em(3.5) }} className="mt-3 line-clamp-2 max-md:[@media(max-height:720px)]:hidden text-[15px] leading-5 text-[#6b5646] md:text-lg">{x.onde}</m.p>}
          </div>
        </div>
      )}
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

/** Em cima, o dia de cada aula; embaixo, o dia em que ela entrou no diário. Em dia, a linha desce reta; o resto se vê pela inclinação. */
export function LinhaDoDiario({ pontos, atraso = 0, className }: { pontos: Ponto[]; atraso?: number; className?: string }) {
  const pronta = useBatida() === PRONTA, x = (v: number) => 2 + v * 96;
  const d = (l: Ponto[], f: (p: Ponto) => string) => l.map(f).join('');
  const risco = (p: Ponto) => `M${x(p.aula)} 0V8L${x(p.diario)} 92V100`, fortes = pontos.filter((p) => p.forte), resto = pontos.filter((p) => !p.forte);
  const linha = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <figure className={cx('text-sm leading-5 font-medium text-[#6b5646] md:text-base', className)}>
      <figcaption className="sr-only">Quando cada aula aconteceu e quando entrou no diário</figcaption>
      <p aria-hidden>dia da aula</p>
      <m.svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" initial={pronta ? false : { clipPath: 'inset(-8% -2% 100% -2%)' }} animate={{ clipPath: 'inset(-8% -2% -8% -2%)' }} transition={{ duration: em(2.4), delay: atraso, ease: [0.4, 0, 0.2, 1] }} className="my-1.5 block h-[9.5dvh] w-full overflow-visible md:h-[15dvh]">
        <path d={d(resto, risco)} {...linha} stroke="#2b1d16" strokeOpacity=".22" strokeWidth="2" />
        <path d={d(fortes, risco)} {...linha} stroke="#d8432f" strokeWidth={fortes.length > 6 ? 2 : 3} />
        <path d={d(resto, (p) => `M${x(p.aula)} 0h0M${x(p.diario)} 100h0`)} {...linha} stroke="#b9a88f" strokeWidth="7" />
        <path d={d(fortes, (p) => `M${x(p.aula)} 0h0M${x(p.diario)} 100h0`)} {...linha} stroke="#d8432f" strokeWidth="10" />
      </m.svg>
      <p aria-hidden>dia em que entrou no diário</p>
    </figure>
  );
}

/** Uma linha do mural, usada também na página: foto, prêmio, motivo e de quem é. */
export function Ficha({ x, n, frase }: { x: PremioDeProfessor; n: number; frase?: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[22px] bg-white text-[#2b1d16]"><div className="flex flex-1 items-stretch">
      <FotoDoProfessor src={x.foto} className="min-h-[5.5rem] w-[5.5rem] shrink-0 md:w-32" />
      <div className="min-w-0 flex-1 self-center px-3.5 py-2.5 md:px-5 md:py-4">
        <p className="truncate text-sm leading-5 font-medium text-[#6b5646] md:text-base">{nomeCurto(x.nome)}</p>
        <p className="text-lg leading-[1.12] font-semibold tracking-tight text-balance md:text-2xl">{x.titulo}</p>
        <p className="mt-0.5 text-[15px] leading-5 md:text-lg md:leading-6"><b className="font-bold text-[#b3261e]">{x.valor}</b> {x.medida}</p>
      </div>
      <MedalhaDoAno id={x.medalha} icone={x.icone} valor={x.valor} className="mr-3 w-[52px] shrink-0 self-start md:mr-5 md:w-[72px]" />
      <span aria-hidden className="w-1.5 shrink-0" style={{ background: corDoCordao(n) }} />
    </div>
    {frase && <p className="border-t border-[#eadfce] px-4 py-3 text-[15px] leading-5 md:px-5 md:text-base md:leading-6">{frase}{x.onde && <span className="block text-sm leading-5 text-[#6b5646]">{x.onde}</span>}</p>}
    {frase && x.linha && <LinhaDoDiario pontos={x.linha} className="px-4 pb-3 md:px-5" />}
    {frase && x.tambem.length > 0 && <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[#eadfce] px-4 py-3 text-[15px] leading-5 md:px-5">{x.tambem.map((y) => <li key={y.titulo}>{y.titulo}: <b className="font-bold text-[#b3261e]">{y.valor}</b> {y.medida}</li>)}</ul>}
    </div>
  );
}
