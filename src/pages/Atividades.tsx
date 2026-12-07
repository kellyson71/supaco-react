import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  activeCommand, askOf, fetchFile, isData, requestDelivery, usePessoal,
  type Command, type Delivered, type FileItem, type Pessoal, type Task,
} from '../lib/pessoal';
import { monitorHealth, priorityTasks } from '../lib/activity-status';
import { back } from '../lib/router';
import { relativeDay, timeAgo } from '../lib/dates';
import { toneFor, TONES } from '../lib/tones';
import { Badge, Button, Card, cx, EMPHASIZED, Empty, Icon, IconButton, Item, Segmented, Skeleton, Stagger, TopTitle } from '../components/ui';

// Atividades do Classroom pelo olhar do supaco-cli: o que falta, o que está pronto para entregar,
// o que já foi entregue, os documentos de cada uma e o botão de entrega rápida (que pede ao
// monitor do PC para anexar e entregar pelo Chrome da escola). Só existe para a conta do dono.

const TOOL: Record<string, string> = { claude: 'Claude', agy: 'Gemini', codex: 'Codex' };
const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayMonth = (ts: number) => new Date(ts).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function dueLabel(ts: number, now: number) {
  if (!ts) return 'sem prazo';
  const left = ts - now;
  const h = Math.abs(left) / 3600_000;
  if (left <= 0) return h >= 48 ? `atrasada há ${Math.floor(h / 24)} dias` : h >= 1 ? `atrasada há ${Math.floor(h)} h` : 'venceu agora';
  if (h < 1) return `em ${Math.max(1, Math.round(left / 60_000))} min`;
  if (h < 12) return `em ${Math.round(h)} h`;
  return `${relativeDay(new Date(ts))}, ${hhmm(ts)}`;
}

type Phase = { label: string; tone: 'neutral' | 'primary' | 'error' | 'warning' | 'success'; icon: string };

function phaseOf(t: Task, now: number): Phase {
  const ask = askOf(t, now);
  if (t.due && now >= t.due) return { label: t.ready ? 'atrasada · pronta para revisar' : 'atrasada · precisa de você', tone: 'error', icon: 'alarm' };
  if (ask === 'last') return { label: 'última hora', tone: 'error', icon: 'alarm' };
  if (ask === 'due') return { label: 'entregar hoje', tone: 'error', icon: 'send' };
  if (ask === 'rec') return { label: 'bom dia para entregar', tone: 'warning', icon: 'send' };
  if (t.run?.status === 'running') return { label: t.run.step || 'resolvendo', tone: 'primary', icon: 'progress_activity' };
  if (t.run?.status === 'failed') return { label: 'resolução falhou', tone: 'error', icon: 'error' };
  if (t.ready && t.late) return { label: 'atrasada, mas pronta', tone: 'warning', icon: 'send' };
  if (t.ready && t.rec) return { label: `entregar ${dayMonth(t.rec)}`, tone: 'success', icon: 'event_available' };
  if (t.ready) return { label: 'pronta', tone: 'success', icon: 'task_alt' };
  if (t.late) return { label: 'atrasada', tone: 'error', icon: 'schedule' };
  return { label: t.auto ? 'na fila da IA' : 'é com você', tone: 'neutral', icon: t.auto ? 'hourglass_top' : 'person' };
}

type Filter = 'pendentes' | 'entregues' | 'tudo';

