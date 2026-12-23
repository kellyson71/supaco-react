// O crachá do professor. De costas, a marca do Supaco; de frente, a da instituição, a foto 3x4, o nome, a matéria e a medalha.
import { useState } from 'react';
import { m } from 'motion/react';
import { inst } from '../lib/instituicao';
import type { PremioDeProfessor } from '../lib/professores';
import { CAP, COOKIE } from './Logo';
import { MedalhaDoAno } from './Trofeu';
import { cx, Icon } from './ui';

const CORDAO = ['#d8432f', '#1f6f5c', '#6b3fa0', '#c2570c', '#1d5fa8', '#9c2458'];
export const corDoCordao = (n: number) => CORDAO[n % CORDAO.length];
/** "Ana Beatriz": o nome curto cabe grande. */
export const nomeCurto = (nome: string) => nome.split(' ').slice(0, 2).join(' ');

/** A foto, que nem sempre existe ou abre. O SUAP só tem ela em 75x100: maior que uma 3x4, borra. */
export function FotoDoProfessor({ src, className }: { src: string; className?: string }) {
  const [ok, setOk] = useState(!!src);
  return ok ? <img src={src} alt="" draggable={false} onError={() => setOk(false)} className={cx('aspect-[3/4] object-cover', className)} />
    : <span className={cx('flex aspect-[3/4] items-center justify-center bg-[#e6d8c2] text-[#7a6650]', className)}><Icon name="school" size={36} fill /></span>;
}

/** A marca dos Institutos Federais, nas medidas e cores do arquivo do portal do IFRN. */
const MarcaIF = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 191 257" aria-hidden className={className}>
    <circle cx="30" cy="30" r="30" fill="#cd191e" />
    {[[1, 0], [2, 0], [0, 1], [1, 1], [0, 2], [1, 2], [2, 2], [0, 3], [1, 3]].map(([x, y]) => <rect key={`${x}${y}`} x={2.5 + x * 66.5} y={2.5 + y * 66.5} width="55" height="55" rx="6" fill="#2f9e41" />)}
  </svg>
);
const MarcaSupaco = ({ cor, className }: { cor: string; className?: string }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={className}><path d={COOKIE} fill="#fff" /><svg x="20" y="20" width="60" height="60" viewBox="0 -960 960 960"><path d={CAP} fill={cor} /></svg></svg>
);

const LADO = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const furo = <span className="absolute top-[4cqw] left-1/2 z-10 h-[3.4cqw] w-[20cqw] -translate-x-1/2 rounded-full bg-[#f3e9d8] shadow-[inset_0_1px_2px_rgb(60_35_15/.35)]" />;

/** A frente. Na imagem compartilhada, a foto só vai se já veio pelo nosso servidor (lib/foto.ts); sem ela, a medalha ocupa o lugar. */
function Frente({ x, n, vira, imagem, nome = nomeCurto(x.nome), materia: dita }: { x: PremioDeProfessor; n: number; vira?: number; imagem?: boolean; nome?: string; materia?: string }) {
  const [, m1 = x.onde, semestre] = x.onde.match(/^(.*), (\d{4}\.\d)$/) ?? [], materia = dita ?? m1, cor = corDoCordao(n);
  const medalha = <MedalhaDoAno id={x.medalha} icone={x.icone} valor={x.valor} imagem={imagem} className="w-full drop-shadow-[0_6px_8px_rgb(0_0_0/.25)]" />;
  return (
    <>
      {furo}
      <div className="flex items-center gap-[3.5cqw] px-[8cqw] pt-[12cqw]">
        {inst.id === 'ifrn' ? <><MarcaIF className="w-[11cqw] shrink-0" /><p className="text-[6.3cqw] leading-[1.08] font-bold tracking-[-0.02em]">Instituto Federal<span className="block font-normal">Rio Grande do Norte</span></p></> : <p className="text-[14cqw] leading-none font-bold tracking-[-0.04em]">{inst.sigla}</p>}
      </div>
      {imagem && x.foto.startsWith('data:') ? (
        <div className="mt-[6cqw] flex items-center justify-between pr-[5cqw] pl-[8cqw]">
          <img src={x.foto} alt="" className="aspect-[3/4] w-[41cqw] rounded-[3.5cqw] object-cover" />
          <div className="w-[39cqw] rotate-[5deg]">{medalha}</div>
        </div>
      ) : imagem ? <div className="mx-auto mt-[4cqw] w-[48cqw]">{medalha}</div> : (
        <div className="mt-[6cqw] flex items-center justify-between pr-[5cqw] pl-[8cqw]">
          <FotoDoProfessor src={x.foto} className="w-[min(41cqw,6.5rem)] rounded-[3.5cqw]" />
          <m.div initial={{ scale: 2, opacity: 0, rotate: 24 }} animate={{ scale: 1, opacity: 1, rotate: 5 }} transition={{ type: 'spring', stiffness: 260, damping: 17, delay: (vira ?? 0) + 0.75 }} className="w-[min(39cqw,8rem)]">{medalha}</m.div>
        </div>
      )}
      <div className="px-[8cqw] pt-[5cqw] pb-[6cqw]">
        <p className={cx('text-[10.5cqw] leading-[1.1] font-semibold tracking-[-0.04em]', !imagem && 'truncate')}>{nome}</p>
        {materia && <p className="mt-[1cqw] line-clamp-2 text-[max(12px,5.8cqw)] leading-[1.2] text-[#6b5646]">{materia}</p>}
      </div>
      <div className="flex items-center gap-[2.5cqw] rounded-b-[8cqw] px-[8cqw] py-[3.6cqw] text-[7cqw] leading-none font-semibold tracking-tight text-white" style={{ background: cor }}><MarcaSupaco cor={cor} className="w-[9cqw]" />Supaco{semestre && <span className="ml-auto font-medium">{semestre}</span>}</div>
    </>
  );
}

const canto = 'rounded-[8cqw] shadow-[0_18px_40px_rgb(60_35_15/.28)]';
/** `vira`: em quantos segundos ele se vira de frente. */
export function Cracha({ x, n, vira, className }: { x: PremioDeProfessor; n: number; vira: number; className?: string }) {
  const cor = corDoCordao(n);
  return (
    <div className={cx('@container [perspective:900px]', className)}>
      <m.div initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ type: 'spring', stiffness: 60, damping: 15.5, delay: vira }} style={{ transformStyle: 'preserve-3d' }} className="relative text-[#2b1d16]">
        <div style={LADO} className={cx('relative bg-white', canto)}><Frente x={x} n={n} vira={vira} /></div>
        <div aria-hidden style={{ ...LADO, transform: 'rotateY(180deg)', background: cor }} className={cx('absolute inset-0 flex flex-col items-center justify-center gap-[5cqw] text-white', canto)}>
          {furo}<MarcaSupaco cor={cor} className="w-[46cqw]" /><span className="text-[15cqw] leading-none font-semibold tracking-[-0.04em]">Supaco</span>
        </div>
      </m.div>
    </div>
  );
}

/** O crachá parado, para a imagem compartilhada, onde a matéria ficaria miúda demais. `oculto` troca o nome e tira a foto. */
export const CrachaImpresso = ({ x, n, oculto, className }: { x: PremioDeProfessor; n: number; oculto?: string; className?: string }) => (
  <div className={cx('@container', className)}><div className={cx('relative bg-white text-[#2b1d16]', canto)}><Frente x={oculto ? { ...x, foto: '' } : x} n={n} imagem nome={oculto} materia="" /></div></div>
);
