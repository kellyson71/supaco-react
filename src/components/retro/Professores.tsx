// Os professores do ano: cada crachá desce balançando no cordão, com o prêmio ao lado. Se houver mais gente, no fim ficam todos no mural.
import { m } from 'motion/react';
import { BATIDA, ler } from '../../lib/ritmo';
import type { PremioDeProfessor } from '../../lib/professores';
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
  return { solo, temMural: c.itens.length > SOLO, quando: solo.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.titulo, nomeCurto(x.nome), x.medida, fala(x, zueira)) + 0.9) / BATIDA)], [FATO]) };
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
          <m.div initial={{ y: '-110%', rotate: -16 }} animate={{ y: 0, rotate: k % 2 ? 2 : -2 }} transition={{ y: { type: 'spring', stiffness: 95, damping: 17 }, rotate: { type: 'spring', stiffness: 26, damping: 4.2 } }} className="relative mx-auto w-[min(62vw,32dvh)] shrink-0 origin-[50%_-30dvh] pt-[13dvh] md:mr-[6vw] md:w-[min(30vw,52dvh)] md:self-start md:pt-[15dvh]">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-[34%] top-[-40dvh] h-[calc(53dvh+1rem)] w-[32%] md:h-[calc(55dvh+1rem)]"><path d="M8 0 50 100 92 0" fill="none" stroke={corDoCordao(k)} strokeWidth="13" vectorEffect="non-scaling-stroke" /></svg>
            <Cracha x={x} n={k} className="relative" />
          </m.div>
          <div className="mt-auto md:mt-0 md:min-w-0 md:flex-1">
            <Letras s={x.titulo} atraso={em(1)} passo={0.025} className="leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(x.titulo, 13, 7.5)} />
            <m.p {...surge} transition={{ ...golpe, delay: em(2) }} className="mt-3 text-xl leading-7 font-semibold text-balance md:mt-6 md:text-4xl md:leading-[1.15]"><span className="num text-[1.5em] text-[#b3261e]">{x.valor}</span> {x.medida}</m.p>
            <m.p {...surge} transition={{ ...golpe, delay: em(3) }} className="mt-2 text-lg leading-6 font-medium text-balance md:mt-4 md:text-2xl md:leading-9">{fala(x, zueira)}</m.p>
            {x.onde && <m.p {...surge} transition={{ ...golpe, delay: em(3.5) }} className="mt-3 line-clamp-2 text-[15px] leading-5 text-[#6b5646] md:text-lg">{x.onde}</m.p>}
          </div>
        </div>
      )}
      {mural && (
        <div className="absolute inset-0 flex flex-col px-5 pt-24 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-16 md:pt-28 md:pb-12">
          <Letras s={t.titulo} className="text-[min(9.6vw,5.5rem)] leading-[1] font-semibold tracking-[-0.045em]" />
          <m.p {...surge} transition={{ ...golpe, delay: em(1) }} className="mt-2 text-lg leading-6 font-medium md:mt-3 md:text-2xl">{t.depois}</m.p>
          <ul className={cx('mt-5 grid min-h-0 flex-1 content-center gap-2.5 md:mt-8 md:gap-4', c.itens.length > 2 && 'md:grid-cols-2', c.itens.length > 4 && 'lg:grid-cols-3')}>
            {c.itens.map((y, i) => <m.li key={y.id} initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 21, delay: em(0.6) + i * 0.12 }} className="min-h-0"><Ficha x={y} n={i} /></m.li>)}
          </ul>
        </div>
      )}
    </>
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
      <MedalhaDoAno id={x.medalha} valor={x.valor} className="mr-3 w-[52px] shrink-0 self-start md:mr-5 md:w-[72px]" />
      <span aria-hidden className="w-1.5 shrink-0" style={{ background: corDoCordao(n) }} />
    </div>
    {frase && <p className="border-t border-[#eadfce] px-4 py-3 text-[15px] leading-5 md:px-5 md:text-base md:leading-6">{frase}{x.onde && <span className="block text-sm leading-5 text-[#6b5646]">{x.onde}</span>}</p>}
    </div>
  );
}
