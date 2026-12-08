import { PASS, type PassPlan } from '../lib/grades';
import type { Parcial } from '../lib/suap';
import { cx, Icon } from './ui';

/** Avaliações de uma etapa em ordem (o SUAP manda da última para a primeira). */
export const stageItems = (list: Parcial[] | undefined, etapa: number) =>
  (list ?? []).filter((x) => x.etapa === etapa).sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { numeric: true }));

/** Cor da nota de uma avaliação: na soma só dá para julgar quando se sabe quanto ela vale. */
function tone(x: Parcial) {
  if (x.nota === null) return 'text-on-surface-variant';
  const ratio = x.max ? x.nota / x.max : x.soma ? null : x.nota / 100;
  if (ratio === null) return 'text-on-surface';
  return ratio >= PASS / 100 ? 'text-success' : 'text-error';
}

/** "26", "26/30" ou "–/30". */
export function ParcialValue({ x, className }: { x: Parcial; className?: string }) {
  return (
    <span className={cx('font-semibold whitespace-nowrap tabular', tone(x), className)}>
      {x.nota ?? '–'}{x.max ? <span className="text-[0.8em] font-medium text-on-surface-variant">/{x.max}</span> : null}
    </span>
  );
}

/** Linha de avaliações da etapa em chips compactos, para os cartões da lista. */
export function StageChips({ items, etapa, soma }: { items: Parcial[]; etapa: number; soma: boolean }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="font-medium text-on-surface-variant">N{etapa} · {soma ? 'soma' : 'média'}</span>
      {items.map((x) => (
        <span key={x.sigla} title={x.tipo} className={cx('flex items-center gap-1 rounded-md px-1.5 py-0.5', x.nota === null ? 'border border-dashed border-outline-variant' : 'bg-surface-container-highest')}>
          <span className="text-on-surface-variant">{x.sigla}</span>
          <ParcialValue x={x} />
        </span>
      ))}
    </div>
  );
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

/** Frase de como a etapa aberta está por dentro e quanto falta nela. */
export function stageSentence(plan: PassPlan): string | null {
  const st = plan.stage;
  if (!st) return null;
  const n = `N${st.etapa}`;
  const pend = list(st.pending.map((x) => x.sigla));
  if (st.soma) {
    if (!st.done) {
      const worth = st.pending.filter((x) => x.max).map((x) => `${x.sigla} vale ${x.max}`);
      return `A ${n} é a soma de ${pend}${worth.length ? ` (${list(worth)})` : ''}. Nada lançado ainda.`;
    }
    const have = `Na ${n} (soma das avaliações) você já tem ${Math.round(st.avg ?? 0)} ${Math.round(st.avg ?? 0) === 1 ? 'ponto' : 'pontos'}.`;
    if (!st.pending.length) return `${have} Todas lançadas${(st.avg ?? 0) >= st.target ? `, já passa dos ${st.target} que precisa` : ''}; falta o professor fechar a etapa.`;
    if (st.needed === 0) return `${have} Já bate o que precisa.`;
    const worth = st.pendingMax ? ` (valem ${st.pendingMax} juntas)` : '';
    const over = st.pendingMax !== null && st.needed !== null && st.needed > st.pendingMax ? ' Não dá só com elas.' : '';
    return `${have} Faltam ${st.needed} em ${pend}${worth}.${over}`;
  }
  if (!st.done) return `Nenhuma avaliação da ${n} lançada ainda (${st.total} no total, a etapa é a média delas).`;
  const have = `Média da ${n} até agora: ${Math.round(st.avg!)}, com ${st.done} de ${st.total} lançadas.`;
  if (!st.pending.length || st.needed === null) return `${have} ${st.avg! >= st.target ? `Já passa dos ${st.target} que precisa; f` : 'F'}alta o professor fechar a etapa.`;
  if (st.needed === 0) return `${have} Já bate o que precisa.`;
  if (st.needed > 100) return `${have} Nem com 100 em ${pend} a etapa chega lá.`;
  return `${have} Precisa de ${st.needed} ${st.pending.length > 1 ? `em cada uma (${pend})` : `na ${pend}`}.`;
}

/** Resumo curto da etapa aberta, para caber num cartão pequeno. */
export function stageBrief(plan: PassPlan): string | null {
  const st = plan.stage;
  if (!st) return null;
  const worth = st.pending.filter((x) => x.max).map((x) => `${x.sigla} vale ${x.max}`);
  if (st.soma) {
    if (!st.done) return worth.length ? `nada lançado · ${list(worth)}` : 'nada lançado ainda';
    if (!st.pending.length) return `${Math.round(st.avg ?? 0)} pontos, falta fechar`;
    return `tem ${Math.round(st.avg ?? 0)} pts · faltam ${st.needed} em ${list(st.pending.map((x) => x.sigla))}`;
  }
  if (!st.done) return 'nada lançado ainda';
  if (!st.pending.length) return `média ${Math.round(st.avg!)}, falta fechar`;
  return `média ${Math.round(st.avg!)} (${st.done}/${st.total}) · ${st.needed! > 100 ? 'não fecha' : `${st.needed} na ${st.next}`}`;
}

/** Barra de 0 a 100 da etapa aberta, com o alvo marcado. */
export function StageBar({ plan }: { plan: PassPlan }) {
  const st = plan.stage;
  if (!st || st.avg === null) return null;
  const v = Math.max(0, Math.min(100, st.avg));
  const target = Math.max(0, Math.min(100, st.target));
  return (
    <div className="relative mt-2 h-2.5 rounded-full bg-black/10 dark:bg-white/15" aria-hidden>
      <div className="h-full rounded-full bg-current" style={{ width: `${v}%` }} />
      {target > 0 && (
        <span className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-current opacity-70" style={{ left: `calc(${target}% - 1px)` }}>
          <Icon name="flag" size={14} fill className="absolute -top-4 -left-[6px]" />
        </span>
      )}
    </div>
  );
}
