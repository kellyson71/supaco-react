// O crachá do professor: a foto, o nome e a medalha que as aulas dele renderam.
import { useState } from 'react';
import type { PremioDeProfessor } from '../lib/professores';
import { MedalhaDoAno } from './Trofeu';
import { cx, Icon } from './ui';

const CORDAO = ['#d8432f', '#1f6f5c', '#6b3fa0', '#c2570c', '#1d5fa8', '#9c2458'];
export const corDoCordao = (n: number) => CORDAO[n % CORDAO.length];
/** "Ana Beatriz": o nome curto cabe grande. */
export const nomeCurto = (nome: string) => nome.split(' ').slice(0, 2).join(' ');

/** A foto, que nem sempre existe ou abre. */
export function FotoDoProfessor({ src, className }: { src: string; className?: string }) {
  const [ok, setOk] = useState(!!src);
  return ok ? <img src={src} alt="" draggable={false} onError={() => setOk(false)} className={cx('object-cover object-[50%_20%]', className)} />
    : <span className={cx('flex items-center justify-center bg-[#e6d8c2] text-[#7a6650]', className)}><Icon name="school" size={72} fill /></span>;
}

export function Cracha({ x, n, className }: { x: PremioDeProfessor; n: number; className?: string }) {
  const cor = corDoCordao(n);
  return (
    <div className={cx('@container relative rounded-[8cqw] bg-white text-[#2b1d16]', className)}>
      <div className="overflow-hidden rounded-[1.5rem] shadow-[0_18px_40px_rgb(60_35_15/.28)]">
        <div className="flex h-[13cqw] items-center justify-center" style={{ background: cor }}><span className="h-[4cqw] w-[24cqw] rounded-full bg-[#f3e9d8]" /></div>
        <FotoDoProfessor src={x.foto} className="aspect-[1/0.98] w-full" />
        <p className="bg-white px-[6cqw] pt-[4cqw] pb-[6cqw] text-[10.5cqw] leading-[1.02] font-semibold tracking-[-0.04em] text-balance">{nomeCurto(x.nome)}</p>
      </div>
      <MedalhaDoAno id={x.medalha} icone={x.icone} valor={x.valor} className="absolute -right-[9cqw] bottom-[13cqw] w-[40cqw] rotate-6 drop-shadow-[0_8px_10px_rgb(0_0_0/.3)]" />
    </div>
  );
}
