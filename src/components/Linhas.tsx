import type { ReactNode } from 'react';
import { cx, Icon, Tap } from './ui';

// Linhas de lista usadas em Você e nos Termos: um bloco arredondado com ícone, título e texto de apoio.

/** Agrupa linhas num bloco só. */
export function List({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 overflow-hidden rounded-2xl">{children}</div>;
}

/** Linha que leva a algum lugar ou faz alguma coisa. */
export function Row({ icon, label, sub, right, to, href, onClick, danger }: { icon: string; label: string; sub?: string; right?: ReactNode; to?: string; href?: string; onClick?: () => void; danger?: boolean }) {
  return (
    <Tap to={to} href={href} onClick={onClick} className="flex min-h-[72px] items-center gap-4 rounded-sm bg-surface-container px-4 py-3">
      <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', danger ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container')}>
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cx('text-base', danger && 'text-error')}>{label}</p>
        {sub && <p className="truncate text-sm text-on-surface-variant">{sub}</p>}
      </div>
      <span className="text-on-surface-variant">{right}</span>
    </Tap>
  );
}

/** Linha só informativa (ou com um controle à direita): o texto de apoio quebra em vez de cortar. */
export function InfoRow({ icon, label, sub, right }: { icon: string; label: string; sub: string; right?: ReactNode }) {
  return (
    <div className="flex min-h-[72px] items-center gap-4 rounded-sm bg-surface-container px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name={icon} size={22} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-base">{label}</p>
        <p className="text-sm text-on-surface-variant">{sub}</p>
      </div>
      {right}
    </div>
  );
}
