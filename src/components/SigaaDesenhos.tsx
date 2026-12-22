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

const Pasta = ({ aberta }: { aberta?: boolean }) => <svg width="150" height="118" viewBox="0 0 150 118"><path d="M6 22a12 12 0 0 1 12-12h34l14 16h66a12 12 0 0 1 12 12v66a12 12 0 0 1-12 12H18a12 12 0 0 1-12-12z" fill="#c98a1b" /><path d={aberta ? 'M22 50h122l-14 58a10 10 0 0 1-10 8H16a8 8 0 0 1-8-10z' : 'M6 42h138v64a10 10 0 0 1-10 10H16a10 10 0 0 1-10-10z'} fill="#ffc64a" /></svg>;
const Peca = ({ size = 44 }: { size?: number }) => <span className="grid shrink-0 place-items-center rounded-2xl bg-primary text-on-primary" style={{ width: size, height: size }}><Icon name="extension" size={size * 0.62} fill /></span>;

/** Extensão, passo 1: o arquivo cai na pasta de downloads e se abre. */
function BaixarArquivo() {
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

/** Extensão, passo 2: a chave do canto vira e aparecem os botões. */
function LigarModo({ endereco }: { endereco: string }) {
  const t = sempre(4.4, [0, 0.3, 0.36, 0.44, 0.94, 1]);
  return (
    <Palco>
      <Janela site={endereco} barra={<><Icon name="extension" size={24} fill /><b className="text-lg">Extensões</b><span className="ml-auto text-[15px] font-medium">Modo do desenvolvedor</span>
        <m.i className="flex h-7 w-12 items-center rounded-full p-1" animate={{ backgroundColor: ['var(--color-outline)', 'var(--color-outline)', 'var(--color-primary)', 'var(--color-primary)', 'var(--color-primary)', 'var(--color-outline)'] }} transition={t}><m.b className="size-5 rounded-full bg-white" animate={{ x: [0, 0, 20, 20, 20, 0] }} transition={t} /></m.i></>}>
        <m.div className="flex gap-3 px-6 pt-5" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 1, 1, 0], y: [-14, -14, -14, 0, 0, -14] }} transition={t}><span className="rounded-full border-2 border-primary px-4 py-2 text-sm font-semibold text-primary">Carregar sem compactação</span><span className="rounded-full border-2 border-outline-variant px-5 py-2"><Risco w={60} className="my-1" /></span><span className="rounded-full border-2 border-outline-variant px-5 py-2"><Risco w={40} className="my-1" /></span></m.div>
      </Janela>
      <m.div className="absolute top-0 left-0" initial={{ x: 380, y: 300 }} animate={{ x: [380, 512, 512, 512, 440, 380], y: [300, 82, 82, 82, 220, 300], scale: [1, 1, 0.82, 1, 1, 1] }} transition={t}><Cursor /></m.div>
    </Palco>
  );
}

/** Extensão, passo 3: escolhe a pasta e ela entra na lista. */
function CarregarPasta({ endereco }: { endereco: string }) {
  const t = sempre(6, [0, 0.14, 0.18, 0.26, 0.46, 0.5, 0.6, 0.95, 1]);
  return (
    <Palco>
      <Janela site={endereco} barra={<><Icon name="extension" size={24} fill /><b className="text-lg">Extensões</b><span className="ml-auto text-[15px] font-medium">Modo do desenvolvedor</span><i className="flex h-7 w-12 items-center justify-end rounded-full bg-primary p-1"><b className="size-5 rounded-full bg-white" /></i></>}>
        <div className="flex gap-3 px-6 pt-5"><span className="rounded-full border-2 border-primary px-4 py-2 text-sm font-semibold text-primary">Carregar sem compactação</span></div>
        <m.div className="absolute top-[92px] left-6 flex w-[330px] items-center gap-4 rounded-[22px] bg-primary-container p-4 text-on-primary-container" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 0, 0, 0, 1, 1, 0], scale: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1, 1, 1] }} transition={t}><Peca size={60} /><span><b className="block text-lg">Supaco para o SIGAA</b><span className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><Icon name="check_circle" size={18} fill />Instalada</span></span></m.div>
      </Janela>
      <m.div className="absolute top-[160px] left-[190px] flex w-[300px] items-center gap-4 rounded-[24px] bg-surface-container-highest p-5 text-on-surface shadow-[0_18px_44px_rgb(0_0_0/0.5)]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 1, 1, 0, 0, 0, 0], y: [20, 20, 20, 0, 0, 0, 20, 20, 20] }} transition={t}><span className="[zoom:0.5]"><Pasta /></span><b className="text-lg">supaco-sigaa</b></m.div>
      <m.div className="absolute top-0 left-0" initial={{ x: 430, y: 330 }} animate={{ x: [430, 150, 150, 150, 290, 290, 400, 400, 430], y: [330, 156, 156, 156, 206, 206, 320, 320, 330], scale: [1, 1, 0.82, 1, 1, 0.82, 1, 1, 1] }} transition={t}><Cursor /></m.div>
    </Palco>
  );
}

export const InstalarExtensao = ({ passo, endereco }: { passo: number; endereco: string }) => (passo === 0 ? <BaixarArquivo /> : passo === 1 ? <LigarModo endereco={endereco} /> : <CarregarPasta endereco={endereco} />);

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
