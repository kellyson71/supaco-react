// Os desenhos da entrada pelo SIGAA. O que acontece no navegador aparece em capturas de verdade (SigaaCapturas.tsx).
// Medidas fixas (560 × 380) para os caminhos do cursor baterem; no celular o conjunto encolhe por zoom.
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { TONE_ORDER, TONES } from '../lib/tones';
import { cx, Icon } from './ui';

const Palco = ({ children }: { children: ReactNode }) => <div aria-hidden className="relative h-[380px] w-[560px] shrink-0 [zoom:0.58] select-none sm:[zoom:1] lg:[zoom:0.88] xl:[zoom:1]">{children}</div>;
const sempre = (duration: number, times: number[]) => ({ duration, times, repeat: Infinity, ease: 'easeInOut' as const });

function Janela({ site, barra, children }: { site: string; barra: ReactNode; children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[28px] bg-surface-container-lowest text-on-surface shadow-[0_24px_60px_rgb(0_0_0/0.35)]">
      <div className="flex h-14 items-center gap-3 bg-surface-container-high px-5">
        <span className="flex gap-2">{['bg-error', 'bg-warning', 'bg-success'].map((c) => <i key={c} className={cx('size-3 rounded-full', c)} />)}</span>
        <span className="flex h-9 flex-1 items-center gap-2 rounded-full bg-surface-container-lowest px-4 text-sm text-on-surface-variant"><Icon name="lock" size={15} fill />{site}</span>
      </div>
      <div className="flex h-14 items-center gap-3 border-b border-outline-variant bg-surface-container-high px-5 pb-2">{barra}</div>
      <div className="absolute inset-x-0 top-28 bottom-0">{children}</div>
    </div>
  );
}

export const Cursor = () => <svg width="34" height="40" viewBox="0 0 34 40" className="drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)]"><path d="M3 2l26 22-12 1.5 7 12-5.5 2.5-6.500-12.5L3 35z" fill="#fff" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
const Risco = ({ w, className }: { w: number | string; className?: string }) => <i className={cx('block h-2.5 rounded-full bg-on-surface-variant/25', className)} style={{ width: w }} />;

const EXEMPLO: [string, string, string][] = [['Cálculo II', '5,5', 'para passar'], ['Física I', '8,2', 'de média'], ['Algoritmos', '12', 'faltas livres']];

/** Passo 1: a tabela cinza do SIGAA vira cartões do Supaco. */
export function AntesDepois() {
  return (
    <Palco>
      <div className="absolute top-3 left-0 h-[330px] w-[330px] -rotate-6 rounded-xl bg-[#eceae4] p-5 shadow-[0_16px_40px_rgb(0_0_0/0.3)]">
        <p className="text-sm font-bold tracking-wide text-[#3c4a63]">SIGAA</p>
        <div className="mt-3 h-6 bg-[#c4ccd9]" />
        {[84, 62, 95, 70, 88, 56, 78, 66].map((w, i) => <div key={i} className={cx('flex h-7 items-center gap-3 px-2', i % 2 ? 'bg-[#e0ded7]' : 'bg-[#f6f5f1]')}><i className="h-2 rounded-full bg-[#9a9a94]" style={{ width: w }} /><i className="ml-auto h-2 w-6 rounded-full bg-[#b5b5ae]" /><i className="h-2 w-6 rounded-full bg-[#b5b5ae]" /><i className="h-2 w-6 rounded-full bg-[#b5b5ae]" /></div>)}
      </div>
      {EXEMPLO.map(([nome, n, legenda], i) => {
        const t = TONES[TONE_ORDER[i]];
        return (
          <m.div key={nome} initial={{ opacity: 0, x: -70, rotate: -8 }} animate={{ opacity: 1, x: 0, rotate: [3, -2, 2][i] }} transition={{ delay: 0.25 + i * 0.16, type: 'spring', stiffness: 170, damping: 17 }}
            className={cx('absolute flex h-[108px] w-[290px] items-end justify-between rounded-[26px] p-5 shadow-[0_14px_34px_rgb(0_0_0/0.35)]', t.container, t.onContainer)} style={{ left: [250, 226, 262][i], top: [12, 134, 256][i] }}>
            <span className="self-start text-lg font-semibold">{nome}</span>
            <span className="text-right"><b className="num block text-[46px]">{n}</b><small className="mt-1.5 block text-sm font-medium">{legenda}</small></span>
          </m.div>
        );
      })}
    </Palco>
  );
}

