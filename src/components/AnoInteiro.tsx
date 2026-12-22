// O ano em 365 pontos: doze meses por trinta e um dias. Em pé no celular (um mês por coluna), deitado na tela larga.
import type { CSSProperties } from 'react';
import type { DiaDoAno, EstadoDoDia } from '../lib/trofeus';
import { cx } from './ui';

export const COR_DO_DIA: Record<EstadoDoDia, string> = { aula: '#f6ecd2', falta: '#ff7a59', feriado: '#ffc94d', livre: 'rgb(246 236 210 / .2)', depois: 'transparent' };
export const INICIAL = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** `foco` apaga os outros estados. `corre` acende um dia depois do outro, nesse total de segundos. */
export function AnoInteiro({ dias, foco, corre, className, style, escolhido, aoEscolher }: {
  dias: DiaDoAno[]; foco?: EstadoDoDia[]; corre?: number; className?: string; style?: CSSProperties; escolhido?: string; aoEscolher?: (d: DiaDoAno) => void;
}) {
  return (
    <div className={cx('ano', className)} style={style} aria-hidden={!aoEscolher}>
      {INICIAL.map((l, m) => <span key={`m${m}`} className="ano-mes font-semibold" style={{ '--m': m + 1 } as CSSProperties}>{l}</span>)}
      {dias.map((d, n) => {
        const estilo = { '--m': Number(d.data.slice(5, 7)), '--d': Number(d.data.slice(8, 10)) + 1, animationDelay: corre ? `${((n / dias.length) * corre).toFixed(3)}s` : undefined, opacity: foco && !foco.includes(d.estado) ? 0.22 : 1 } as CSSProperties;
        const ponto = <i style={{ background: foco && d.estado === 'livre' && foco.includes('livre') ? '#a9c3b4' : COR_DO_DIA[d.estado] }} className={cx(d.estado === 'depois' && 'border border-current/30')} />;
        return aoEscolher
          ? <button key={d.data} type="button" aria-label={d.data.split('-').reverse().join('/')} aria-pressed={escolhido === d.data} onClick={() => aoEscolher(d)} className="ano-dia" style={estilo}>{ponto}</button>
          : <span key={d.data} className={cx('ano-dia', !!corre && 'ano-acende')} style={estilo}>{ponto}</span>;
      })}
    </div>
  );
}
