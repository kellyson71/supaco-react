import { useMemo, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { ApiError, get } from '../lib/api';
import { useUnidades } from '../lib/data';
import { parseDay, timeAgo } from '../lib/dates';
import { useResource } from '../lib/store';
import { photoUrl } from '../lib/suap';
import { ORIGENS, PORTAS, resumirFunil, type LinhaFunil, type Origem, type Porta } from '../lib/funil';
import { nomeTurma, resumir, retencao, TIPOS_SUGESTAO, type Grupo, type Painel, type PessoaUso, type Sugestao, type TipoSugestao } from '../lib/painel';
import { RECURSOS, TELAS } from '../lib/telas';
import { Button, Card, Chip, CountUp, cx, EMPHASIZED, Empty, ErrorNote, Icon, Ring, SectionHeader, Shape, Skeleton, TopTitle } from '../components/ui';

const n = (v: number) => v.toLocaleString('pt-BR');
const pct = (parte: number, todo: number) => (todo ? Math.round((parte / todo) * 100) : 0);

const AVISOS: Record<string, [string, string]> = {
  nota: ['Nota nova', 'grade'], final: ['Prova final', 'flag'], falta: ['Falta nova', 'event_busy'], limite: ['Limite de faltas', 'warning'],
  situacao: ['Situação da matéria', 'school'], mensagem: ['Mensagem do SUAP', 'mail'],
};
const ICONE_TELA: Record<string, string> = {
  hoje: 'today', materias: 'menu_book', materia: 'article', horario: 'schedule', agenda: 'event', voce: 'person', curso: 'stairs', conquistas: 'emoji_events',
  retrospectiva: 'slideshow', semestre: 'calendar_month', mensagens: 'mail', notificacoes: 'notifications', servidores: 'badge', servidor: 'badge', campus: 'apartment',
  figurinhas: 'style', conector: 'cable', termos: 'policy', sugestao: 'rate_review',
  'retro-assistida': 'smart_display', 'retro-enviada': 'share', 'retro-link': 'link', 'meme-trocado': 'replay', 'meme-enviado': 'sentiment_satisfied', 'agenda-exportada': 'download',
};
const ICONE_ORIGEM: Record<Origem, string> = { instagram: 'photo_camera', whatsapp: 'chat', facebook: 'groups', busca: 'search', app: 'install_mobile', site: 'link', direto: 'open_in_browser' };
const ICONE_PORTA: Record<Porta, string> = { inicio: 'home', retrospectiva: 'slideshow', convite: 'share', calculadora: 'calculate', faltas: 'event_busy', sigaa: 'school', outra: 'more_horiz' };
const ICONE_SUGESTAO: Record<TipoSugestao, string> = { bug: 'bug_report', ideia: 'lightbulb', outro: 'chat' };
/** Cores das fatias, da maior para a menor; a última é "outras". */
const FATIAS = ['var(--color-primary)', 'var(--color-tertiary)', 'var(--color-secondary)', 'color-mix(in oklab, var(--color-primary) 55%, var(--color-surface))', 'color-mix(in oklab, var(--color-tertiary) 55%, var(--color-surface))'];
const OUTRAS = 'var(--color-outline-variant)';

const ABAS = [
  { id: 'resumo', nome: 'Resumo', icon: 'monitoring' }, { id: 'chegada', nome: 'Chegada', icon: 'login' }, { id: 'uso', nome: 'O que usam', icon: 'bar_chart' },
  { id: 'pessoas', nome: 'Pessoas', icon: 'groups' }, { id: 'sugestoes', nome: 'Sugestões', icon: 'rate_review' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

/** Quem usa o Supaco, de onde e o quê. Só abre para a conta do dono: para as outras, a API responde que não existe. */
export function Admin() {
  const { data, error, refresh, updatedAt } = useResource('admin', async (): Promise<Painel | null> => {
    try { return await get<Painel>(`${window.location.origin}/api/uso`); }
    catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
  }, 5);
  const { data: unidades } = useUnidades();
  const [aba, setAba] = useState<Aba>('resumo');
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
  const sugestoes = data.sugestoes ?? [];
  const novas = sugestoes.filter((s) => Date.now() - Date.parse(s.criada_em) < 7 * 86_400_000).length;
  const filtra = aba === 'resumo' || aba === 'uso' || aba === 'pessoas';

  return (
    <>
      <TopTitle title="Administração" sub={updatedAt ? `Atualizado ${timeAgo(updatedAt)}` : undefined} right={<Button variant="tonal" icon="refresh" onClick={refresh}>Atualizar</Button>} />
      <nav aria-label="Partes do painel" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {ABAS.map((a) => (
          <button key={a.id} type="button" aria-current={aba === a.id ? 'page' : undefined} onClick={() => setAba(a.id)}
            className={cx('flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
              aba === a.id ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant hover:bg-surface-container')}>
            <Icon name={a.icon} size={20} fill={aba === a.id} />{a.nome}
            {a.id === 'sugestoes' && novas > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-error px-1.5 text-[11px] font-semibold text-on-error tabular">{novas}</span>}
          </button>
        ))}
      </nav>

      {filtra && data.pessoas.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por campus">
          <Chip label="Todos os campi" selected={!campus} onClick={() => { setCampus(undefined); setTurma(undefined); }} />
          {campi.filter((c) => c.id).slice(0, 12).map((c) => <Chip key={c.id} label={c.nome} selected={campus === c.id} onClick={() => { setCampus(campus === c.id ? undefined : c.id); setTurma(undefined); }} />)}
          {escolhida && <Chip label={escolhida.nome} icon="close" selected onClick={() => setTurma(undefined)} />}
        </div>
      )}

      <m.div key={aba} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EMPHASIZED }} className="flex flex-col gap-12">
        {aba === 'chegada' ? <>
          <Chegadas linhas={data.funil} />
          {data.pessoas.length > 0 && <QuemVolta pessoas={r.pessoas} />}
        </> : aba === 'sugestoes' ? <Sugestoes itens={sugestoes} /> : !data.pessoas.length ? (
          <Card className="rounded-2xl"><Empty icon="groups" title="Ninguém contado ainda">A contagem começa na primeira vez que alguém abre esta versão do app. {data.fora > 0 && `Já há ${n(data.fora)} ${data.fora === 1 ? 'matrícula' : 'matrículas'} com avisos ou preferências guardados.`}</Empty></Card>
        ) : aba === 'resumo' ? <>
          <section className="grid gap-2 lg:grid-cols-[minmax(0,22rem)_1fr]">
            <div className="flex flex-col justify-between gap-8 rounded-3xl bg-primary-container p-6 text-on-primary-container md:p-8">
              <p><span className="num block text-[clamp(5rem,8vw,7rem)]"><CountUp value={r.total} /></span><span className="mt-3 block text-lg font-semibold">{r.total === 1 ? 'pessoa usa' : 'pessoas usam'} o Supaco</span></p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
                <Num v={r.hoje} label="hoje" /><Num v={r.semana} label="em 7 dias" /><Num v={r.mes} label="em 30 dias" /><Num v={r.novas} label="novas na semana" />
              </dl>
            </div>
            <Dias dias={r.porDia} voltaram={r.voltaram} />
          </section>
          <section>
            <SectionHeader title="Como usam" />
            <Grade>
              {r.jeito.map((j) => <Bloco key={j.nome} icon={JEITO[j.nome] ?? 'check'} valor={j.n} nome={j.nome} sub={`${pct(j.n, r.total)}% de quem usa`} ring={r.total ? j.n / r.total : 0} />)}
            </Grade>
          </section>
          {sugestoes.length > 0 && <UltimasSugestoes itens={sugestoes.slice(0, 3)} total={sugestoes.length} ver={() => setAba('sugestoes')} />}
        </> : aba === 'uso' ? <>
          <Telas itens={r.uso} filtrado={!!turma} />
          <section>
            <SectionHeader title="Notificações em 30 dias" />
            {data.avisos.length ? (
              <Grade>
                {data.avisos.map((a) => {
                  const [nome, icon] = AVISOS[a.tipo] ?? [a.tipo, 'notifications'];
                  return <Bloco key={a.tipo} icon={icon} valor={a.n} nome={nome} sub={`${pct(a.lidas, a.n)}% lidas`} ring={a.lidas / Math.max(1, a.n)} />;
                })}
              </Grade>
            ) : <Vazio>Nenhuma notificação nesse período.</Vazio>}
            {(campus || turma) && data.avisos.length > 0 && <p className="mt-3 px-1 text-sm text-on-surface-variant">Soma de todos os campi.</p>}
          </section>
        </> : <>
          <div className="grid gap-x-6 gap-y-12 lg:grid-cols-2">
            {!campus && <Ranking titulo="Campus" itens={campi} sel={campus} onSel={(id) => { setCampus(campus === id ? undefined : id); setTurma(undefined); }} />}
            <Ranking titulo="Cursos" itens={r.cursos} />
            <div className={campus ? undefined : 'lg:col-span-2'}>
              <Ranking titulo="Turmas" dica="Quem entrou no mesmo semestre, curso e turno. Toque para ver só ela." sel={turma} onSel={(id) => setTurma(turma === id ? undefined : id)}
                itens={campus || r.campi.length < 2 ? r.turmas : r.turmas.map((t) => ({ ...t, nome: `${t.nome}, ${nomeCampus(t.id.split('|')[0]) || 'sem campus'}` }))} />
            </div>
          </div>
          <Pessoas pessoas={r.pessoas} campus={nomeCampus} />
          {data.fora > 0 && <p className="-mt-8 px-1 text-sm text-on-surface-variant">Outras {n(data.fora)} {data.fora === 1 ? 'matrícula tem' : 'matrículas têm'} avisos ou preferências guardados, mas não entram na contagem: ainda não abriram esta versão ou desligaram “Contar meu uso”.</p>}
        </>}
      </m.div>
    </>
  );
}

const JEITO: Record<string, string> = {
  'No celular': 'smartphone', 'App instalado': 'install_mobile', 'Modo zueira': 'celebration', 'Tema claro': 'light_mode',
  'Recebe push': 'notifications_active', 'Conferência com o app fechado': 'schedule_send',
};

// ---------- Peças ----------

const Grade = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4', className)}>{children}</div>;
const Vazio = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-surface-container-low p-6 text-on-surface-variant">{children}</p>;

/** Um número com ícone. Com `ring`, mostra a parte do todo num anel no canto. */
function Bloco({ icon, valor, nome, sub, ring, cor, destaque }: { icon: string; valor: number; nome: string; sub?: string; ring?: number; cor?: string; destaque?: boolean }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-4 rounded-2xl p-4 md:p-5', destaque ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-low')}>
      <div className="flex items-start justify-between gap-2">
        <span className={cx('grid size-11 shrink-0 place-items-center rounded-full', destaque ? 'bg-primary text-on-primary' : 'bg-secondary-container text-on-secondary-container')} style={cor ? { background: cor, color: 'var(--color-surface)' } : undefined}>
          <Icon name={icon} size={22} />
        </span>
        {ring !== undefined && <Ring value={ring} size={40} stroke={4} />}
      </div>
      <div className="min-w-0">
        <p className="num text-[2.25rem] leading-none"><CountUp value={valor} /></p>
        <p className="mt-2 leading-5 font-semibold text-pretty">{nome}</p>
        {sub && <p className={cx('mt-0.5 text-sm', destaque ? 'opacity-80' : 'text-on-surface-variant')}>{sub}</p>}
      </div>
    </div>
  );
}