const Pasta = ({ aberta }: { aberta?: boolean }) => <svg width="150" height="118" viewBox="0 0 150 118"><path d="M6 22a12 12 0 0 1 12-12h34l14 16h66a12 12 0 0 1 12 12v66a12 12 0 0 1-12 12H18a12 12 0 0 1-12-12z" fill="#c98a1b" /><path d={aberta ? 'M22 50h122l-14 58a10 10 0 0 1-10 8H16a8 8 0 0 1-8-10z' : 'M6 42h138v64a10 10 0 0 1-10 10H16a10 10 0 0 1-10-10z'} fill="#ffc64a" /></svg>;
const Peca = ({ size = 44 }: { size?: number }) => <span className="grid shrink-0 place-items-center rounded-2xl bg-primary text-on-primary" style={{ width: size, height: size }}><Icon name="extension" size={size * 0.62} fill /></span>;

/** Extensão, passo 1: o arquivo cai na pasta de downloads e se abre. */
export function BaixarArquivo() {
  const t = sempre(5, [0, 0.16, 0.26, 0.44, 0.54, 0.94, 1]);
  return (
    <Palco>
      <Janela site="Downloads" barra={<><Risco w={90} /><Risco w={60} /></>}>
        <div className="flex h-full items-center justify-around px-8 pb-6">{[0, 1].map((i) => <span key={i} className="flex flex-col items-center gap-3 opacity-30"><i className="h-20 w-16 rounded-lg bg-on-surface-variant" /><Risco w={70} /></span>)}<i className="w-[190px]" /></div>
      </Janela>
      <m.div className="absolute top-[150px] left-[340px] grid h-[150px] w-[180px] place-items-center" initial={{ y: -190 }} animate={{ y: [-190, -190, 0, 0, 0, 0, -190], opacity: [0, 1, 1, 1, 0, 0, 0], scale: [1, 1, 1, 1.1, 0.7, 0.7, 1] }} transition={t}><Icon name="folder_zip" size={130} fill className="text-tertiary" /></m.div>
      <m.div className="absolute top-[164px] left-[355px]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 0, 1, 1, 0], scale: [0.7, 0.7, 0.7, 0.7, 1, 1, 1] }} transition={t}><Pasta aberta /><m.span className="absolute top-4 left-[52px]" animate={{ y: [20, 20, 20, 20, -26, -26, 20] }} transition={t}><Peca /></m.span></m.div>
      <p className="absolute top-[312px] left-[340px] w-[180px] text-center text-[17px] font-semibold text-on-surface">supaco-sigaa</p>
      <m.div className="absolute top-0 left-0" initial={{ x: 470, y: 340 }} animate={{ x: [470, 470, 470, 432, 432, 480, 470], y: [340, 340, 340, 246, 246, 330, 340], scale: [1, 1, 1, 0.82, 1, 1, 1] }} transition={t}><Cursor /></m.div>
    </Palco>
  );
}

/** Passo 4: cada matéria lida vira um cartão. */
export function MateriasChegando({ lidas, faltam }: { lidas: string[]; faltam: number }) {
  return (
    <ul className="grid w-full max-w-[560px] grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
      {lidas.map((nome, i) => {
        const t = TONES[TONE_ORDER[i % TONE_ORDER.length]];
        return <m.li key={`${i}${nome}`} initial={{ opacity: 0, scale: 0.6, rotate: i % 2 ? 6 : -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          className={cx('flex h-28 items-end overflow-hidden rounded-[22px] p-4 text-[15px] leading-5 font-semibold', t.container, t.onContainer)}><span className="line-clamp-3">{nome}</span></m.li>;
      })}
      {Array.from({ length: Math.max(0, faltam) }, (_, i) => <li key={`v${i}`} aria-hidden className="h-28 rounded-[22px] border-2 border-dashed border-current opacity-20" />)}
    </ul>
  );
}
