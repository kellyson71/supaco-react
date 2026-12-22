import { useMemo, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { ApiError, get } from '../lib/api';
import { useUnidades } from '../lib/data';
import { parseDay, timeAgo } from '../lib/dates';
import { useResource } from '../lib/store';
import { nomeTurma, resumir, type Grupo, type Painel, type PessoaUso } from '../lib/painel';
import { RECURSOS, TELAS } from '../lib/telas';
import { Button, Card, Chip, CountUp, cx, EMPHASIZED, Empty, ErrorNote, Icon, SectionHeader, Skeleton, TopTitle } from '../components/ui';

const TIPO: Record<string, string> = { nota: 'Nota nova', final: 'Prova final', falta: 'Falta nova', limite: 'Limite de faltas', situacao: 'Situação da matéria', mensagem: 'Mensagem do SUAP' };
const n = (v: number) => v.toLocaleString('pt-BR');

/** Quem usa o Supaco, de onde e o quê. Só abre para a conta do dono: para as outras, a API responde que não existe. */
export function Admin() {
  const { data, error, refresh, updatedAt } = useResource('admin', async (): Promise<Painel | null> => {
    try { return await get<Painel>(`${window.location.origin}/api/uso`); }
    catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
  }, 5);
  const { data: unidades } = useUnidades();
  const [campus, setCampus] = useState<string>();
  const [turma, setTurma] = useState<string>();
  const r = useMemo(() => (data ? resumir(data, { campus, turma }) : null), [data, campus, turma]);

  if (data === null) return <Card className="mt-4 rounded-2xl"><Empty icon="search_off" title="Página não encontrada" action={<Button to="/">Ir para Hoje</Button>}>Esse endereço não existe para a sua conta.</Empty></Card>;
  if (!r || !data) return <><TopTitle title="Administração" />{error ? <ErrorNote error={error} onRetry={refresh} /> : <Skeleton className="h-96" />}</>;

  const nomeCampus = (sigla: string) => {
    const u = unidades?.find((x) => x.sigla === sigla)?.nome;
    return u ? u.replace(/^campus\s+/i, '').toLowerCase().replace(/(^|[\s-])(?!d[aeo]s?\b)\p{L}/gu, (l) => l.toUpperCase()) : sigla;
  };
  const campi = r.campi.map((c) => ({ ...c, nome: c.id ? nomeCampus(c.id) : c.nome }));
  const escolhida = turma ? r.turmas.find((t) => t.id === turma) : undefined;

  return (
    <>
      <TopTitle title="Administração" sub={updatedAt ? `Atualizado ${timeAgo(updatedAt)}` : undefined} right={<Button variant="tonal" icon="refresh" onClick={refresh}>Atualizar</Button>} />
      {!data.pessoas.length ? (
        <Card className="rounded-2xl"><Empty icon="groups" title="Ninguém contado ainda">A contagem começa na primeira vez que alguém abre esta versão do app. {data.fora > 0 && `Já há ${n(data.fora)} ${data.fora === 1 ? 'matrícula' : 'matrículas'} com avisos ou preferências guardados.`}</Empty></Card>
      ) : (
        <div className="flex flex-col gap-10">
          <div className="-mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar">
            <Chip label="Todos os campi" selected={!campus} onClick={() => { setCampus(undefined); setTurma(undefined); }} />
            {campi.filter((c) => c.id).slice(0, 12).map((c) => <Chip key={c.id} label={c.nome} selected={campus === c.id} onClick={() => { setCampus(campus === c.id ? undefined : c.id); setTurma(undefined); }} />)}
            {escolhida && <Chip label={escolhida.nome} icon="close" selected onClick={() => setTurma(undefined)} />}
          </div>

          <section className="grid gap-1 overflow-hidden rounded-2xl lg:grid-cols-[minmax(0,22rem)_1fr]">
            <div className="flex flex-col justify-between gap-8 rounded-sm bg-primary-container p-6 text-on-primary-container md:p-8">
              <p><span className="num block text-[clamp(5rem,8vw,7rem)]"><CountUp value={r.total} /></span><span className="mt-3 block text-lg font-semibold">{r.total === 1 ? 'pessoa usa' : 'pessoas usam'} o Supaco</span></p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
                <Num v={r.hoje} label="hoje" /><Num v={r.semana} label="em 7 dias" /><Num v={r.mes} label="em 30 dias" /><Num v={r.novas} label="novas na semana" />
              </dl>
            </div>
            <Dias dias={r.porDia} voltaram={r.voltaram} />
          </section>

          <div className="grid gap-x-4 gap-y-10 lg:grid-cols-2">
            {!campus && <Barras titulo="Campus" itens={campi} />}
            <Barras titulo="Cursos" itens={r.cursos} />
            <div className={campus ? undefined : 'lg:col-span-2'}><Barras titulo="Turmas" dica="Quem entrou no mesmo semestre, curso e turno. Toque para ver só ela." itens={campus || r.campi.length < 2 ? r.turmas : r.turmas.map((t) => ({ ...t, nome: `${t.nome}, ${nomeCampus(t.id.split('|')[0]) || 'sem campus'}` }))} sel={turma} onSel={(id) => setTurma(turma === id ? undefined : id)} /></div>
          </div>

          <section>
            <SectionHeader title="Telas mais abertas em 30 dias" />
            {turma && <p className="-mt-2 mb-3 text-sm text-on-surface-variant">As telas são contadas por campus, sem dizer quem abriu: aqui o filtro de turma não vale.</p>}
            {r.uso.length ? <Contagem itens={r.uso.map((u) => ({ nome: TELAS[u.nome] ?? RECURSOS[u.nome] ?? u.nome, n: u.vezes }))} /> : <p className="text-on-surface-variant">Nenhuma tela contada ainda.</p>}
          </section>

          <div className="grid gap-x-4 gap-y-10 lg:grid-cols-2">
            <section><SectionHeader title="Como usam" /><Contagem itens={r.jeito} de={r.total} /></section>
            <section>
              <SectionHeader title="Notificações em 30 dias" />
              {data.avisos.length ? <Contagem itens={data.avisos.map((a) => ({ nome: TIPO[a.tipo] ?? a.tipo, n: a.n, extra: `${Math.round((a.lidas / a.n) * 100)}% lidas` }))} /> : <p className="text-on-surface-variant">Nenhuma notificação nesse período.</p>}
              {(campus || turma) && data.avisos.length > 0 && <p className="mt-3 text-sm text-on-surface-variant">Soma de todos os campi.</p>}
            </section>
          </div>

          <Pessoas pessoas={r.pessoas} campus={nomeCampus} />
          {data.fora > 0 && <p className="-mt-5 text-sm text-on-surface-variant">Outras {n(data.fora)} {data.fora === 1 ? 'matrícula tem' : 'matrículas têm'} avisos ou preferências guardados, mas não entram na contagem: ainda não abriram esta versão ou desligaram “Contar meu uso”.</p>}
        </div>
      )}
    </>
  );
}

const Num = ({ v, label }: { v: number; label: string }) => (
  <div className="flex flex-col-reverse"><dt className="mt-1.5 text-sm font-medium">{label}</dt><dd className="num text-[2.4rem]"><CountUp value={v} /></dd></div>
);

/** Pessoas por dia: uma barra por dia, com o valor ao passar o mouse, tocar ou focar. */
function Dias({ dias, voltaram }: { dias: { ha: number; n: number }[]; voltaram: number | null }) {
  const [foco, setFoco] = useState<number | null>(null);
  const max = Math.max(1, ...dias.map((d) => d.n));
  const data = (ha: number) => { const d = new Date(); d.setDate(d.getDate() - ha); return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); };
  const visto = dias.find((d) => d.ha === foco);
  const pico = dias.reduce((a, d) => (d.n > a.n ? d : a));
  return (
    <div className="flex flex-col rounded-sm bg-surface-container-low p-6 md:p-8">
      <p className="text-lg font-semibold">Pessoas por dia</p>
      <p className="mt-0.5 min-h-5 text-sm text-on-surface-variant tabular" aria-live="polite">{visto ? `${data(visto.ha)}: ${visto.n} ${visto.n === 1 ? 'pessoa' : 'pessoas'}` : pico.n ? `Maior movimento em ${data(pico.ha)}, com ${pico.n}${voltaram !== null ? `. ${Math.round(voltaram * 100)}% de quem usou na semana anterior voltou nesta` : ''}` : 'Sem visitas nos últimos 30 dias'}</p>
      <div className="mt-6 flex min-h-48 flex-1 items-stretch gap-[2px] border-b border-outline-variant" onPointerLeave={() => setFoco(null)}>
        {dias.map((d, i) => (
          <button key={d.ha} type="button" aria-label={`${data(d.ha)}: ${d.n}`} onPointerEnter={() => setFoco(d.ha)} onFocus={() => setFoco(d.ha)} onBlur={() => setFoco(null)} onClick={() => setFoco(d.ha)} className="flex min-w-0 flex-1 cursor-default items-end">
            <m.span initial={{ height: 0 }} animate={{ height: `${(d.n / max) * 100}%` }} transition={{ duration: 0.6, ease: EMPHASIZED, delay: i * 0.012 }} className={cx('w-full rounded-t-[4px] bg-primary transition-opacity', foco !== null && foco !== d.ha && 'opacity-45')} />
          </button>
        ))}
      </div>
      <p className="mt-2 flex justify-between text-xs text-on-surface-variant tabular"><span>{data(29)}</span><span>hoje</span></p>
    </div>
  );
}

