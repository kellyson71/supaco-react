import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { usePath } from '../lib/router';
import { refreshAll, useIsRefreshing } from '../lib/store';
import { forceRecheck, recheckPending } from '../lib/attendance';
import { useCurrentSubjects, useMensagens } from '../lib/data';
import { useOnline } from '../lib/hooks';
import { ehSigaa, inst, temTela } from '../lib/instituicao';
import { live } from '../lib/agent';
import { cx, EMPHASIZED, Icon, IconButton, spring } from './ui';
import { Link } from './Link';
import { Logo } from './Logo';
import { Avatar } from './Avatar';
import { GlobalSearch, openSearch, SearchBar, SearchPanel, useIsWide, useSearchOpen } from './Search';
import { ThemeButton } from './ThemeButton';
import { isData, usePessoal, usePessoalAccess } from '../lib/pessoal';
import { askOf, monitorHealth } from '../lib/activity-status';
import { useNotificacoes } from '../lib/avisos';

export { Link };

const NAV = [
  { to: '/', label: 'Hoje', icon: 'today' },
  { to: '/disciplinas', label: 'Matérias', icon: 'school' },
  { to: '/horario', label: 'Horário', icon: 'calendar_view_week' },
  { to: '/agenda', label: 'Agenda', icon: 'event_note' },
  // No celular a barra já está no limite de cinco destinos: lá os servidores ficam dentro de "Você"
  { to: '/servidores', label: 'Servidores', icon: 'badge', railOnly: true },
  { to: '/voce', label: 'Você', icon: 'person' },
  // No celular, as notificações ficam no sino da barra de cima
  { to: '/notificacoes', label: 'Avisos', icon: 'notifications', railOnly: true },
  // Também fica em Você › Atalhos, que é onde o celular chega nele
  { to: '/conector', label: 'Conector', icon: 'cable', railOnly: true },
];

const isActive = (path: string, to: string) =>
  to === '/' ? path === '/' : path.startsWith(to) || (to === '/voce' && ['/mensagens', '/diagnostico', '/campus', '/retrospectiva'].includes(path));

export function SyncButton() {
  const refreshing = useIsRefreshing();
  const online = useOnline();
  const { data: subjects } = useCurrentSubjects();
  if (!online) return <span className="flex h-8 items-center gap-1 rounded-lg bg-warning-container px-3 text-sm font-medium text-on-warning-container"><Icon name="cloud_off" size={18} />Offline</span>;
  const sync = async () => {
    if (ehSigaa()) (await import('../lib/sigaa/fonte')).vencer();
    refreshAll();
    forceRecheck();
    if (subjects) recheckPending(subjects);
  };
  return (
    <span className={cx('inline-flex', refreshing && '[&_.msr]:animate-spin')}>
      <IconButton icon="sync" label={`Atualizar dados do ${inst.sistema}`} onClick={sync} />
    </span>
  );
}