export function Atividades() {
  const { data, error, loading, refresh, refreshing } = usePessoal();
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState<string | null>(null);
  const d = isData(data) ? data : null;

  // Com pedido em andamento, acompanha de perto; fora isso, o relógio anda a cada minuto
  const busy = !!d?.commands?.some((c) => c.status === 'queued' || c.status === 'running');
  useEffect(() => {
    const id = setInterval(() => { setNow(Date.now()); if (document.visibilityState === 'visible') refresh(); }, busy ? 5000 : 30_000);
    return () => clearInterval(id);
  }, [busy, refresh]);

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <IconButton icon="arrow_back" label="Voltar" onClick={() => back('/voce')} />
        <span className="text-sm font-medium text-on-surface-variant">Você</span>
      </div>
      <TopTitle
        title="Atividades"
        sub={d ? <span className="inline-flex items-center gap-1.5"><Icon name="school" size={16} />Classroom · atualizado {timeAgo(d.generated)}</span> : 'Classroom'}
        right={<IconButton icon={refreshing ? 'progress_activity' : 'refresh'} label="Atualizar" onClick={refresh} />}
      />
      {loading && <div className="flex flex-col gap-4"><Skeleton className="h-28" /><Skeleton className="h-72" /></div>}
      {error && data && <p role="status" className="mb-4 rounded-2xl bg-error-container p-4 text-on-error-container">Não foi possível atualizar: {error.message}. Exibindo o último retrato recebido.</p>}
      {error && !data && <Card className="rounded-2xl"><Empty icon="cloud_off" title="Não deu para abrir as atividades">{error.message}</Empty></Card>}
      {data === null && <Card className="rounded-2xl"><Empty icon="lock" title="Página pessoal">Este painel só existe para a conta do dono.</Empty></Card>}
      {data && !isData(data) && <Card className="rounded-2xl"><Empty icon="sync" title="Nada enviado ainda">No computador, rode <code>supaco pessoal on</code>.</Empty></Card>}
      {d && <Board d={d} now={now} onOpen={setOpen} />}
      <AnimatePresence>
        {d && open && <TaskSheet key={open} d={d} id={open} now={now} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </>
  );
}