/** Grupos de pessoas: a barra inteira é o total e a parte forte é quem usou nos últimos 7 dias. */
function Barras({ titulo, dica, itens, sel, onSel }: { titulo: string; dica?: string; itens: Grupo[]; sel?: string; onSel?: (id: string) => void }) {
  const [tudo, setTudo] = useState(false);
  const max = Math.max(1, ...itens.map((i) => i.n));
  const lista = tudo ? itens : itens.slice(0, 8);
  return (
    <section>
      <SectionHeader title={titulo} />
      <p className="-mt-2 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-on-surface-variant">
        {dica && <span>{dica}</span>}
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-primary" />usou em 7 dias</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-primary/30" />o resto</span>
      </p>
      <ul className="flex flex-col gap-3.5">
        {lista.map((g) => {
          const linha = (
            <>
              <span className="flex items-baseline justify-between gap-4 text-[15px] leading-5"><span className={cx('text-left font-medium', sel === g.id && 'text-primary')}>{g.nome}</span><span className="shrink-0 tabular"><b className="font-semibold">{n(g.n)}</b> <span className="text-sm text-on-surface-variant">{g.ativos} {g.ativos === 1 ? 'ativo' : 'ativos'}</span></span></span>
              <span className="mt-1.5 flex h-3 gap-[2px]" style={{ width: `${(g.n / max) * 100}%` }}>
                {g.ativos > 0 && <span className={cx('bg-primary', g.ativos === g.n ? 'rounded-r-[4px]' : '')} style={{ flexGrow: g.ativos }} />}
                {g.ativos < g.n && <span className="rounded-r-[4px] bg-primary/30" style={{ flexGrow: g.n - g.ativos }} />}
              </span>
            </>
          );
          return <li key={g.id}>{onSel ? <button type="button" aria-pressed={sel === g.id} onClick={() => onSel(g.id)} className="block w-full cursor-pointer">{linha}</button> : linha}</li>;
        })}
      </ul>
      {itens.length > 8 && <button type="button" onClick={() => setTudo(!tudo)} className="mt-4 text-sm font-semibold text-primary">{tudo ? 'Mostrar menos' : `Mostrar os ${itens.length}`}</button>}
    </section>
  );
}

