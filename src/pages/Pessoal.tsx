import { useState, type ReactNode } from 'react';
import { askOf, usePessoal, type Pessoal as Data, type Task } from '../lib/pessoal';
import { back } from '../lib/router';
import { relativeDay, shortDate, timeAgo } from '../lib/dates';
import { Badge, Card, cx, Empty, Icon, IconButton, Item, SectionHeader, Skeleton, Stagger, Tap, TopTitle } from '../components/ui';

// Painel pessoal: o que o supaco-cli está fazendo com as atividades do Classroom (resolvidas,
// para entregar, notas). Só aparece para o dono; para qualquer outra conta a rota não existe.

const TOOL: Record<string, string> = { claude: 'Claude', agy: 'Gemini', codex: 'Codex' };
const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dueText = (ts: number) => (ts ? `${relativeDay(new Date(ts))}, ${hhmm(ts)}` : 'sem prazo');

function status(t: Task, now: number): { label: string; tone: 'neutral' | 'primary' | 'error' | 'warning' | 'success'; icon: string } {
  const ask = askOf(t, now);
  if (ask === 'last') return { label: 'última hora para entregar', tone: 'error', icon: 'alarm' };
  if (ask === 'due') return { label: 'entregar hoje', tone: 'error', icon: 'send' };
  if (ask === 'rec') return { label: 'bom dia para entregar', tone: 'warning', icon: 'send' };
  if (t.run?.status === 'running') return { label: t.run.step || t.run.phase || 'resolvendo', tone: 'primary', icon: 'progress_activity' };
  if (t.run?.status === 'failed') return { label: 'resolução falhou', tone: 'error', icon: 'error' };
  if (t.ready && t.rec) return { label: `pronta · entregar ${shortDate(new Date(t.rec))}`, tone: 'success', icon: 'task_alt' };
  if (t.ready) return { label: 'pronta', tone: 'success', icon: 'task_alt' };
  if (t.late) return { label: 'atrasada', tone: 'error', icon: 'schedule' };
  return { label: t.auto ? 'na fila da IA' : `${t.kindLabel.toLowerCase()}, é com você`, tone: 'neutral', icon: t.auto ? 'hourglass_top' : 'person' };
}

export function Pessoal() {
  const { data, error, loading, refresh, refreshing } = usePessoal();
  const now = Date.now();

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <IconButton icon="arrow_back" label="Voltar" onClick={() => back('/voce')} />
        <span className="text-sm font-medium text-on-surface-variant">Você</span>
      </div>
      <TopTitle
        title="Atividades"
        sub={data && !('empty' in data && data.empty) && data ? `Painel pessoal · ${timeAgo((data as Data).generated)}` : 'Painel pessoal'}
        right={<IconButton icon={refreshing ? 'progress_activity' : 'refresh'} label="Atualizar" onClick={refresh} />}
      />
      {loading && <Skeleton className="h-96" />}
      {error && !data && <Card className="rounded-2xl"><Empty icon="cloud_off" title="Não deu para abrir o painel">{error.message}</Empty></Card>}
      {data === null && <Card className="rounded-2xl"><Empty icon="lock" title="Página pessoal">Este painel só existe para a conta do dono.</Empty></Card>}
      {data && 'empty' in data && data.empty && (
        <Card className="rounded-2xl"><Empty icon="sync" title="Nada enviado ainda">No computador, rode <code>supaco pessoal on</code>.</Empty></Card>
      )}
      {data && !('empty' in data && data.empty) && <Board data={data as Data} now={now} />}
    </>
  );
}

