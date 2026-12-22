import { useEffect, useMemo, useState } from 'react';
import { session } from '../lib/api';
import { alternarTipo, carregarMais, desligarConta, desligarPush, estadoPush, ligarConta, ligarPush, marcarLidas, useConfigAvisos, useNotificacoes, useTiposPush, type EstadoPush, type Notificacao } from '../lib/avisos';
import { relativeDay, time, timeAgo } from '../lib/dates';
import { loadSnapshot } from '../lib/news';
import { piada } from '../lib/graca';
import { useVoz } from '../lib/vibe';
import { Button, Card, Chip, cx, Empty, Icon, SectionHeader, Skeleton, Switch, Tap, TextField, TopTitle } from '../components/ui';

const ICONE: Record<Notificacao['tipo'], { icon: string; cls: string }> = {
  nota: { icon: 'grade', cls: 'bg-primary text-on-primary' },
  final: { icon: 'flag', cls: 'bg-warning text-on-warning' },
  falta: { icon: 'event_busy', cls: 'bg-error-container text-on-error-container' },
  limite: { icon: 'block', cls: 'bg-error text-on-error' },
  situacao: { icon: 'verified', cls: 'bg-success text-on-success' },
  mensagem: { icon: 'mail', cls: 'bg-tertiary text-on-tertiary' },
};

const dia = (iso: string) => {
  const d = new Date(iso);
  const r = relativeDay(d);
  return r.charAt(0).toUpperCase() + r.slice(1);
};

export function Notificacoes() {
  const { data, error, loading, refresh } = useNotificacoes();
  const v = useVoz();
  const [maisCarregando, setMaisCarregando] = useState(false);
  // O que chegou sem ser lido fica destacado enquanto a tela está aberta, mesmo depois de marcado como lido
  const [novas, setNovas] = useState<Set<number> | null>(null);

  useEffect(() => {
    if (!data || novas) return;
    const ids = data.itens.filter((n) => !n.lida).map((n) => n.id);
    setNovas(new Set(ids));
    if (data.naoLidas > 0) void marcarLidas();
  }, [data, novas]);

  const grupos = useMemo(() => {
    const out: { dia: string; itens: Notificacao[] }[] = [];
    for (const n of data?.itens ?? []) {
      const d = dia(n.criada_em);
      if (out[out.length - 1]?.dia !== d) out.push({ dia: d, itens: [] });
      out[out.length - 1].itens.push(n);
    }
    return out;
  }, [data]);

  const mais = async () => {
    if (!data?.proximo) return;
    setMaisCarregando(true);
    try { await carregarMais(data.proximo); } finally { setMaisCarregando(false); }
  };

  return (
    <>
      <TopTitle sub="Você" title="Notificações" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7">
          {loading ? (
            <div className="flex flex-col gap-1">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[72px] rounded-sm" />)}</div>
          ) : error && !data ? (
            <div className="flex items-center gap-3 rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">
              <Icon name="cloud_off" />
              <span className="flex-1">Não deu para carregar as notificações.</span>
              <Button variant="text" size="sm" onClick={refresh} className="!text-on-error-container">Tentar de novo</Button>
            </div>
          ) : !data?.itens.length ? (
            <Card className="rounded-2xl">
              <Empty icon="notifications" title={v('Nenhuma notificação ainda', piada('semAviso'))}>
                Quando sair nota nova, mudar a situação de uma matéria ou chegar mensagem no SUAP, aparece aqui.
              </Empty>
            </Card>
          ) : (
            <div className="flex flex-col gap-5">
              {grupos.map((g) => (
                <div key={g.dia}>
                  <h2 className="mb-2 px-1 text-sm font-medium text-on-surface-variant">{g.dia}</h2>
                  <ul className="flex flex-col gap-1 overflow-hidden rounded-2xl">
                    {g.itens.map((n) => <Item key={n.id} n={n} nova={!!novas?.has(n.id)} />)}
                  </ul>
                </div>
              ))}
              {data.proximo && (
                <Button variant="tonal" icon="expand_more" onClick={mais} disabled={maisCarregando} className="self-center">
                  {maisCarregando ? 'Carregando…' : 'Carregar mais'}
                </Button>
              )}
            </div>
          )}
        </section>

        <aside className="lg:col-span-5">
          <SectionHeader title="Avisos no celular" icon="notifications_active" />
          <Ajustes />
        </aside>
      </div>
    </>
  );
}