function Board({ d, now, onOpen }: { d: Pessoal; now: number; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>('pendentes');
  const [query, setQuery] = useState('');
  const delivered = d.delivered ?? [];
  const urgent = priorityTasks(d.pending.filter((t) => askOf(t, now) !== ''), now);
  const ready = d.pending.filter((t) => t.ready).length;
  const running = d.pending.filter((t) => t.run?.status === 'running').length;
  const q = query.trim().toLowerCase();
  const match = (s: { title: string; course: string }) => !q || s.title.toLowerCase().includes(q) || s.course.toLowerCase().includes(q);
  const pending = priorityTasks(d.pending.filter(match), now);
  const done = delivered.filter(match);
  const health = monitorHealth(d, now);
  const monitorOk = health.ok;

  return (
    <Stagger className="flex flex-col gap-6">
      <Item>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon="send" label="Precisam de atenção" value={urgent.length} highlight={urgent.length > 0} />
          <Stat icon="task_alt" label="Prontas" value={ready} sub="resolvidas pela IA" />
          <Stat icon="smart_toy" label="Resolvendo" value={running} sub={d.stats.total ? `${Math.round(d.stats.successRate)}% de execuções concluídas` : undefined} />
          <Stat icon="inventory_2" label="Entregues" value={delivered.length} sub={d.stats.streak ? `${d.stats.streak} dias seguidos` : undefined} />
        </div>
        <p className={cx('mt-3 flex items-center gap-2 px-1 text-sm', monitorOk ? 'text-on-surface-variant' : 'text-error')}>
          <span className={cx('size-2 rounded-full', monitorOk ? 'animate-pulse bg-success' : 'bg-error')} />
          {health.label} · última consulta {timeAgo(d.monitor.lastSync)}
        </p>
        <p className="mt-1 px-1 text-sm text-on-surface-variant" role="status">{health.detail}</p>
      </Item>
      <PriorityRadar tasks={d.pending} now={now} onOpen={onOpen} />

      {urgent.length > 0 && (
        <Item>
          <h2 className="mb-3 flex items-center gap-2 px-1 text-[22px] leading-7 font-medium tracking-tight"><Icon name="bolt" fill className="text-primary" />Não deixe passar</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {urgent.map((t) => <QuickDeliver key={t.id} t={t} d={d} now={now} onOpen={() => onOpen(t.id)} />)}
          </div>
        </Item>
      )}

      <Item>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented<Filter> value={filter} onChange={setFilter} options={[
            { value: 'pendentes', label: `Pendentes · ${d.pending.length}` },
            { value: 'entregues', label: `Entregues · ${delivered.length}` },
            { value: 'tudo', label: 'Tudo' },
          ]} />
          <label className="flex h-11 items-center gap-2 rounded-full bg-surface-container-high px-4 sm:w-72">
            <Icon name="search" size={20} className="text-on-surface-variant" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar atividade ou matéria"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-on-surface-variant" />
          </label>
        </div>

        {filter !== 'entregues' && (
          pending.length === 0
            ? <Card className="rounded-2xl"><Empty icon="celebration" title={q ? 'Nada encontrado' : 'Nada pendente'}>{q ? '' : 'Tudo entregue no Classroom.'}</Empty></Card>
            : <div className="grid gap-3 md:grid-cols-2">{pending.map((t) => <TaskCard key={t.id} t={t} d={d} now={now} onOpen={() => onOpen(t.id)} />)}</div>
        )}
        {filter === 'tudo' && done.length > 0 && <h3 className="mt-6 mb-3 px-1 text-sm font-medium text-on-surface-variant">Entregues</h3>}
        {filter !== 'pendentes' && (
          done.length === 0
            ? filter === 'entregues' && <Card className="rounded-2xl"><Empty icon="inventory_2" title="Nenhuma entrega ainda" /></Card>
            : <div className="grid gap-3 md:grid-cols-2">{done.map((x) => <DeliveredCard key={x.id} x={x} d={d} onOpen={() => onOpen(x.id)} />)}</div>
        )}
      </Item>
    </Stagger>
  );
}

function PriorityRadar({ tasks, now, onOpen }: { tasks: Task[]; now: number; onOpen: (id: string) => void }) {
  const ordered = priorityTasks(tasks, now);
  const overdue = tasks.filter(t => t.due > 0 && t.due <= now).length;
  const next = ordered[0];
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() + i);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    return { start, tasks: ordered.filter(t => t.due >= start.getTime() && t.due < end.getTime()) };
  });
  return <Item><Card className="rounded-3xl p-5">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon name="radar" />Radar de prazos</h2>
    <p className="mt-1 text-sm text-on-surface-variant">{overdue ? `${overdue} atrasada(s) ainda precisam de atenção. ` : ''}Sua semana e o próximo passo, sem confundir resolução com entrega.</p>
    <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Atividades por dia">
      {days.map(({ start, tasks: items }) => <div key={start.toISOString()} className={cx('rounded-xl p-2 text-center', items.length ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high')}>
        <p className="text-xs">{start.toLocaleDateString('pt-BR', { weekday: 'short' })}</p><p className="mt-1 text-xl font-semibold">{items.length}</p>
      </div>)}
    </div>
    {next && <button onClick={() => onOpen(next.id)} className="state mt-4 w-full rounded-2xl bg-surface-container-high p-4 text-left">
      <span className="text-xs font-medium text-primary">PRÓXIMO PASSO</span><p className="font-semibold">{next.title}</p>
      <p className="mt-1 text-sm text-on-surface-variant">{next.ready ? 'Revise os arquivos e confirme a entrega.' : next.run?.status === 'failed' ? 'Confira a falha da resolução e retome pelo PC.' : 'Leia o enunciado e prepare a resposta.'} {dueLabel(next.due, now)}</p>
    </button>}
  </Card></Item>;
}

function Stat({ icon, label, value, sub, highlight }: { icon: string; label: string; value: number; sub?: string; highlight?: boolean }) {
  return (
    <Card className={cx('relative overflow-hidden rounded-2xl p-4', highlight && 'bg-primary-container text-on-primary-container')}>
      <Icon name={icon} size={22} fill className={cx(highlight ? '' : 'text-primary')} />
      <p className="mt-3 text-[34px] leading-none font-semibold tabular">{value}</p>
      <p className="mt-1 text-sm font-medium">{label}</p>
      {sub && <p className="text-xs opacity-70">{sub}</p>}
    </Card>
  );
}

function CourseChip({ course }: { course: string }) {
  const t = TONES[toneFor(course)];
  return <span className={cx('inline-flex max-w-full items-center truncate rounded-full px-2.5 py-0.5 text-xs font-semibold', t.container, t.onContainer)}>{course}</span>;
}

/** Passos da atividade: chegou → resolvida → dia recomendado → entregue. */
function Steps({ t, now }: { t: Task; now: number }) {
  const steps = [
    { label: 'Chegou', on: true },
    { label: 'Resolvida', on: !!t.ready, live: t.run?.status === 'running' },
    { label: 'Dia de entregar', on: !!t.rec && now >= t.rec },
    { label: 'Entregue', on: false },
  ];
  return (
    <div className="flex items-center gap-1.5" aria-label="Andamento">
      {steps.map((s, i) => (
        <div key={s.label} className="flex flex-1 items-center gap-1.5" title={s.label}>
          <span className={cx('h-1.5 flex-1 rounded-full', s.on ? 'bg-primary' : s.live ? 'animate-pulse bg-primary/50' : 'bg-surface-container-highest')} />
          {i === steps.length - 1 && <Icon name="flag" size={14} className={s.on ? 'text-primary' : 'text-on-surface-variant opacity-50'} />}
        </div>
      ))}
    </div>
  );
}

function TaskCard({ t, d, now, onOpen }: { t: Task; d: Pessoal; now: number; onOpen: () => void }) {
  const p = phaseOf(t, now);
  const files = d.files?.[t.id] ?? [];
  const cmd = activeCommand(d, t.id);
  return (
    <m.article layout whileHover={{ y: -2 }} transition={{ duration: 0.2, ease: EMPHASIZED }}
      className="group flex flex-col gap-3 rounded-2xl bg-surface-container p-4">
      <button onClick={onOpen} className="flex flex-col gap-2 text-left">
        <div className="flex items-start justify-between gap-3">
          <CourseChip course={t.course} />
          <Badge tone={p.tone}><Icon name={p.icon} size={14} />{p.label}</Badge>
        </div>
        <h3 className="text-lg leading-6 font-semibold tracking-tight group-hover:underline">{t.title}</h3>
        <p className={cx('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', (t.due > 0 && t.due <= now) ? 'text-error' : 'text-on-surface-variant')}>
          <span className="inline-flex items-center gap-1"><Icon name="event" size={16} />{dueLabel(t.due, now)}</span>
          {!!t.points && <span className="inline-flex items-center gap-1 text-on-surface-variant"><Icon name="star" size={16} />{t.points} pts</span>}
          {files.length > 0 && <span className="inline-flex items-center gap-1 text-on-surface-variant"><Icon name="description" size={16} />{plural(files.length, 'arquivo', 'arquivos')}</span>}
        </p>
      </button>
      <Steps t={t} now={now} />
      <div className="flex flex-wrap items-center gap-2">
        {t.ready && <DeliverButtons t={t} cmd={cmd} compact />}
        <a href={t.link} target="_blank" rel="noreferrer" className="state ml-auto inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-primary">
          Classroom<Icon name="open_in_new" size={16} />
        </a>
      </div>
    </m.article>
  );
}

function QuickDeliver({ t, d, now, onOpen }: { t: Task; d: Pessoal; now: number; onOpen: () => void }) {
  const ask = askOf(t, now);
  const cmd = activeCommand(d, t.id);
  const hot = ask === 'due' || ask === 'last' || ask === 'overdue';
  return (
    <m.div layout className={cx('relative overflow-hidden rounded-3xl p-5', hot ? 'bg-error-container text-on-error-container' : 'bg-tertiary-container text-on-tertiary-container')}>
      <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-current opacity-[0.06]" aria-hidden />
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-80">
        <Icon name={hot ? 'alarm' : 'send'} size={16} fill />{hot ? dueLabel(t.due, now) : 'Dia recomendado para entregar'}
      </p>
      <button onClick={onOpen} className="mt-2 block text-left">
        <h3 className="text-xl leading-7 font-semibold tracking-tight">{t.title}</h3>
        <p className="mt-0.5 text-sm opacity-80">{t.course}{t.points ? ` · ${t.points} pts` : ''}</p>
      </button>
      <div className="mt-4">{t.ready ? <DeliverButtons t={t} cmd={cmd} /> : <Button href={t.link} icon="open_in_new">Abrir atividade no Classroom</Button>}</div>
    </m.div>
  );
}

const CMD_TEXT: Record<Command['status'], { icon: string; text: string }> = {
  queued: { icon: 'schedule_send', text: 'Pedido enviado: esperando o PC' },
  running: { icon: 'progress_activity', text: 'O PC está entregando' },
  done: { icon: 'task_alt', text: 'Feito' },
  failed: { icon: 'error', text: 'Não deu certo' },
};

/** Entregar (o PC anexa e entrega sozinho) ou revisar (o PC abre com os anexos e para antes). */
function DeliverButtons({ t, cmd, compact }: { t: Task; cmd?: Command; compact?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');

  const ask = async (action: 'send' | 'review') => {
    setSending(true);
    setErr('');
    try {
      await requestDelivery(t.id, action);
      setConfirm(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'falhou');
    } finally {
      setSending(false);
    }
  };

  if (cmd && (cmd.status === 'queued' || cmd.status === 'running')) {
    const s = CMD_TEXT[cmd.status];
    return (
      <span className={cx('inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium',
        'bg-primary text-on-primary')}>
        <Icon name={s.icon} size={18} className={cmd.status === 'running' ? 'animate-spin' : ''} />
        {cmd.detail && cmd.status !== 'queued' ? cmd.detail : s.text}
      </span>
    );
  }
  if (!confirm) {
    return <div className="flex flex-col gap-2">{cmd && <p role="status" className="text-sm">{cmd.detail || CMD_TEXT[cmd.status].text}</p>}<Button icon="bolt" size={compact ? 'sm' : 'md'} onClick={() => setConfirm(true)}>{cmd?.status === 'failed' ? 'Revisar e tentar novamente' : 'Entregar agora'}</Button></div>;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm opacity-90">O PC precisa estar ligado e conectado. O pedido expira em 15 minutos se não for recebido. Confira o Classroom antes de repetir uma entrega não confirmada.</p>
      <div className="flex flex-wrap gap-2">
        <Button icon="send" size="sm" onClick={() => ask('send')} disabled={sending}>Entregar sozinho</Button>
        <Button icon="visibility" size="sm" variant="tonal" onClick={() => ask('review')} disabled={sending}>Abrir para revisar</Button>
        <Button size="sm" variant="text" onClick={() => setConfirm(false)} className="!text-current">Cancelar</Button>
      </div>
      {err && <p className="text-xs text-error">{err}</p>}
    </div>
  );
}

function DeliveredCard({ x, d, onOpen }: { x: Delivered; d: Pessoal; onOpen: () => void }) {
  const pct = x.grade !== undefined && x.max ? x.grade / x.max : null;
  const files = d.files?.[x.id]?.length ?? 0;
  return (
    <m.button layout onClick={onOpen} whileHover={{ y: -2 }} className="flex items-center gap-4 rounded-2xl bg-surface-container p-4 text-left">
      <div className="relative grid size-14 shrink-0 place-items-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--md-secondary-container)" strokeWidth="3.5" />
          {pct !== null && <circle cx="18" cy="18" r="15.5" fill="none" strokeLinecap="round" strokeWidth="3.5"
            stroke={pct < 0.6 ? 'var(--md-error)' : 'var(--md-primary)'} strokeDasharray={`${pct * 97.4} 97.4`} />}
        </svg>
        {pct !== null
          ? <span className="text-sm font-semibold tabular">{x.grade}</span>
          : <Icon name={x.state === 'returned' ? 'assignment_return' : 'check'} className="text-primary" />}
      </div>
      <div className="min-w-0 flex-1">
        <CourseChip course={x.course} />
        <p className="mt-1 truncate font-semibold">{x.title}</p>
        <p className="truncate text-sm text-on-surface-variant">
          {x.grade !== undefined ? `Nota ${x.grade}${x.max ? `/${x.max}` : ''} · ` : x.state === 'returned' ? 'Devolvida · ' : 'Entregue · '}
          {x.at ? timeAgo(x.at) : ''}{x.run ? ` · ${TOOL[x.run.tool] ?? x.run.tool}` : ''}{files ? ` · ${plural(files, 'arquivo', 'arquivos')}` : ''}
        </p>
      </div>
      {x.late && <Badge tone="warning">atrasada</Badge>}
    </m.button>
  );
}

// ---------- Folha da atividade: detalhes e documentos ----------

function TaskSheet({ d, id, now, onClose }: { d: Pessoal; id: string; now: number; onClose: () => void }) {
  const task = d.pending.find((t) => t.id === id) ?? d.ignored.find((t) => t.id === id);
  const done = d.delivered?.find((x) => x.id === id);
  const files = useMemo(() => d.files?.[id] ?? [], [d.files, id]);
  const title = task?.title ?? done?.title ?? '';
  const course = task?.course ?? done?.course ?? '';
  const link = task?.link ?? done?.link ?? '';
  const events = d.events.filter((e) => e.taskId === id);
  const [tab, setTab] = useState<'arquivos' | 'detalhes'>(files.length ? 'arquivos' : 'detalhes');
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title}>
      <m.div className="absolute inset-0 bg-black/50" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
      <m.div
        initial={{ opacity: 0, y: 48, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 32, scale: 0.98 }} transition={{ duration: 0.35, ease: EMPHASIZED }}
        className="relative flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-container-high text-on-surface sm:h-[88dvh] sm:max-w-5xl sm:rounded-3xl">
        <div className="mx-auto mt-3 h-1 w-8 shrink-0 rounded-full bg-outline-variant sm:hidden" aria-hidden />
        <header className="flex items-start gap-3 px-6 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <CourseChip course={course} />
            <h2 className="mt-1.5 text-2xl leading-8 font-semibold tracking-tight">{title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {task && <Badge tone={phaseOf(task, now).tone}><Icon name={phaseOf(task, now).icon} size={14} />{phaseOf(task, now).label}</Badge>}
              {done && <Badge tone="success"><Icon name="task_alt" size={14} />{done.grade !== undefined ? `nota ${done.grade}${done.max ? `/${done.max}` : ''}` : 'entregue'}</Badge>}
              {task && <span className="text-sm text-on-surface-variant">{dueLabel(task.due, now)}</span>}
            </div>
          </div>
          <IconButton icon="close" label="Fechar" onClick={onClose} />
          <button ref={closeRef} className="sr-only" onClick={onClose}>Fechar</button>
        </header>

        <div className="flex items-center justify-between gap-3 px-6 pb-3">
          <Segmented value={tab} onChange={setTab} options={[
            { value: 'arquivos', label: `Arquivos · ${files.length}`, icon: 'folder_open' },
            { value: 'detalhes', label: 'Detalhes', icon: 'info' },
          ]} />
          {link && <Button href={link} variant="text" icon="open_in_new" size="sm">Classroom</Button>}
        </div>

        <div className="min-h-0 flex-1 overflow-hidden border-t border-outline-variant/40">
          {tab === 'arquivos'
            ? <Files id={id} files={files} />
            : (
              <div className="h-full overflow-y-auto px-6 py-5">
                {task?.ready && <div className="mb-6 rounded-2xl bg-surface-container p-4"><p className="mb-3 font-medium">Entrega rápida</p><DeliverButtons t={task} cmd={activeCommand(d, id)} /></div>}
                {task?.description && <section className="mb-6"><h3 className="mb-2 font-semibold">Enunciado</h3><p className="whitespace-pre-wrap text-sm leading-6">{task.description}</p></section>}
                {!!task?.materials?.length && <section className="mb-6"><h3 className="mb-2 font-semibold">Material do professor</h3><ul className="flex flex-col gap-2">{task.materials.filter(m => /^https?:\/\//.test(m.url)).map((m, i) => <li key={`${m.url}-${i}`}><a className="text-primary underline" href={m.url} target="_blank" rel="noreferrer">{m.title || m.url}</a></li>)}</ul></section>}
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  {task && <Info label="Prazo" value={task.due ? `${dayMonth(task.due)}, ${hhmm(task.due)}` : 'sem prazo'} />}
                  {task?.rec && <Info label="Entrega recomendada" value={`${dayMonth(task.rec)}, ${hhmm(task.rec)}`} />}
                  {task && <Info label="Tipo" value={task.kindLabel} />}
                  {!!task?.points && <Info label="Pontos" value={`${task.points}`} />}
                  {(task?.run ?? done?.run) && <Info label="Resolvida por" value={`${TOOL[(task?.run ?? done?.run)!.tool] ?? (task?.run ?? done?.run)!.tool} · ${timeAgo(((task?.run ?? done?.run)!.finished || (task?.run ?? done?.run)!.started))}`} />}
                  {done?.at && <Info label="Entregue" value={`${timeAgo(done.at)}${done.late ? ' (depois do prazo)' : ''}`} />}
                  {task?.run?.error && <Info label="Erro da resolução" value={task.run.error} />}
                </dl>
                {events.length > 0 && (
                  <>
                    <p className="mt-8 mb-3 text-sm font-medium text-on-surface-variant">Histórico</p>
                    <ol className="relative flex flex-col gap-4 border-l border-outline-variant pl-5">
                      {events.map((e) => (
                        <li key={e.seq} className="relative">
                          <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-primary" />
                          <p className="text-sm font-medium">{e.subtitle?.split(' · ').slice(1).join(' · ') || e.title}</p>
                          <p className="text-xs text-on-surface-variant">{timeAgo(e.at)}</p>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </div>
            )}
        </div>
      </m.div>
    </div>,
    document.body,
  );
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-on-surface-variant uppercase">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

function fileIcon(f: FileItem) {
  if (f.type.includes('pdf')) return 'picture_as_pdf';
  if (f.type.startsWith('image/')) return 'image';
  if (f.type.includes('markdown')) return 'article';
  if (f.type.startsWith('text/')) return 'code';
  if (/\.(docx?|odt)$/i.test(f.path)) return 'description';
  if (/\.(zip|rar|7z|tar|gz)$/i.test(f.path)) return 'folder_zip';
  return 'draft';
}
const size = (b: number) => (b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1024 ** 2).toFixed(1)} MB`);

/** Lista à esquerda (entrega primeiro, rascunhos depois) e o visualizador à direita. */
function Files({ id, files }: { id: string; files: FileItem[] }) {
  const first = files.find((f) => f.path.startsWith('entrega/') && f.type.includes('pdf')) ?? files.find((f) => !f.big) ?? files[0];
  const [sel, setSel] = useState<FileItem | undefined>(first);
  const [mobileView, setMobileView] = useState(false);
  if (!files.length) return <div className="p-6"><Empty icon="folder_off" title="Sem arquivos">Esta atividade ainda não tem arquivos no PC.</Empty></div>;

  const groups: [string, FileItem[]][] = [
    ['Entrega', files.filter((f) => f.path.startsWith('entrega/'))],
    ['Rascunhos', files.filter((f) => f.path.startsWith('trabalho/'))],
  ];
  return (
    <div className="flex h-full">
      <aside className={cx('w-full shrink-0 overflow-y-auto border-r border-outline-variant/40 p-3 sm:block sm:w-72', mobileView && 'hidden')}>
        {groups.filter(([, list]) => list.length).map(([name, list]) => (
          <div key={name} className="mb-4">
            <p className="mb-1 px-3 text-xs font-semibold tracking-wide text-on-surface-variant uppercase">{name}</p>
            {list.map((f) => (
              <button key={f.path} onClick={() => { setSel(f); setMobileView(true); }}
                className={cx('state flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left', sel?.path === f.path && 'bg-secondary-container text-on-secondary-container')}>
                <Icon name={fileIcon(f)} size={20} fill className={f.type.includes('pdf') ? 'text-error' : 'text-primary'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{f.path.split('/').slice(1).join('/')}</span>
                  <span className="block text-xs text-on-surface-variant">{size(f.size)}{f.big ? ' · grande demais' : !f.up ? ' · enviando…' : ''}</span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section className={cx('min-w-0 flex-1 flex-col bg-surface-container-low', mobileView ? 'flex' : 'hidden sm:flex')}>
        {sel && <Viewer key={`${sel.path}@${sel.mod}`} id={id} f={sel} onBack={() => setMobileView(false)} />}
      </section>
    </div>
  );
}

function Viewer({ id, f, onBack }: { id: string; f: FileItem; onBack: () => void }) {
  const [url, setUrl] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const isText = f.type.startsWith('text/');
  const viewable = isText || f.type.includes('pdf') || f.type.startsWith('image/');

  useEffect(() => {
    if (f.big || !f.up) return;
    let alive = true;
    let objectUrl = '';
    fetchFile(id, f)
      .then(async (blob) => {
        if (!alive) return;
        if (isText) setText(await blob.text());
        objectUrl = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: f.type }));
        setUrl(objectUrl);
      })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : 'falhou'));
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id, f, isText]);

  const name = f.path.split('/').pop() ?? f.path;
  return (
    <>
      <div className="flex items-center gap-2 border-b border-outline-variant/40 px-3 py-2">
        <IconButton icon="arrow_back" label="Voltar aos arquivos" onClick={onBack} className="sm:hidden" />
        <Icon name={fileIcon(f)} size={18} className="text-on-surface-variant" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{name}</p>
        {url && <a href={url} download={name} className="state inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-primary"><Icon name="download" size={18} />Baixar</a>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {f.big ? <Empty icon="cloud_off" title="Arquivo grande demais">Passa de 4 MB: abra no PC.</Empty>
          : !f.up ? <Empty icon="cloud_upload" title="Ainda subindo">O PC envia este arquivo na próxima atualização.</Empty>
          : err ? <Empty icon="error" title="Não deu para abrir">{err}</Empty>
          : !url ? <Skeleton className="m-4 h-[60vh]" />
          : f.type.includes('pdf') ? <iframe src={url} title={name} className="h-full w-full bg-white" />
          : f.type.startsWith('image/') ? <div className="grid h-full place-items-center p-4"><img src={url} alt={name} className="max-h-full max-w-full rounded-xl object-contain shadow-lg" /></div>
          : isText ? <pre className="min-h-full p-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">{text}</pre>
          : !viewable && <Empty icon={fileIcon(f)} title="Sem prévia para este tipo">Use “Baixar” para abrir no aparelho.</Empty>}
      </div>
    </>
  );
}