function Contagem({ itens, de }: { itens: { nome: string; n: number; extra?: string }[]; de?: number }) {
  const max = de ?? Math.max(1, ...itens.map((i) => i.n));
  return (
    <ul className="flex flex-col gap-2.5">
      {itens.map((i) => (
        <li key={i.nome} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-[15px] md:grid-cols-[minmax(0,16rem)_1fr_auto]">
          <span className="leading-5 font-medium">{i.nome}</span>
          <span className="h-3"><span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${max ? (i.n / max) * 100 : 0}%` }} /></span>
          <span className="min-w-14 text-right tabular"><b className="font-semibold">{n(i.n)}</b>{de ? <span className="ml-1.5 text-sm text-on-surface-variant">{Math.round((i.n / Math.max(1, de)) * 100)}%</span> : i.extra && <span className="ml-1.5 text-sm text-on-surface-variant">{i.extra}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

const LOTE = 50;
function Pessoas({ pessoas, campus }: { pessoas: PessoaUso[]; campus: (s: string) => string }) {
  const [busca, setBusca] = useState('');
  const [mostra, setMostra] = useState(LOTE);
  const limpa = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const achou = pessoas.filter((p) => !busca || limpa(`${p.matricula} ${campus(p.campus)} ${p.campus} ${nomeTurma(p)}`).includes(limpa(busca)));
  return (
    <section>
      <SectionHeader title={`Pessoas (${n(achou.length)})`} />
      <label className="mb-3 flex h-12 max-w-md items-center gap-3 rounded-full bg-surface-container-high px-4">
        <Icon name="search" size={22} /><span className="sr-only">Buscar pessoa</span>
        <input value={busca} onChange={(e) => { setBusca(e.target.value); setMostra(LOTE); }} placeholder="Matrícula, curso, turma ou campus" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-on-surface-variant" />
      </label>
      <div className="relative overflow-x-auto rounded-2xl bg-surface-container-low">
        <table className="w-full min-w-[52rem] text-left text-sm tabular">
          <thead className="text-on-surface-variant"><tr>{['Matrícula', 'Campus', 'Turma', 'Dias em 30', 'Última vez', 'Desde', 'Usa'].map((h) => <th key={h} className="px-4 pt-4 pb-2 font-medium first:pl-5">{h}</th>)}</tr></thead>
          <tbody>
            {achou.slice(0, mostra).map((p) => (
              <tr key={p.matricula} className="border-t border-outline-variant/40">
                <td className="py-2.5 pr-4 pl-5 font-medium">{p.matricula}</td>
                <td className="px-4 py-2.5">{campus(p.campus) || 'Sem campus'}</td>
                <td className="px-4 py-2.5">{nomeTurma(p)}</td>
                <td className="px-4 py-2.5">{p.dias.filter((d) => d < 30).length}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{timeAgo(Date.parse(p.vista_em))}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{parseDay(p.criada_em)?.toLocaleDateString('pt-BR')}</td>
                <td className="px-4 py-2.5"><Usos p={p} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!achou.length && <p className="px-5 pb-5 text-on-surface-variant">Ninguém com esse filtro.</p>}
      </div>
      {achou.length > mostra && <button type="button" onClick={() => setMostra(mostra + LOTE)} className="mt-4 text-sm font-semibold text-primary">Mostrar mais {Math.min(LOTE, achou.length - mostra)}</button>}
    </section>
  );
}

function Usos({ p }: { p: PessoaUso }) {
  const itens: [boolean, string, string][] = [
    [p.instalado, 'install_mobile', 'App instalado'], [p.push, 'notifications_active', 'Recebe push'], [p.conta === 'ligada', 'schedule_send', 'Conferência com o app fechado'],
    [p.conta === 'erro', 'link_off', 'Conferência parada: a sessão venceu'], [p.tom === 'zueira', 'celebration', 'Modo zueira'],
  ];
  const tem = itens.filter(([on]) => on);
  return <span className="flex gap-2 text-on-surface-variant">{tem.length ? tem.map(([, icon, label]) => <span key={icon} title={label}><Icon name={icon} size={19} /><span className="sr-only">{label}</span></span>) : <span>navegador</span>}</span> as ReactNode;
}