function NavItem({ to, label, icon, active, unread, rail }: { to: string; label: string; icon: string; active: boolean; unread: boolean; rail?: boolean }) {
  return (
    <Link to={to} label={label} className={cx('group flex flex-col items-center gap-1 outline-none', rail ? 'w-full py-1' : 'flex-1 pt-3 pb-4')}>
      <span className="state relative flex h-8 w-14 items-center justify-center rounded-full text-on-surface-variant">
        {active && <m.span layoutId={rail ? 'rail-ind' : 'bar-ind'} transition={spring} className="absolute inset-0 rounded-full bg-secondary-container" />}
        <Icon name={icon} fill={active} className={cx('relative', active && 'text-on-secondary-container')} />
        {unread && <span className="absolute top-0.5 right-3 size-2 rounded-full bg-error" />}
      </span>
      <span className={cx('text-xs font-medium tracking-wide', active ? 'text-on-surface' : 'text-on-surface-variant')}>{label}</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  const { data: personalAccess } = usePessoalAccess();
  const { data: personal, refresh: refreshPersonal } = usePessoal(personalAccess === true);
  useEffect(() => {
    if (!personalAccess) return;
    const id = setInterval(refreshPersonal, 60_000);
    return () => clearInterval(id);
  }, [personalAccess, refreshPersonal]);
  const attention = isData(personal) && (!monitorHealth(personal).ok || personal.pending.some(t => askOf(t)));
  const { data: msgs } = useMensagens();
  const unreadCount = msgs?.filter((x) => !x.registro_leitura).length ?? 0;
  const unread = unreadCount > 0;
  const avisos = useNotificacoes().data?.naoLidas ?? 0;
  // No app instalado, as mensagens não lidas aparecem como contador no ícone
  useEffect(() => {
    if (!msgs || !navigator.setAppBadge) return;
    (unreadCount ? navigator.setAppBadge(unreadCount) : navigator.clearAppBadge()).catch(() => { /* sem permissão */ });
  }, [msgs, unreadCount]);
  // As ferramentas do assistente do navegador respondem com as mesmas matérias que a tela mostra
  const { data: subjects } = useCurrentSubjects();
  useEffect(() => {
    live.subjects = subjects;
    return () => { live.subjects = undefined; };
  }, [subjects]);
  // No celular a busca toma o lugar da barra superior; em telas maiores ela vive na barra do topo
  const searchOpen = useSearchOpen();
  const isWide = useIsWide();
  const searching = searchOpen && !isWide;
  const pageKey = path.startsWith('/disciplinas/') || path.startsWith('/servidores/') ? 'detail' : path;

  return (
    <div className="min-h-dvh bg-surface">
      {/* Trilho de navegação (telas médias e grandes) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col items-center bg-surface py-5 md:flex">
        <Link to="/" label="Início" className="mb-8 rounded-full"><Logo size={52} /></Link>
        <nav className="flex w-full flex-col gap-3">
          {NAV.filter((n) => temTela(n.to)).map((n) => <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} active={isActive(path, n.to)} unread={(n.to === '/voce' && unread) || (n.to === '/notificacoes' && avisos > 0)} rail />)}
          {personalAccess === true && <NavItem to="/atividades" label="Atividades" icon="assignment" active={path === "/atividades" || path === "/pessoal"} unread={attention} rail />}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-2">
          <SyncButton />
          <ThemeButton variant="tonal" />
        </div>
      </aside>

      <div className="md:pl-24">
        {/* Barra superior (celular) */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-1 bg-surface/90 px-2 max-[380px]:gap-0 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
          {searching ? <SearchPanel variant="mobile" /> : (
            <>
              <Link to="/" label="Início" className="flex items-center gap-2 rounded-full px-2">
                <Logo size={36} />
                <span className="text-[22px] font-semibold tracking-tight">Supaco</span>
              </Link>
              <span className="flex-1" />
              <IconButton icon="search" label="Buscar" onClick={openSearch} />
              {temTela('/notificacoes') && <Link to="/notificacoes" label={avisos ? `Notificações: ${avisos} novas` : 'Notificações'} className="state relative flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant">
                <Icon name="notifications" size={22} fill={path === '/notificacoes'} />
                {avisos > 0 && <span className="absolute top-1 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] leading-none font-semibold text-on-error tabular">{avisos > 9 ? '9+' : avisos}</span>}
              </Link>}
              {/* O tema fica em Você › Aparência; aqui o lugar é dos servidores, que não cabem na barra de baixo */}
              {temTela('/servidores') && <Link to="/servidores" label="Servidores do IFRN" className="state flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant"><Icon name="badge" size={22} fill={path.startsWith('/servidores')} /></Link>}
              <SyncButton />
              <Avatar size={32} />
            </>
          )}
        </header>

        {/* Busca global (telas médias e grandes) */}
        <div className="sticky top-0 z-20 hidden bg-surface/90 px-8 py-3 backdrop-blur-md md:block">
          <div className="mx-auto flex w-full max-w-[1440px] justify-center"><SearchBar /></div>
        </div>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 md:px-8 md:pt-3 md:pb-12">
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={pageKey}
              initial={{ opacity: 0, scale: 0.985, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.3, ease: EMPHASIZED }}>
              {children}
            </m.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Barra de navegação (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex bg-surface-container pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.filter((n) => !n.railOnly).map((n) => (
          <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} unread={n.to === '/voce' && unread}
            active={isActive(path, n.to) || (n.to === '/voce' && (path.startsWith('/servidores') || path === '/conector' || path === '/notificacoes'))} />
        ))}
      </nav>

      <GlobalSearch />
    </div>
  );
}