function Item({ n, nova }: { n: Notificacao; nova: boolean }) {
  const ic = ICONE[n.tipo] ?? ICONE.mensagem;
  return (
    <li>
      <Tap to={n.link ?? '/notificacoes'} className={cx('flex min-h-[72px] items-center gap-4 rounded-sm px-4 py-3', nova ? 'bg-surface-container-highest' : 'bg-surface-container')}>
        <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', ic.cls)}><Icon name={ic.icon} size={22} fill /></span>
        <div className="min-w-0 flex-1">
          <p className={cx('text-base', nova && 'font-medium')}>{n.titulo}</p>
          {n.corpo && <p className="truncate text-sm text-on-surface-variant">{n.corpo}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-xs text-on-surface-variant tabular">{time(new Date(n.criada_em))}</span>
          {nova && <span className="size-2.5 rounded-full bg-primary" aria-label="nova" />}
        </div>
      </Tap>
    </li>
  );
}

const PUSH_TEXTO: Record<EstadoPush, string> = {
  'ligado': 'Chegam mesmo com o Supaco fechado',
  'desligado': 'Receba as novidades importantes mesmo fora do Supaco',
  'bloqueado': 'Bloqueadas neste navegador: libere nas configurações do site',
  'ios-instalar': 'No iPhone, instale o Supaco antes: Compartilhar › Adicionar à Tela de Início',
  'sem-suporte': 'Este navegador não recebe notificações',
};

/** Na ordem do que costuma importar mais. */
const TIPOS_AVISO: { tipo: Notificacao['tipo']; label: string }[] = [
  { tipo: 'nota', label: 'Nota nova' }, { tipo: 'final', label: 'Prova final' }, { tipo: 'situacao', label: 'Aprovação ou reprovação' },
  { tipo: 'limite', label: 'Limite de faltas' }, { tipo: 'falta', label: 'Falta lançada' }, { tipo: 'mensagem', label: 'Mensagem no SUAP' },
];

function Ajustes() {
  const tipos = useTiposPush();
  const { data: config } = useConfigAvisos();
  const [push, setPush] = useState<EstadoPush | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [abrindo, setAbrindo] = useState(false);
  const [senha, setSenha] = useState('');
  const [manter, setManter] = useState(true);

  useEffect(() => { void estadoPush().then(setPush); }, []);

  const podePush = !!config?.vapid && (push === 'ligado' || push === 'desligado');
  const conta = config?.conta;

  const trocarPush = async (on: boolean) => {
    if (!config?.vapid) return;
    setOcupado(true); setErro('');
    try { setPush(on ? await ligarPush(config.vapid) : await desligarPush()); }
    catch { setErro('Não deu para ligar as notificações. Tente de novo.'); }
    finally { setOcupado(false); }
  };

  const ligarServidor = async () => {
    setOcupado(true); setErro('');
    try {
      await ligarConta(senha, manter, loadSnapshot());
      setSenha(''); setAbrindo(false);
    } catch (e) {
      setErro((e as { status?: number }).status === 400 ? 'Senha incorreta.' : 'Não deu para falar com o SUAP. Tente de novo.');
    } finally { setOcupado(false); }
  };

  const desligarServidor = async () => {
    setOcupado(true); setErro('');
    try { await desligarConta(); } catch { setErro('Não deu para desligar. Tente de novo.'); } finally { setOcupado(false); }
  };

  return (
    <div className="flex flex-col gap-1 overflow-hidden rounded-2xl">
      <div className="flex min-h-[72px] items-center gap-4 rounded-sm bg-surface-container px-4 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="notifications" size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-base">Notificações neste aparelho</p>
          <p className="text-sm text-on-surface-variant">{push ? (config && !config.vapid ? 'Ainda não disponíveis' : PUSH_TEXTO[push]) : ' '}</p>
        </div>
        {podePush && <Switch on={push === 'ligado'} onChange={(v) => !ocupado && trocarPush(v)} label="Notificações neste aparelho" />}
      </div>

      {config?.vapid && (
        <div className="rounded-sm bg-surface-container px-4 py-4">
          <p className="text-base">O que vira aviso</p>
          <p className="text-sm text-on-surface-variant">A lista guarda tudo. Aqui você escolhe só o que toca no celular.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {TIPOS_AVISO.map(({ tipo, label }) => <Chip key={tipo} label={label} icon={ICONE[tipo].icon} selected={tipos.includes(tipo)} onClick={() => alternarTipo(tipo)} />)}
          </div>
        </div>
      )}

      <div className="rounded-sm bg-surface-container px-4 py-3">
        <div className="flex min-h-12 items-center gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="schedule" size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-base">Conferir com o app fechado</p>
            <p className="text-sm text-on-surface-variant">
              {conta?.ativa ? (conta.conferida_em ? `Última conferência ${timeAgo(new Date(conta.conferida_em).getTime())}` : 'Ligado: a primeira conferência sai em breve')
                : conta?.erro ? 'Parou: a sessão do SUAP venceu. Ligue de novo.'
                : 'O servidor confere o SUAP a cada 2 horas, das 7h às 23h'}
            </p>
          </div>
          {config && <Switch on={!!conta?.ativa || abrindo} onChange={(v) => { if (ocupado) return; if (v) setAbrindo(true); else if (conta?.ativa) void desligarServidor(); else setAbrindo(false); }} label="Conferir com o app fechado" />}
        </div>

        {abrindo && !conta?.ativa && (
          <form className="mt-3 flex flex-col gap-3 rounded-lg bg-surface-container-lowest p-4" onSubmit={(e) => { e.preventDefault(); if (senha) void ligarServidor(); }}>
            <p className="text-sm text-on-surface-variant">
              Para conferir sozinho, o servidor do Supaco abre uma sessão própria no SUAP com a sua senha de {session.user}.
              A sessão fica cifrada no banco, e só a função do Supaco consegue abrir.
            </p>
            <TextField id="senha-suap" label="Senha do SUAP" type="password" autoComplete="current-password" value={senha} onChange={setSenha} />
            <label className="flex items-start gap-3 text-sm text-on-surface-variant">
              <input type="checkbox" checked={manter} onChange={(e) => setManter(e.target.checked)} className="mt-0.5 size-4 accent-[var(--md-primary)]" />
              <span>Não pedir a senha de novo. A senha também fica cifrada, para o servidor entrar sozinho quando a sessão do SUAP vencer.</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="text" onClick={() => { setAbrindo(false); setSenha(''); }}>Cancelar</Button>
              <Button type="submit" icon="check" disabled={!senha || ocupado}>{ocupado ? 'Conferindo…' : 'Ligar'}</Button>
            </div>
          </form>
        )}
      </div>

      {erro && <p className="rounded-sm bg-error-container px-4 py-3 text-sm text-on-error-container">{erro}</p>}
    </div>
  );
}
