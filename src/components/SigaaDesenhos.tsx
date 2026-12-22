// Os desenhos da entrada pelo SIGAA: mostram o gesto de cada passo numa janela de navegador em miniatura.
// Medidas fixas (560 × 380) para os caminhos do cursor baterem; no celular o conjunto encolhe por zoom.
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { TONE_ORDER, TONES } from '../lib/tones';
import { cx, Icon } from './ui';

export const NOME = 'Levar ao Supaco';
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

const Botao = ({ className }: { className?: string }) => <span className={cx('inline-flex h-9 w-[172px] items-center justify-center gap-1.5 rounded-full bg-primary text-sm font-semibold whitespace-nowrap text-on-primary', className)}><Icon name="bookmark_add" size={18} fill />{NOME}</span>;
const Favorito = ({ w }: { w: number }) => <span className="flex items-center gap-1.5 opacity-35"><i className="size-4 rounded-[5px] bg-on-surface-variant" /><i className="h-2 rounded-full bg-on-surface-variant" style={{ width: w }} /></span>;
const Cursor = () => <svg width="34" height="40" viewBox="0 0 34 40" className="drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)]"><path d="M3 2l26 22-12 1.5 7 12-5.5 2.5-6.500-12.5L3 35z" fill="#fff" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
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

/** Passo 2: o cursor pega o botão e solta na barra de favoritos. */
export function ArrastarBotao() {
  const t = sempre(4.6, [0, 0.14, 0.2, 0.56, 0.64, 0.94, 1]);
  return (
    <Palco>
      <Janela site="supaco.vercel.app" barra={<>
        <span className="relative h-9 w-[172px] rounded-full border-2 border-dashed border-primary bg-primary/10"><m.span className="absolute inset-[-2px]" animate={{ opacity: [0, 0, 0, 0, 1, 1, 0] }} transition={t}><Botao /></m.span></span>
        <Favorito w={54} /><Favorito w={38} /><Favorito w={62} /></>}>
        <div className="space-y-4 p-7"><Risco w={190} className="h-5" /><Risco w={250} /><Risco w={220} /></div>
        <span className="absolute top-[124px] left-[284px] h-9 w-[172px] rounded-full border-2 border-dashed border-outline-variant" />
      </Janela>
      <m.div className="absolute top-0 left-0" initial={{ x: 284, y: 236 }} animate={{ x: [284, 284, 284, 20, 20, 20, 284], y: [236, 236, 230, 60, 60, 60, 236], scale: [1, 1, 1.08, 1.08, 1, 1, 1], opacity: [1, 1, 1, 1, 0, 0, 1] }} transition={t}><Botao className="shadow-[0_10px_24px_rgb(0_0_0/0.4)]" /></m.div>
      <m.div className="absolute top-0 left-0" initial={{ x: 430, y: 320 }} animate={{ x: [430, 372, 372, 108, 108, 150, 430], y: [320, 252, 248, 78, 78, 150, 320], scale: [1, 1, 0.88, 0.88, 1, 1, 1] }} transition={t}><Cursor /></m.div>
    </Palco>
  );
}

/** Passo 3: a pessoa entra no site da universidade e clica no botão que guardou. */
export function EntrarEClicar({ sigla, site, semFavorito }: { sigla: string; site: string; semFavorito?: boolean }) {
  const d = 7.5, q = (...times: number[]) => sempre(d, times);
  return (
    <Palco>
      <Janela site={site} barra={<>{semFavorito ? <Favorito w={70} /> : <m.span className="rounded-full" animate={{ boxShadow: ['0 0 0 0px var(--color-primary)', '0 0 0 0px var(--color-primary)', '0 0 0 4px var(--color-tertiary)', '0 0 0 4px var(--color-tertiary)', '0 0 0 0px var(--color-primary)'] }} transition={q(0, 0.5, 0.6, 0.9, 1)}><Botao /></m.span>}<Favorito w={54} /><Favorito w={38} /></>}>
        <m.div className="absolute inset-0 grid place-items-center" animate={{ opacity: [1, 1, 0, 0, 1] }} transition={q(0, 0.4, 0.46, 0.97, 1)}>
          <div className="w-[270px] rounded-2xl bg-surface-container-high p-5">
            <p className="flex items-center gap-2 text-lg font-bold"><Icon name="school" size={22} fill />{sigla}</p>
            {[9, 7].map((n, i) => (
              <div key={i} className="mt-3 flex h-10 items-center gap-1.5 overflow-hidden rounded-lg border border-outline bg-surface-container-lowest px-3">
                <Icon name={i ? 'lock' : 'person'} size={17} className="mr-1 text-on-surface-variant" />
                {Array.from({ length: n }, (_, k) => <m.i key={k} className="size-2 rounded-full bg-on-surface" animate={{ opacity: [0, 0, 1, 1, 0] }} transition={q(0, 0.03 + i * 0.11 + k * 0.009, 0.04 + i * 0.11 + k * 0.009, 0.97, 1)} />)}
              </div>
            ))}
            <div className="mt-3 grid h-10 place-items-center rounded-lg bg-secondary-container text-sm font-semibold text-on-secondary-container">Entrar</div>
          </div>
        </m.div>
        <m.div className="absolute inset-0 p-6" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0] }} transition={q(0, 0.44, 0.5, 0.94, 0.98)}>
          <p className="text-sm font-bold text-on-surface-variant">Portal do aluno</p>
          {[150, 190, 130, 170].map((w, i) => <div key={i} className={cx('mt-2 flex h-9 items-center gap-4 rounded-lg px-3', i % 2 ? 'bg-surface-container' : 'bg-surface-container-high')}><Risco w={w} /><Risco w={50} className="ml-auto" /></div>)}
          <m.div className="absolute right-5 bottom-5 w-52 rounded-2xl bg-primary-container p-4 text-on-primary-container shadow-[0_10px_28px_rgb(0_0_0/0.4)]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0], y: [24, 24, 0, 0, 0] }} transition={q(0, 0.72, 0.77, 0.95, 1)}>
            <p className="text-sm font-semibold">Lendo suas matérias</p>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-on-primary-container/20"><m.div className="h-full origin-left rounded-full bg-primary" animate={{ scaleX: [0, 0, 1, 1] }} transition={q(0, 0.77, 0.93, 1)} /></div>
          </m.div>
        </m.div>
      </Janela>
      {semFavorito
        ? <m.div className="absolute top-0 left-0" initial={{ x: 450, y: 320 }} animate={{ x: [450, 450, 300, 300, 450], y: [320, 320, 292, 292, 320], scale: [1, 1, 1, 0.85, 1] }} transition={q(0, 0.24, 0.34, 0.38, 0.5)}><Cursor /></m.div>
        : <m.div className="absolute top-0 left-0" initial={{ x: 450, y: 320 }} animate={{ x: [450, 450, 300, 300, 300, 112, 112, 112, 112, 450], y: [320, 320, 292, 292, 292, 76, 76, 76, 76, 320], scale: [1, 1, 1, 0.82, 1, 1, 0.82, 1, 1, 1] }} transition={q(0, 0.24, 0.34, 0.37, 0.5, 0.64, 0.68, 0.72, 0.94, 1)}><Cursor /></m.div>}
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