const Num = ({ v, label }: { v: number; label: string }) => (
  <div className="flex flex-col-reverse"><dt className="mt-1.5 text-sm font-medium">{label}</dt><dd className="num text-[2.4rem]"><CountUp value={v} /></dd></div>
);

/** Foto do SUAP, ou um formato com ícone quando não tem (ou não carregou). */
function Rosto({ foto, size = 44 }: { foto: string; size?: number }) {
  const [falhou, setFalhou] = useState(false);
  if (foto && !falhou) return <img src={photoUrl(foto)} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)} className="shrink-0 rounded-full bg-surface-container-high object-cover" style={{ width: size, height: size }} />;
  return <Shape shape="cookie" size={size} className="shrink-0 text-secondary-container"><Icon name="person" size={size * 0.5} className="text-on-secondary-container" /></Shape>;
}

// ---------- Resumo ----------

/** Pessoas por dia: uma coluna por dia, com o valor ao passar o mouse, tocar ou focar. */
function Dias({ dias, voltaram }: { dias: { ha: number; n: number }[]; voltaram: number | null }) {
  const [foco, setFoco] = useState<number | null>(null);
  const max = Math.max(1, ...dias.map((d) => d.n));
  const data = (ha: number) => { const d = new Date(); d.setDate(d.getDate() - ha); return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); };
  const visto = dias.find((d) => d.ha === foco);
  const pico = dias.reduce((a, d) => (d.n > a.n ? d : a));
  return (
    <div className="flex flex-col rounded-3xl bg-surface-container-low p-6 md:p-8">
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

// ---------- Chegada ----------

const PRAZOS: [string, number][] = [['Hoje', 1], ['7 dias', 7], ['30 dias', 30]];

/** Quem abriu o Supaco sem estar na conta e até onde foi. Conta aparelhos por dia, sem saber de quem são. */
function Chegadas({ linhas }: { linhas: LinhaFunil[] }) {
  const [dias, setDias] = useState(7);
  const f = useMemo(() => resumirFunil(linhas, dias), [linhas, dias]);
  const passos = [
    { nome: 'Abriram', icon: 'visibility', v: f.chegou }, { nome: 'Tocaram em entrar', icon: 'touch_app', v: f.tocou },
    { nome: 'Entraram', icon: 'login', v: f.entrou }, { nome: 'Assistiram à retrospectiva', icon: 'smart_display', v: f.assistiu },
  ];
  const jeitos = [['SUAP', f.jeitos.suap], ['SIGAA', f.jeitos.sigaa], ['Matrícula e senha', f.jeitos.senha], ['Não autorizou no SUAP', f.recusou], ['Deu erro', f.falhou]] as const;
  return (
    <>
      <section>
        <SectionHeader title="Quem chegou" action={<div className="flex gap-2" role="group" aria-label="Período">{PRAZOS.map(([nome, d]) => <Chip key={d} label={nome} selected={dias === d} onClick={() => setDias(d)} />)}</div>} />
        {!f.chegou && !f.dentro ? <Vazio>Nenhuma chegada contada nesse período. A contagem começou em 23 de dezembro de 2026.</Vazio> : (
          <>
            <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {passos.map((p, i) => (
                <li key={p.nome} className="relative">
                  <Bloco icon={p.icon} valor={p.v} nome={p.nome} destaque={i === 2}
                    sub={i === 0 ? 'sem estar na conta' : passos[i - 1].v ? `${pct(p.v, passos[i - 1].v)}% do passo anterior` : undefined} />
                  {i < passos.length - 1 && <Icon name="chevron_right" size={20} className="absolute top-1/2 -right-[15px] z-10 hidden -translate-y-1/2 rounded-full bg-surface p-0.5 text-on-surface-variant lg:block" />}
                </li>
              ))}
            </ol>
            <p className="mt-3 px-1 text-sm text-on-surface-variant">Cada aparelho conta uma vez por dia.{f.dentro > 0 && ` Outros ${n(f.dentro)} abriram já na conta.`}{jeitos.some(([, v]) => v > 0) && ` ${jeitos.filter(([, v]) => v > 0).map(([nome, v]) => `${nome}: ${n(v)}`).join('. ')}.`}</p>
          </>
        )}
      </section>
      {f.origens.length > 0 && (
        <section>
          <SectionHeader title="De onde vieram" />
          <Grade>{f.origens.map((o) => <Bloco key={o.id} icon={ICONE_ORIGEM[o.id as Origem] ?? 'link'} valor={o.n} nome={ORIGENS[o.id as Origem] ?? o.nome} sub={`${n(o.ativos)} ${o.ativos === 1 ? 'entrou' : 'entraram'}`} ring={o.n ? Math.min(1, o.ativos / o.n) : 0} />)}</Grade>
        </section>
      )}
      {f.portas.length > 0 && (
        <section>
          <SectionHeader title="Por onde chegaram" />
          <Grade>{f.portas.map((p) => <Bloco key={p.id} icon={ICONE_PORTA[p.id as Porta] ?? 'more_horiz'} valor={p.n} nome={PORTAS[p.id as Porta] ?? p.nome} sub={`${n(p.ativos)} ${p.ativos === 1 ? 'entrou' : 'entraram'}`} ring={p.n ? Math.min(1, p.ativos / p.n) : 0} />)}</Grade>
        </section>
      )}
    </>
  );
}

/** Retenção: quantos voltaram depois da primeira vez, no geral, por semana de chegada e por origem. */
function QuemVolta({ pessoas }: { pessoas: PessoaUso[] }) {
  const r = useMemo(() => retencao(pessoas), [pessoas]);
  const origens = useMemo(() => {
    const g = new Map<string, Grupo>();
    pessoas.forEach((p) => {
      if (!p.origem) return;
      const x = g.get(p.origem) ?? { id: p.origem, nome: ORIGENS[p.origem], n: 0, ativos: 0 };
      g.set(p.origem, { ...x, n: x.n + 1, ativos: x.ativos + (p.dias.length > 1 ? 1 : 0) });
    });
    return [...g.values()].sort((a, b) => b.n - a.n);
  }, [pessoas]);
  const prazos = [['No dia seguinte', r.amanha, 'today'], ['Na primeira semana', r.semana, 'date_range'], ['Na segunda semana', r.segunda, 'event_repeat']] as const;
  const semana = (ha: number) => (ha === 0 ? 'Últimos 7 dias' : `Há ${ha} ${ha === 1 ? 'semana' : 'semanas'}`);
  return (
    <section>
      <SectionHeader title="Quem volta" />
      <div className="grid gap-2 sm:grid-cols-3">
        {prazos.map(([nome, v, icon]) => (
          <div key={nome} className="flex items-center gap-4 rounded-2xl bg-surface-container-low p-5">
            <Ring value={v.taxa ?? 0} size={76} stroke={7}><span className="num text-xl">{v.taxa === null ? '–' : `${Math.round(v.taxa * 100)}%`}</span></Ring>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-semibold"><Icon name={icon} size={18} className="text-on-surface-variant" />{nome}</p>
              <p className="mt-0.5 text-sm text-on-surface-variant">{v.de ? `${n(v.n)} de ${n(v.de)} voltaram` : 'Ninguém completou esse prazo ainda'}</p>
            </div>
          </div>
        ))}
      </div>
      {r.semanas.length > 0 && (
        <div className="mt-6">
          <p id="legenda-semanas" className="mb-2 px-1 text-sm text-on-surface-variant">Quantos de cada semana de chegada usaram nas semanas seguintes</p>
          <div className="overflow-x-auto">
            <table aria-labelledby="legenda-semanas" className="w-full min-w-[34rem] border-separate border-spacing-0.5 text-sm tabular">
              <thead><tr className="text-on-surface-variant"><th scope="col" className="px-2 py-1.5 text-left font-medium">Chegaram</th><th scope="col" className="px-2 py-1.5 text-right font-medium">Pessoas</th>{Array.from({ length: 7 }, (_, k) => <th key={k} scope="col" className="px-2 py-1.5 font-medium">{k + 1}ª sem.</th>)}</tr></thead>
              <tbody>
                {r.semanas.map((s) => (
                  <tr key={s.ha}>
                    <th scope="row" className="px-2 text-left font-medium whitespace-nowrap">{semana(s.ha)}</th><td className="px-2 text-right">{n(s.n)}</td>
                    {Array.from({ length: 7 }, (_, k) => {
                      const v = s.voltas[k + 1];
                      if (v === undefined) return <td key={k} />;
                      const t = v / s.n;
                      return <td key={k} title={`${v} de ${s.n}${k + 1 === s.ha ? ', semana ainda correndo' : ''}`} style={{ background: `color-mix(in oklab, var(--color-primary) ${Math.round(t * 100)}%, var(--color-surface-container-low))` }} className={cx('h-10 rounded-[6px] text-center font-medium', t > 0.7 && 'text-on-primary')}>{Math.round(t * 100)}%</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {origens.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-3 px-1 font-semibold">Voltaram, por origem</h3>
          <Grade>{origens.map((o) => <Bloco key={o.id} icon={ICONE_ORIGEM[o.id as Origem] ?? 'link'} valor={o.n} nome={o.nome} sub={`${pct(o.ativos, o.n)}% abriram em mais de um dia`} ring={o.ativos / Math.max(1, o.n)} />)}</Grade>
        </div>
      )}
    </section>
  );
}

// ---------- O que usam ----------

/** Rosca com as cinco telas mais abertas e o resto junto; a grade ao lado traz todas, com a cor da fatia quando tem. */
function Telas({ itens, filtrado }: { itens: { nome: string; vezes: number }[]; filtrado: boolean }) {
  const total = itens.reduce((s, i) => s + i.vezes, 0);
  const top = itens.slice(0, FATIAS.length);
  const resto = total - top.reduce((s, i) => s + i.vezes, 0);
  const fatias = [...top.map((t, i) => ({ nome: TELAS[t.nome] ?? RECURSOS[t.nome] ?? t.nome, v: t.vezes, cor: FATIAS[i] })), ...(resto > 0 ? [{ nome: 'Outras', v: resto, cor: OUTRAS }] : [])];
  return (
    <section>
      <SectionHeader title="Telas mais abertas em 30 dias" />
      {filtrado && <p className="-mt-2 mb-3 px-1 text-sm text-on-surface-variant">As telas são contadas por campus, sem dizer quem abriu: aqui o filtro de turma não vale.</p>}
      {!itens.length ? <Vazio>Nenhuma tela contada ainda.</Vazio> : (
        <div className="grid gap-2 lg:grid-cols-[minmax(0,20rem)_1fr]">
          <div className="flex flex-col items-center gap-6 self-start rounded-3xl bg-surface-container-low p-6 lg:sticky lg:top-4">
            <Rosca fatias={fatias} total={total} />
            <ul className="flex w-full flex-col gap-2 text-sm">
              {fatias.map((f) => (
                <li key={f.nome} className="flex items-center gap-2.5">
                  <i className="size-3 shrink-0 rounded-full" style={{ background: f.cor }} />
                  <span className="min-w-0 flex-1 truncate">{f.nome}</span>
                  <span className="font-semibold tabular">{pct(f.v, total)}%</span>
                </li>
              ))}
            </ul>
          </div>
          <Grade className="content-start md:grid-cols-3 xl:grid-cols-3">
            {itens.map((t, i) => (
              <Bloco key={t.nome} icon={ICONE_TELA[t.nome] ?? 'article'} valor={t.vezes} nome={TELAS[t.nome] ?? RECURSOS[t.nome] ?? t.nome} cor={FATIAS[i]}
                sub={`${pct(t.vezes, total)}% das aberturas`} />
            ))}
          </Grade>
        </div>
      )}
    </section>
  );
}

function Rosca({ fatias, total, size = 200 }: { fatias: { nome: string; v: number; cor: string }[]; total: number; size?: number }) {
  const stroke = 26, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  // Um respiro entre as fatias, menos quando é uma só
  const vao = fatias.length > 1 ? 3 : 0;
  let feito = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={fatias.map((f) => `${f.nome}: ${pct(f.v, total)}%`).join(', ')}>
        {fatias.map((f, i) => {
          const parte = (f.v / Math.max(1, total)) * c;
          const inicio = feito;
          feito += parte;
          return (
            <m.circle key={f.nome} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={f.cor} strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, parte - vao)} ${c}`} initial={{ strokeDashoffset: -inicio, opacity: 0 }} animate={{ strokeDashoffset: -inicio, opacity: 1 }}
              transition={{ duration: 0.4, delay: i * 0.06, ease: EMPHASIZED }} />
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <p><span className="num block text-[2.2rem] leading-none"><CountUp value={total} /></span><span className="mt-1 block text-sm text-on-surface-variant">aberturas</span></p>
      </div>
    </div>
  );
}

// ---------- Pessoas ----------

/** Grupos em ordem, do maior para o menor: posição, nome, quantos usaram na semana e o total. */
function Ranking({ titulo, dica, itens, sel, onSel }: { titulo: string; dica?: string; itens: Grupo[]; sel?: string; onSel?: (id: string) => void }) {
  const [tudo, setTudo] = useState(false);
  const lista = tudo ? itens : itens.slice(0, 6);
  return (
    <section>
      <SectionHeader title={titulo} />
      {dica && <p className="-mt-2 mb-3 px-1 text-sm text-on-surface-variant">{dica}</p>}
      <ol className="flex flex-col gap-1 overflow-hidden rounded-2xl">
        {lista.map((g, i) => {
          const on = sel === g.id;
          const linha = (
            <span className={cx('flex items-center gap-4 rounded-sm px-4 py-3.5 text-left transition-colors', on ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-low', onSel && !on && 'hover:bg-surface-container')}>
              <span className={cx('grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular', i < 3 ? 'bg-primary text-on-primary' : 'bg-surface-container-highest')}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block leading-5 font-medium text-pretty">{g.nome}</span>
                <span className={cx('mt-0.5 block text-sm', on ? 'opacity-80' : 'text-on-surface-variant')}>{g.ativos ? `${n(g.ativos)} ${g.ativos === 1 ? 'usou' : 'usaram'} nos últimos 7 dias` : 'Ninguém nos últimos 7 dias'}</span>
              </span>
              <span className="num shrink-0 text-2xl">{n(g.n)}</span>
            </span>
          );
          return <li key={g.id}>{onSel ? <button type="button" aria-pressed={on} onClick={() => onSel(g.id)} className="block w-full cursor-pointer">{linha}</button> : linha}</li>;
        })}
      </ol>
      {itens.length > 6 && <button type="button" onClick={() => setTudo(!tudo)} className="mt-3 px-1 text-sm font-semibold text-primary">{tudo ? 'Mostrar menos' : `Mostrar os ${itens.length}`}</button>}
    </section>
  );
}

const LOTE = 40;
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
      <ul className="flex flex-col gap-1 overflow-hidden rounded-2xl">
        {achou.slice(0, mostra).map((p) => {
          const no30 = p.dias.filter((d) => d < 30).length;
          return (
            <li key={p.matricula} className="flex items-center gap-4 rounded-sm bg-surface-container-low px-4 py-3">
              <Rosto foto={p.foto} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 font-semibold tabular">{p.matricula}<Usos p={p} /></p>
                <p className="truncate text-sm text-on-surface-variant">{[nomeTurma(p), campus(p.campus) || 'Sem campus'].join(' · ')}</p>
              </div>
              <div className="hidden w-40 shrink-0 sm:block"><Faixa dias={p.dias} /><p className="mt-1 text-xs text-on-surface-variant tabular">{no30} {no30 === 1 ? 'dia' : 'dias'} em 30</p></div>
              <div className="w-24 shrink-0 text-right text-sm">
                <p className="font-medium">{timeAgo(Date.parse(p.vista_em))}</p>
                <p className="text-xs text-on-surface-variant">desde {parseDay(p.criada_em)?.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {!achou.length && <Vazio>Ninguém com esse filtro.</Vazio>}
      {achou.length > mostra && <button type="button" onClick={() => setMostra(mostra + LOTE)} className="mt-4 px-1 text-sm font-semibold text-primary">Mostrar mais {Math.min(LOTE, achou.length - mostra)}</button>}
    </section>
  );
}

/** Os últimos 30 dias, um tracinho por dia, aceso quando a pessoa abriu o app. Hoje fica na direita. */
function Faixa({ dias }: { dias: number[] }) {
  const tem = new Set(dias);
  return (
    <span className="flex h-4 gap-[2px]" aria-hidden>
      {Array.from({ length: 30 }, (_, i) => <i key={i} className={cx('flex-1 rounded-[2px]', tem.has(29 - i) ? 'bg-primary' : 'bg-outline-variant/50')} />)}
    </span>
  );
}

function Usos({ p }: { p: PessoaUso }) {
  const itens: [boolean, string, string][] = [
    [p.instalado, 'install_mobile', 'App instalado'], [p.push, 'notifications_active', 'Recebe push'], [p.conta === 'ligada', 'schedule_send', 'Conferência com o app fechado'],
    [p.conta === 'erro', 'link_off', 'Conferência parada: a sessão venceu'], [p.tom === 'zueira', 'celebration', 'Modo zueira'],
  ];
  const tem = itens.filter(([on]) => on);
  if (!tem.length) return null;
  return <span className="flex gap-1 font-normal text-on-surface-variant">{tem.map(([, icon, label]) => <span key={icon} title={label}><Icon name={icon} size={17} /><span className="sr-only">{label}</span></span>)}</span>;
}

// ---------- Sugestões ----------

function UltimasSugestoes({ itens, total, ver }: { itens: Sugestao[]; total: number; ver: () => void }) {
  return (
    <section>
      <SectionHeader title="Últimas sugestões" action={<Button variant="text" onClick={ver}>Ver as {n(total)}</Button>} />
      <ul className="flex flex-col gap-1 overflow-hidden rounded-2xl">{itens.map((s) => <CartaoSugestao key={s.id} s={s} curto />)}</ul>
    </section>
  );
}

function Sugestoes({ itens }: { itens: Sugestao[] }) {
  const [tipo, setTipo] = useState<TipoSugestao>();
  const conta = (t: TipoSugestao) => itens.filter((s) => s.tipo === t).length;
  const lista = tipo ? itens.filter((s) => s.tipo === tipo) : itens;
  if (!itens.length) return <Card className="rounded-2xl"><Empty icon="rate_review" title="Nenhuma sugestão ainda">Quem usa manda pelo atalho “Sugestões e problemas”, na tela Você.</Empty></Card>;
  return (
    <section>
      <Grade className="mb-6 xl:grid-cols-3">
        {(Object.keys(TIPOS_SUGESTAO) as TipoSugestao[]).map((t) => (
          <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(tipo === t ? undefined : t)} className="text-left">
            <Bloco icon={ICONE_SUGESTAO[t]} valor={conta(t)} nome={TIPOS_SUGESTAO[t]} destaque={tipo === t} sub={tipo === t ? 'Toque para ver todas' : 'Toque para filtrar'} />
          </button>
        ))}
      </Grade>
      <ul className="flex flex-col gap-1 overflow-hidden rounded-2xl">{lista.map((s) => <CartaoSugestao key={s.id} s={s} />)}</ul>
    </section>
  );
}

function CartaoSugestao({ s, curto }: { s: Sugestao; curto?: boolean }) {
  const tela = s.tela ? TELAS[s.tela] ?? s.tela : '';
  return (
    <li className="flex gap-4 rounded-sm bg-surface-container-low p-4 md:p-5">
      <Rosto foto={s.foto} size={40} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium', s.tipo === 'bug' ? 'bg-error-container text-on-error-container' : s.tipo === 'ideia' ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-secondary-container text-on-secondary-container')}>
            <Icon name={ICONE_SUGESTAO[s.tipo] ?? 'chat'} size={16} />{TIPOS_SUGESTAO[s.tipo] ?? s.tipo}
          </span>
          <span className="font-semibold tabular">{s.matricula}</span>
          <span className="text-on-surface-variant">{timeAgo(Date.parse(s.criada_em))}{s.aparelho && ` · no ${s.aparelho}`}{tela && ` · em ${tela}`}</span>
        </p>
        <p className={cx('mt-2 text-[15px] leading-6 whitespace-pre-wrap text-pretty', curto && 'line-clamp-2')}>{s.texto}</p>
      </div>
    </li>
  );
}