function Board({ data, now }: { data: Data; now: number }) {
  const [showIgnored, setShowIgnored] = useState(false);
  const toDeliver = data.pending.filter((t) => askOf(t, now) !== '').length;
  const ready = data.pending.filter((t) => t.ready).length;
  const monitorOk = data.monitor.daemon && !data.monitor.error && data.monitor.auth === 'ok';

  return (
    <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Item className="lg:col-span-12">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Pendentes" value={data.pending.length} icon="assignment" />
          <Stat label="Para entregar" value={toDeliver} icon="send" tone={toDeliver ? 'error' : undefined} />
          <Stat label="Prontas" value={ready} icon="task_alt" />
          <Stat label="Feitas pela IA" value={data.stats.completed} icon="smart_toy" sub={data.stats.total ? `${Math.round(data.stats.successRate)}% de acerto` : undefined} />
          <Stat label="Sequência" value={data.stats.streak} icon="local_fire_department" sub="dias com resolução" />
        </div>
        <p className={cx('mt-3 flex items-center gap-2 px-1 text-sm', monitorOk ? 'text-on-surface-variant' : 'text-error')}>
          <Icon name={monitorOk ? 'radar' : 'warning'} size={18} />
          {monitorOk ? `Monitor ativo · última verificação ${timeAgo(data.monitor.lastSync)}`
            : !data.monitor.daemon ? 'Monitor parado no computador'
            : data.monitor.auth !== 'ok' ? 'Classroom desconectado no computador'
            : `Monitor com erro: ${data.monitor.error}`}
        </p>
      </Item>

      <Item className="lg:col-span-7">
        <SectionHeader title="Pendentes" icon="pending_actions" />
        {data.pending.length === 0
          ? <Card className="rounded-2xl"><Empty icon="celebration" title="Tudo entregue" /></Card>
          : <List>{data.pending.map((t) => <TaskRow key={t.id} t={t} now={now} />)}</List>}
        {data.ignored.length > 0 && (
          <button onClick={() => setShowIgnored(!showIgnored)} className="mt-2 px-1 text-sm text-on-surface-variant underline-offset-2 hover:underline">
            {showIgnored ? 'Esconder' : 'Mostrar'} {data.ignored.length} {data.ignored.length === 1 ? 'ignorada' : 'ignoradas'}
          </button>
        )}
        {showIgnored && <div className="mt-2 opacity-70"><List>{data.ignored.map((t) => <TaskRow key={t.id} t={t} now={now} />)}</List></div>}
      </Item>

      <Item className="flex flex-col gap-4 lg:col-span-5">
        <div>
          <SectionHeader title="Notas recentes" icon="grade" />
          {data.grades.length === 0
            ? <Card className="rounded-2xl px-4 py-5 text-sm text-on-surface-variant">Nenhuma nota nas últimas duas semanas.</Card>
            : (
              <List>
                {data.grades.map((g) => {
                  const pct = g.max ? g.grade / g.max : null;
                  return (
                    <Row key={g.id} href={g.link} icon="grade" title={g.title} sub={`${g.course} · ${timeAgo(g.at)}`}
                      right={<Badge tone={pct !== null && pct < 0.6 ? 'warning' : 'success'}>{g.grade}{g.max ? `/${g.max}` : ''}</Badge>} />
                  );
                })}
              </List>
            )}
        </div>
        <div>
          <SectionHeader title="Linha do tempo" icon="history" />
          <List>
            {data.events.slice(0, 8).map((e) => (
              <Row key={e.seq} icon={eventIcon(e.kind)} title={e.title} sub={`${e.subtitle ?? ''} · ${timeAgo(e.at)}`} />
            ))}
          </List>
        </div>
      </Item>

      <Item className="lg:col-span-12">
        <SectionHeader title="Feitas" icon="done_all" />
        {data.solved.length === 0
          ? <Card className="rounded-2xl px-4 py-5 text-sm text-on-surface-variant">Nenhuma resolução ainda.</Card>
          : (
            <List>
              {data.solved.map((s) => (
                <Row key={s.id} href={s.link} icon={s.run?.status === 'failed' ? 'error' : 'task_alt'} title={s.title}
                  sub={`${s.course}${s.run ? ` · ${TOOL[s.run.tool] ?? s.run.tool} · ${timeAgo(s.run.finished || s.run.started)}` : ''}`}
                  right={<Badge tone={s.run?.status === 'failed' ? 'error' : s.open ? 'warning' : 'success'}>{s.run?.status === 'failed' ? 'falhou' : s.open ? 'falta entregar' : 'entregue'}</Badge>} />
              ))}
            </List>
          )}
      </Item>
    </Stagger>
  );
}

function eventIcon(kind: string) {
  return ({
    new: 'add_task', updated: 'edit_calendar', due_soon: 'alarm', turned_in: 'task_alt', graded: 'grade', returned: 'assignment_return',
    started: 'smart_toy', done: 'check_circle', failed: 'error', auth: 'link_off', reconnect: 'link',
    deliver_rec: 'send', deliver_due: 'send', deliver_open: 'open_in_browser', deliver_ok: 'task_alt', deliver_fail: 'error', suap_grade: 'grade',
  } as Record<string, string>)[kind] ?? 'school';
}

function Stat({ label, value, icon, sub, tone }: { label: string; value: number; icon: string; sub?: string; tone?: 'error' }) {
  return (
    <Card className={cx('rounded-2xl p-4', tone === 'error' && value > 0 && 'bg-error-container text-on-error-container')}>
      <Icon name={icon} size={20} className="opacity-70" />
      <p className="mt-2 text-3xl font-semibold tabular">{value}</p>
      <p className="text-sm font-medium">{label}</p>
      {sub && <p className="text-xs opacity-70">{sub}</p>}
    </Card>
  );
}

function List({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 overflow-hidden rounded-2xl">{children}</div>;
}

function Row({ icon, title, sub, right, href }: { icon: string; title: string; sub?: string; right?: ReactNode; href?: string }) {
  const body = (
    <div className="flex items-center gap-4 bg-surface-container px-4 py-3">
      <Icon name={icon} className="shrink-0 text-on-surface-variant" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        {sub && <p className="truncate text-sm text-on-surface-variant">{sub}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
  return href ? <Tap href={href} className="rounded-sm">{body}</Tap> : <div className="rounded-sm">{body}</div>;
}

function TaskRow({ t, now }: { t: Task; now: number }) {
  const s = status(t, now);
  return (
    <Row href={t.link} icon={s.icon} title={t.title} sub={`${t.course} · ${dueText(t.due)}${t.points ? ` · ${t.points} pts` : ''}`}
      right={<Badge tone={s.tone}>{s.label}</Badge>} />
  );
}
