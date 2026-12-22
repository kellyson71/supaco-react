// Os dois jeitos de manter as notas do SIGAA em dia, em cena: no favorito é a pessoa que clica; na extensão acontece sozinho.
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { cx, Icon } from './ui';
import { Cursor } from './SigaaDesenhos';

const sempre = (duration: number, times: number[]) => ({ duration, times, repeat: Infinity, ease: 'easeInOut' as const });

/** O cartão de nota das duas cenas. `valores` trocam nos tempos dados; parado, fica cinza. */
function Nota({ valores, className }: { valores: ReactNode; className?: string }) {
  return (
    <span className={cx('absolute flex h-[76px] w-[168px] items-end justify-between rounded-[20px] bg-[#e7e6df] p-3.5 text-[#3b3d38] shadow-[0_10px_24px_rgb(0_0_0/0.25)]', className)}>
      <span className="self-start text-sm font-semibold">Cálculo II</span>{valores}
    </span>
  );
}

/** Favorito: o cursor vai até o botão da barra, clica, e só então a nota muda. */
function CenaClique() {
  const t = sempre(4.2, [0, 0.3, 0.38, 0.46, 0.9, 1]);
  return <>
    <span className="absolute inset-x-5 top-5 flex h-11 items-center gap-2 rounded-xl bg-[#dfe7f5] px-2.5">
      <m.span className="flex h-7 items-center gap-1 rounded-lg bg-[#1b6b3a] px-2.5 text-xs font-semibold whitespace-nowrap text-white" animate={{ scale: [1, 1, 0.88, 1, 1, 1] }} transition={t}><Icon name="bookmark_add" size={15} fill />Levar ao Supaco</m.span>
      <i className="h-2 w-10 rounded-full bg-[#aab6cb]" /><i className="h-2 w-8 rounded-full bg-[#aab6cb]" />
    </span>
    <Nota className="bottom-5 left-1/2 -translate-x-1/2" valores={<b className="num text-[30px]">5,5</b>} />
    <m.span className="absolute bottom-5 left-1/2 -ml-[84px]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 1, 1, 0], scale: [0.9, 0.9, 0.9, 1.06, 1, 1] }} transition={t}>
      <span className="relative block h-[76px] w-[168px]"><Nota className="inset-0 !bg-[#b7f397] !text-[#0b2a12]" valores={<b className="num text-[30px]">8,2</b>} /></span>
    </m.span>
    <m.span className="absolute top-9 left-[92px]" initial={{ x: 150, y: 110 }} animate={{ x: [150, 0, 0, 0, 60, 150], y: [110, 0, 0, 0, 60, 110], scale: [1, 1, 0.8, 1, 1, 1] }} transition={t}><Cursor /></m.span>
  </>;
}

const DIAS = ['seg', 'ter', 'qua'], VALORES = ['5,5', '7,1', '8,2'];
/** Extensão: os dias passam e a nota muda sem ninguém clicar. */
function CenaSozinho() {
  const D = 5.4;
  return <>
    <span className="absolute inset-x-5 top-5 flex justify-center gap-2">
      {DIAS.map((d, i) => (
        <span key={d} className="relative grid h-11 w-16 place-items-center overflow-hidden rounded-xl bg-current/12 text-sm font-semibold">
          <m.span className="absolute inset-0 grid place-items-center bg-[#b7f397] text-[#0b2a12]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0] }} transition={sempre(D, [0, 0.08 + i * 0.26, 0.13 + i * 0.26, 0.94, 1])}><Icon name="check" size={22} weight={700} /></m.span>{d}
        </span>
      ))}
    </span>
    <span className="absolute bottom-5 left-1/2 ml-[-122px] flex items-center gap-3">
      <span className="relative grid size-16 place-items-center rounded-[20px] bg-[#b7f397] text-[#0b2a12]"><Icon name="extension" size={34} fill />
        <m.span className="absolute -top-2.5 -right-2.5 grid size-8 place-items-center rounded-full bg-[#0b2a12] text-[#b7f397]" animate={{ rotate: -360 }} transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}><Icon name="sync" size={20} weight={700} /></m.span>
      </span>
      <span className="relative block h-[76px] w-[168px]">
        <Nota className="inset-0 !bg-[#b7f397] !text-[#0b2a12]" valores={<span className="relative h-[30px] w-16">{VALORES.map((v, i) => (
          <m.b key={v} className="num absolute right-0 bottom-0 text-[30px]" initial={{ opacity: i ? 0 : 1 }} animate={{ opacity: i === 0 ? [1, 1, 0, 0, 1] : i === 1 ? [0, 0, 1, 0, 0] : [0, 0, 0, 1, 0] }} transition={sempre(D, i === 1 ? [0, 0.34, 0.39, 0.65, 1] : i === 0 ? [0, 0.34, 0.39, 0.97, 1] : [0, 0.34, 0.6, 0.65, 1])}>{v}</m.b>
        ))}</span>} />
      </span>
    </span>
  </>;
}

/** Um jeito, inteiro clicável: a cena explica, o texto só dá nome. */
function Jeito({ cena, titulo, nota, icon, onClick, className }: { cena: ReactNode; titulo: string; nota: string; icon: string; onClick: () => void; className: string }) {
  return (
    <button type="button" onClick={onClick} className={cx('state group flex flex-col overflow-hidden rounded-[28px] text-left transition-[border-radius] duration-200 active:rounded-[44px]', className)}>
      <span aria-hidden className="relative block h-[190px] w-full overflow-hidden">{cena}</span>
      <span className="flex w-full items-center gap-3 px-5 pt-1 pb-5">
        <span className="min-w-0 flex-1"><b className="block text-[22px] leading-7 font-semibold tracking-tight">{titulo}</b><span className="block text-[15px] leading-5">{nota}</span></span>
        <Icon name={icon} size={26} className="transition-transform group-hover:translate-x-1" />
      </span>
    </button>
  );
}

export function SigaaJeitos({ clicar, sozinho, iconClicar = 'open_in_new' }: { clicar: () => void; sozinho?: () => void; iconClicar?: string }) {
  return (
    <div className={cx('grid gap-3', sozinho && 'sm:grid-cols-2')}>
      <Jeito cena={<CenaClique />} titulo="Trazer de novo" nota="Um clique no SIGAA" icon={iconClicar} onClick={clicar} className="bg-[#123524] text-[#dff5d3]" />
      {sozinho && <Jeito cena={<CenaSozinho />} titulo="Atualizar sozinho" nota="Com a extensão" icon="arrow_forward" onClick={sozinho} className="bg-[#2c2350] text-[#e6deff]" />}
    </div>
  );
}
