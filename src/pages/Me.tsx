import { useMemo, useState, useSyncExternalStore, type ReactNode, Suspense, lazy } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useAluno, useAulas, useCalendario, useEu, useFrequencia, useMensagens, usePeriod, usePeriodos, useRequisitos } from '../lib/data';
import { graduationForecast, presenceByDay, streaks, type Forecast } from '../lib/semester';
import { daysBetween, isoDay, parseDay } from '../lib/dates';
import { PresenceCalendar } from '../components/PresenceCalendar';
import { ehSigaa, inst } from '../lib/instituicao';
import { classroom, connectClassroom } from '../lib/classroom';
import { onSessionChange, session } from '../lib/api';
import { clearCache, refreshAll } from '../lib/store';
import { buildVars, DEFAULT_PREFS, FAMILIES, resetTheme, SEEDS, seedHex, setCustomColor, setMode, setPref, setSeed, STYLES, swatch, useThemeState, type Mode, type Palette, type Prefs } from '../lib/theme';
import { memesOn, setVibe, useVibe } from '../lib/vibe';
import { useAlbum } from '../lib/figurinhas';
import { MEMES } from '../lib/memes';
import { shareSite, useInstall } from '../lib/hooks';
import { Button, Card, Chip, CountUp, cx, EMPHASIZED, Icon, Item, SectionHeader, Segmented, Skeleton, spring, Stagger, Switch, Tap } from '../components/ui';
import { Fill } from '../components/Fill';
import { Avatar } from '../components/Avatar';
import { Link } from '../components/Link';
import { apagarDados, setContaUso, useContaUso } from '../lib/uso';
import { usePessoalAccess, usePessoalProbe } from '../lib/pessoal';

const REQ_LABELS: Record<string, string> = {
  regulares_obrigatorios: 'Disciplinas obrigatórias',
  regulares_optativos: 'Optativas',
  eletivos: 'Eletivas',
  seminarios: 'Seminários',
  pratica_profissional: 'Prática profissional',
  pratica_profissional_estagio: 'Estágio',
  atividades_pratica_profissional: 'Atividades de prática profissional',
  extensao_componentes: 'Extensão (componentes)',
  extensao_outras_atividades: 'Extensão (outras atividades)',
  extensao_outros_componentes: 'Extensão (outros componentes)',
  atividades_aprofundamento: 'Atividades de aprofundamento',
  atividades_complementares: 'Atividades complementares',
  tcc: 'TCC',
  pratica_componente: 'Prática como componente',
  visita_tecnica: 'Visita técnica',
};

const SigaaEstrutura = lazy(() => import('../components/SigaaEstrutura'));
const SigaaCartao = lazy(() => import('../components/SigaaCartao'));

export function Me() {
  const { data: msgs } = useMensagens();
  const unread = msgs?.filter((x) => !x.registro_leitura).length ?? 0;
  const { canInstall, install, iosHint } = useInstall();
  const [shareMsg, setShareMsg] = useState('');

  const logout = () => {
    classroom.unlink();
    clearCache();
    Object.keys(localStorage).filter((k) => k.startsWith('supaco:sigaa:')).forEach((k) => localStorage.removeItem(k));
    session.clear();
    navigator.clearAppBadge?.().catch(() => { /* sem permissão */ });
  };

  const share = async () => {
    const r = await shareSite();
    if (r === 'copied') { setShareMsg('Link copiado!'); setTimeout(() => setShareMsg(''), 2500); }
  };

  return (
    <Stagger className="grid grid-cols-1 gap-x-4 gap-y-8 lg:grid-cols-12 lg:gap-y-10">
      <Item className="lg:col-span-12"><Ticket /></Item>

      <Item className="max-lg:order-2 lg:col-span-12 xl:col-span-7"><Presence /></Item>
      <Item className="max-lg:order-3 lg:col-span-12 xl:col-span-5"><Completion /></Item>
      <Item className="max-lg:order-4 lg:col-span-7"><Appearance /></Item>

      {/* No celular os atalhos vêm logo depois do bilhete e a conta fica por último; em telas largas dividem a coluna */}
      <div className="max-lg:contents lg:col-span-5 lg:flex lg:flex-col lg:gap-10">
        <Item className="max-lg:order-1">
          {ehSigaa() && <div className="mb-8"><Suspense fallback={null}><SigaaCartao /></Suspense></div>}
          <SectionHeader title="Atalhos" />
          <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-2xl">
            {!ehSigaa() && <><Tile to="/mensagens" icon="mail" label="Mensagens" sub={unread ? `${unread} não ${unread === 1 ? 'lida' : 'lidas'}` : 'Caixa de entrada'} alert={unread > 0} />
            <Tile to="/notificacoes" icon="notifications" label="Notificações" sub="Notas, faltas e avisos" /></>}
            <Tile to="/retrospectiva" icon="auto_awesome" label="Retrospectiva" sub="O seu ano, em cenas" />
            <Tile to="/curso" icon="stairs" label="Linha do tempo" sub="O curso, degrau por degrau" />
            <Tile to="/conquistas" icon="emoji_events" label="Conquistas" sub="O que você já ganhou" />
            {!ehSigaa() && <><Tile to="/campus" icon="apartment" label="Campus" sub="Eventos e projetos" />
            <Tile to="/servidores" icon="badge" label="Servidores" sub="Cargo, remuneração e viagens" />
            <Tile to="/conector" icon="cable" label="Conector" sub="Usar no Claude, ChatGPT e outros" />
            <PessoalTile />
            <AdminTile /></>}
            <AlbumTile />
            <Tile onClick={share} icon="share" label="Compartilhar" sub={shareMsg || 'Mande para a turma'} />
            <Tile href={inst.site} icon="open_in_new" label={`Abrir o ${inst.sistema}`} sub={inst.site.replace('https://', '')} />
            {canInstall && <Tile onClick={install} icon="install_mobile" label="Instalar o app" sub="Direto na tela inicial" />}
            {!ehSigaa() && <Tile to="/diagnostico" icon="troubleshoot" label="Diagnóstico" sub="O que o SUAP responde" />}
          </div>
          {iosHint && <div className="mt-1 overflow-hidden rounded-2xl"><InfoRow icon="ios_share" label="Instalar o Supaco" sub="No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”" /></div>}
        </Item>
        <Item className="max-lg:order-5">
          <SectionHeader title="Conta" />
          <List>
            <ClassroomRow />
            {!ehSigaa() && <><KeepLoginRow /><UsoRow /></>}
            {ehSigaa() && <Suspense fallback={null}><SigaaEstrutura /></Suspense>}
            <Row onClick={logout} icon="logout" label="Sair da conta" sub="Apaga os dados salvos neste aparelho" danger />
            {!ehSigaa() && <ApagarRow onApagado={logout} />}
          </List>
        </Item>
      </div>
    </Stagger>
  );
}

/**
 * Você e o curso num bilhete: ele enche conforme a carga horária é cumprida, os períodos ficam marcados embaixo
 * e o canhoto leva o IRA.
 */
function Ticket() {
  const { data: eu } = useEu();
  const { data: aluno } = useAluno();
  const { data: periodos } = usePeriodos();
  const { data: req } = useRequisitos();
  // O SUAP costuma errar periodo_referencia (fica travado desde o ingresso), então
  // preferimos contar quantos períodos letivos o aluno já teve diário/matrícula.
  const atual = periodos?.length || aluno?.periodo_referencia || 0;
  const total = Math.max(aluno?.qtd_periodos ?? 0, atual);
  const ira = aluno ? Number(String(aluno.ira).replace(',', '.')) : null;
  const done = req ? (Number(req.percentual_cumprida) || 0) / 100 : 0;
  // "09404 - Tecnologia em..." vira só o nome do curso
  const curso = aluno?.curso.replace(/^\d+\s*-\s*/, '').replace(/\s*\(.*$/, '');

  return (
    <div className="flex flex-col text-on-primary-container md:flex-row">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-primary-container p-5 md:p-8">
        <Fill value={done} />
        <div className="relative flex h-full flex-col gap-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
            <Avatar size={112} link={false} />
            <div className="min-w-0">
              <h1 className="text-[clamp(2.25rem,5vw,4rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance">{eu?.nome_usual ?? ' '}</h1>
              {curso && <p className="mt-2.5 text-lg leading-6 font-medium text-balance">{curso}</p>}
              <p className="mt-1.5 text-sm font-medium opacity-90 tabular">{[eu?.identificacao, eu?.campus && `Campus ${eu.campus}`, aluno?.situacao].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          {aluno && total > 0 && (
            <div className="mt-auto">
              <ol className="flex gap-1" aria-label={`${atual}º período de ${total}`}>
                {Array.from({ length: total }, (_, i) => (
                  <li key={i} className={cx('min-w-0 flex-1 border-t-[6px] pt-2 text-sm', i < atual ? 'border-current' : 'border-current/30', i + 1 === atual ? 'font-bold' : 'font-medium opacity-85')}>
                    {i + 1}º{i + 1 === atual && <span className="max-sm:hidden"> período</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 flex flex-wrap justify-between gap-x-6 text-sm font-medium opacity-90">
                <span>Entrou em {aluno.ingresso.replace('/', '.')}</span>
                {req && <span>{Math.round(done * 100)}% do curso cumprido</span>}
              </p>
            </div>
          )}
        </div>
      </div>
      {/* Picote entre o bilhete e o canhoto; sem IRA (nem todo SIGAA mostra) o bilhete fica inteiro */}
      {aluno?.ira !== '' && <>
      <span aria-hidden className="mx-8 border-t-[3px] border-dotted border-primary-container md:mx-0 md:my-8 md:border-t-0 md:border-l-[3px]" />
      <div className="flex shrink-0 items-end justify-between gap-6 rounded-2xl bg-primary-container p-5 md:w-64 md:flex-col md:items-start md:p-8">
        <p className="text-sm leading-5 font-medium opacity-90">Índice de rendimento acadêmico</p>
        <p>
          <CountUp value={ira} decimals={1} className="num block text-[56px] md:text-[72px]" />
          <span className="mt-2.5 block font-semibold max-md:text-right">IRA</span>
        </p>
      </div>
      </>}
    </div>
  );
}

/** Atalho em bloco: ícone, nome e uma linha de apoio. O último sozinho na fileira ocupa as duas colunas. */
function Tile({ icon, label, sub, alert, to, href, onClick }: { icon: string; label: string; sub: string; alert?: boolean; to?: string; href?: string; onClick?: () => void }) {
  return (
    <Tap to={to} href={href} onClick={onClick} className={cx('flex h-full min-h-28 flex-col justify-between gap-3 rounded-sm p-4 last:odd:col-span-2', alert ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container')}>
      <span className="relative w-fit"><Icon name={icon} size={26} fill={alert} className={alert ? undefined : 'text-primary'} />{alert && <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-error" />}</span>
      <span className="block">
        <span className="block font-semibold">{label}</span>
        <span className={cx('block text-[13px] leading-[1.3]', alert ? 'font-medium' : 'text-on-surface-variant')}>{sub}</span>
      </span>
    </Tap>
  );
}

function List({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 overflow-hidden rounded-2xl">{children}</div>;
}

function Row({ icon, label, sub, right, to, href, onClick, danger }: { icon: string; label: string; sub?: string; right?: ReactNode; to?: string; href?: string; onClick?: () => void; danger?: boolean }) {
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

/** Miniatura de uma combinação de cores: primária em cima, secundária e terciária embaixo. */
function Swatch({ colors, size = 56 }: { colors: { primary: string; secondary: string; tertiary: string }; size?: number }) {
  return (
    <span className="relative block overflow-hidden rounded-full" style={{ width: size, height: size, background: colors.primary }}>
      <span className="absolute inset-x-0 bottom-0 flex h-1/2">
        <span className="flex-1" style={{ background: colors.secondary }} />
        <span className="flex-1" style={{ background: colors.tertiary }} />
      </span>
    </span>
  );
}

function Setting({ icon, label, hint, stack, off, children }: { icon?: string; label: string; hint?: string; stack?: boolean; off?: boolean; children: ReactNode }) {
  return (
    <div className={cx('flex gap-x-4 gap-y-2.5 py-3', stack ? 'flex-col' : 'flex-wrap items-center justify-between', off && 'pointer-events-none opacity-45')}>
      <div className="flex min-w-40 flex-1 items-center gap-3">
        {icon && <Icon name={icon} size={20} className="shrink-0 text-on-surface-variant" />}
        <div className="min-w-0">
          <p className="font-medium">{label}</p>
          {hint && <p className="text-sm text-on-surface-variant">{hint}</p>}
        </div>
      </div>
      {/* O controle não encolhe: sem espaço ao lado do rótulo, desce para a linha de baixo */}
      {stack ? children : <div className="max-w-full shrink-0">{children}</div>}
    </div>
  );
}

/** Título de um bloco da aparência, com o valor atual à direita. */
function BlockLabel({ icon, children, aside }: { icon: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center gap-2 text-sm font-medium text-on-surface-variant">
      <Icon name={icon} size={18} className="text-primary" />
      <span className="flex-1">{children}</span>
      {aside && <span className="font-normal">{aside}</span>}
    </div>
  );
}

/** Grupo de ajustes que abre e fecha; fechado, o resumo mostra como cada ajuste está. */
function Group({ icon, title, summary, open, onToggle, children }: { icon: string; title: string; summary: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="border-t border-outline-variant/60">
      <button onClick={onToggle} aria-expanded={open} className="state flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name={icon} size={22} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block truncate text-sm text-on-surface-variant first-letter:uppercase">{summary}</span>
        </span>
        <m.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="inline-flex text-on-surface-variant"><Icon name="expand_more" /></m.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EMPHASIZED }} className="overflow-hidden">
            <div className="divide-y divide-outline-variant/40 px-1 pb-2">{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Miniatura de um tema: fundo, uma linha de texto e os três destaques. */
function ThemeTile({ label, icon, pal, on, onClick }: { label: string; icon?: string; pal: { bg: string; fg: string; dots: string[] }; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cx('state flex flex-col gap-1.5 rounded-xl border p-1.5 text-left', on ? 'border-primary ring-1 ring-primary' : 'border-outline-variant')}>
      <span className="relative flex h-14 flex-col justify-between overflow-hidden rounded-lg p-2 ring-1 ring-black/10 dark:ring-white/10" style={{ background: pal.bg }}>
        <span className="flex gap-1">
          <span className="h-1.5 w-7 rounded-full" style={{ background: pal.fg }} />
          <span className="h-1.5 w-3 rounded-full opacity-45" style={{ background: pal.fg }} />
        </span>
        <span className="flex gap-1">{pal.dots.map((c, i) => <span key={i} className="size-3.5 rounded-full" style={{ background: c }} />)}</span>
        {on && <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-on-primary"><Icon name="check" size={14} weight={700} /></span>}
      </span>
      <span className="flex items-center gap-1 px-0.5 text-xs leading-4 font-medium">{icon && <Icon name={icon} size={14} className="text-on-surface-variant" />}<span className="truncate">{label}</span></span>
    </button>
  );
}

/** Botão de uma cor pronta do tema. */
function SeedButton({ s, on }: { s: { id: string; label: string; colors: { primary: string; secondary: string; tertiary: string } }; on: boolean }) {
  return (
    <button onClick={() => setSeed(s.id)} aria-label={s.label} title={s.label} aria-pressed={on}>
      <m.span whileTap={{ scale: 0.9 }} transition={spring} className={cx('relative flex items-center justify-center rounded-full p-1 ring-2 transition-shadow', on ? 'ring-primary' : 'ring-transparent')}>
        <Swatch colors={s.colors} size={36} />
        {on && (
          <m.span layoutId="seed-check" transition={spring} className="absolute flex size-5 items-center justify-center rounded-full bg-white text-black shadow">
            <Icon name="check" size={14} weight={700} />
          </m.span>
        )}
      </m.span>
    </button>
  );
}

/** Amostra de cor que abre o seletor nativo (invisível por cima dela). */
function ColorWell({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <label className="relative flex cursor-pointer flex-col items-center gap-1.5">
      <span className="block size-11 rounded-full ring-1 ring-outline-variant" style={{ background: value }} />
      <span className="text-xs text-on-surface-variant">{label}</span>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </label>
  );
}

const MODE_LABEL: Record<Mode, string> = { dark: 'escuro', light: 'claro', system: 'sistema' };
const SHAPE_LABEL: Record<Prefs['shape'], string> = { round: 'redondos', soft: 'suaves', sharp: 'retos' };
const TEXT_LABEL: Record<Prefs['text'], string> = { sm: 'menor', md: 'padrão', lg: 'maior' };
const SUBJECT_LABEL: Record<Prefs['subjects'], string> = { none: 'Sem cor', soft: 'Suaves', normal: 'Padrão', vivid: 'Vivas' };
// Classes literais para o Tailwind encontrar no build: cada opção aparece na própria fonte
const FONT_OPTIONS: { id: Prefs['font']; label: string; cls: string }[] = [
  { id: 'padrao', label: 'Padrão', cls: '' },
  { id: 'sistema', label: 'Do aparelho', cls: '[font-family:system-ui,sans-serif]' },
  { id: 'serifa', label: 'Serifa', cls: '[font-family:Georgia,serif]' },
  { id: 'mono', label: 'Mono', cls: '[font-family:ui-monospace,monospace]' },
];

type GroupId = 'cores' | 'forma' | 'clima';

/**
 * Aparência em três níveis: o modo (claro/escuro), o tema (o dinâmico do Supaco, um pronto ou o da pessoa) e,
 * recolhidos em grupos, os ajustes finos. Cada ajuste só aparece onde faz efeito.
 */
function Appearance() {
  const { mode, seed, dark, prefs } = useThemeState();
  const vibe = useVibe();
  const [open, setOpen] = useState<GroupId | null>(null);
  const toggle = (g: GroupId) => setOpen(open === g ? null : g);

  const dynamic = prefs.theme === 'dinamico';
  const own = prefs.theme === 'custom';
  const family = FAMILIES.find((f) => f.id === prefs.theme);
  const mono = dynamic && prefs.style === 'mono';
  const customSeed = seed.startsWith('#');
  const pure = dark ? 'Preto' : 'Branco';

  const seeds = useMemo(() => SEEDS.map((s) => ({ ...s, colors: swatch(s.id, dark, prefs.style) })), [dark, prefs.style]);
  const styles = useMemo(() => STYLES.map((st) => ({ ...st, colors: swatch(seed, dark, st.id) })), [seed, dark]);
  const tiles = useMemo(() => {
    const pal = (p: Palette) => ({ bg: p.bg, fg: p.fg, dots: [...p.accents] });
    // O dinâmico aparece como ficaria agora, com a cor, o estilo e o fundo escolhidos
    const v = buildVars(seedHex(seed), dark, { ...prefs, theme: 'dinamico' });
    const k = dark ? 'dark' : 'light';
    return [
      { id: 'dinamico', label: 'Supaco', icon: 'auto_awesome', pal: { bg: v['--md-surface'], fg: v['--md-on-surface'], dots: [v['--md-primary'], v['--md-secondary'], v['--md-tertiary']] } },
      ...FAMILIES.map((f) => ({ id: f.id, label: f.label, icon: undefined, pal: pal(f[k]) })),
      { id: 'custom', label: 'Seu tema', icon: 'edit', pal: pal(prefs.custom[k]) },
    ];
  }, [seed, dark, prefs]);

  const changed = seed !== SEEDS[0].id || (Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]).some((key) => JSON.stringify(prefs[key]) !== JSON.stringify(DEFAULT_PREFS[key]));
  const bgLabel = prefs.bg === 'pure' ? pure.toLowerCase() : prefs.bg === 'neutral' && dynamic ? 'neutro' : dynamic ? 'com cor' : 'do tema';
  const summary = {
    cores: [dynamic && STYLES.find((s) => s.id === prefs.style)?.label, !own && `fundo ${bgLabel}`, `matérias ${mono ? 'sem cor' : SUBJECT_LABEL[prefs.subjects].toLowerCase()}`].filter(Boolean).join(' · '),
    forma: `cantos ${SHAPE_LABEL[prefs.shape]} · texto ${TEXT_LABEL[prefs.text]} · fonte ${FONT_OPTIONS.find((f) => f.id === prefs.font)!.label.toLowerCase()}`,
    clima: vibe.tone === 'zueira' ? `zueira${vibe.memes ? ' · com memes' : ''}` : 'sério',
  };

  return (
    <>
      <SectionHeader title="Aparência" />
      <Card variant="filled" className="rounded-2xl p-5">
        <BlockLabel icon={dark ? 'dark_mode' : 'light_mode'}>Modo</BlockLabel>
        <Segmented<Mode> value={mode} onChange={setMode} className="w-full"
          options={[{ value: 'dark', label: 'Escuro', icon: 'dark_mode' }, { value: 'light', label: 'Claro', icon: 'light_mode' }, { value: 'system', label: 'Sistema', icon: 'brightness_auto' }]} />

        <div className="mt-6">
          <BlockLabel icon="brush" aside={`${tiles.find((t) => t.id === prefs.theme)?.label} ${MODE_LABEL[dark ? 'dark' : 'light']}`}>Tema</BlockLabel>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
            {tiles.map((t) => <ThemeTile key={t.id} label={t.label} icon={t.icon} pal={t.pal} on={prefs.theme === t.id} onClick={() => setPref('theme', t.id)} />)}
          </div>
        </div>

        {/* O que dá para mexer no tema escolhido */}
        <div className="mt-4 rounded-xl bg-surface-container-high p-3.5">
          {dynamic && (
            <>
              <BlockLabel icon="colorize" aside={customSeed ? seed.toUpperCase() : SEEDS.find((s) => s.id === seed)?.label}>Cor do tema</BlockLabel>
              <div className={cx('flex flex-wrap gap-1', mono && 'opacity-45')}>
                {seeds.map((s) => <SeedButton key={s.id} s={s} on={seed === s.id} />)}
                {/* Qualquer cor: o seletor nativo fica invisível por cima da amostra */}
                <label className="relative cursor-pointer" title="Escolher outra cor">
                  <span className={cx('relative flex items-center justify-center rounded-full p-1 ring-2', customSeed ? 'ring-primary' : 'ring-transparent')}>
                    <span className="block size-9 rounded-full" style={{ background: customSeed ? seed : 'conic-gradient(#e64545, #e6c145, #4bc24b, #45bfe6, #6a5ae6, #e645b6, #e64545)' }} />
                    <span className="absolute flex size-5 items-center justify-center rounded-full bg-white text-black shadow"><Icon name={customSeed ? 'check' : 'colorize'} size={14} weight={700} /></span>
                  </span>
                  <input type="color" value={seedHex(seed)} onChange={(e) => setSeed(e.target.value)} aria-label="Escolher outra cor" className="absolute inset-0 size-full cursor-pointer opacity-0" />
                </label>
              </div>
              {mono && <p className="mt-2 text-xs text-on-surface-variant">No estilo monocromático a cor não aparece. Troque o estilo em “Cores e fundo”.</p>}
            </>
          )}
          {own && (
            <>
              <BlockLabel icon="edit" aside={`modo ${MODE_LABEL[dark ? 'dark' : 'light']}`}>Suas cores</BlockLabel>
              <div className="flex flex-wrap gap-x-4 gap-y-3">
                <ColorWell label="Fundo" value={prefs.custom[dark ? 'dark' : 'light'].bg} onChange={(hex) => setCustomColor(dark, 'bg', hex)} />
                <ColorWell label="Texto" value={prefs.custom[dark ? 'dark' : 'light'].fg} onChange={(hex) => setCustomColor(dark, 'fg', hex)} />
                {(['Destaque', '2ª cor', '3ª cor'] as const).map((label, i) => (
                  <ColorWell key={label} label={label} value={prefs.custom[dark ? 'dark' : 'light'].accents[i]} onChange={(hex) => setCustomColor(dark, i as 0 | 1 | 2, hex)} />
                ))}
                <ColorWell label="Erro" value={prefs.custom[dark ? 'dark' : 'light'].error} onChange={(hex) => setCustomColor(dark, 'error', hex)} />
              </div>
              <p className="mt-2.5 text-xs text-on-surface-variant">O claro e o escuro têm cores separadas: troque o modo para ajustar o outro.</p>
            </>
          )}
          {family && (
            <p className="flex items-center gap-2 text-sm text-on-surface-variant">
              <Icon name="brush" size={18} className="shrink-0 text-primary" />
              <span><b className="font-medium text-on-surface">{family.label}</b> tem as cores fixas, na versão {MODE_LABEL[dark ? 'dark' : 'light']}. Para escolher a cor, use o tema Supaco ou monte o seu.</span>
            </p>
          )}
        </div>

        <div className="mt-4">
          <Group icon="format_color_fill" title="Cores e fundo" summary={summary.cores} open={open === 'cores'} onToggle={() => toggle('cores')}>
            {dynamic && (
              <Setting icon="style" label="Estilo da paleta" hint="Como a cor do tema vira as outras cores" stack>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {styles.map((st) => {
                    const on = prefs.style === st.id;
                    return (
                      <button key={st.id} onClick={() => setPref('style', st.id)} aria-pressed={on}
                        className={cx('state relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left', on ? 'border-transparent text-on-secondary-container' : 'border-outline-variant')}>
                        {on && <m.span layoutId="style-on" transition={spring} className="absolute inset-0 -z-10 rounded-xl bg-secondary-container" />}
                        <Swatch colors={st.colors} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{st.label}</span>
                          <span className={cx('block truncate text-xs', on ? 'opacity-80' : 'text-on-surface-variant')}>{st.hint}</span>
                        </span>
                        {on && <Icon name="check" size={18} />}
                      </button>
                    );
                  })}
                </div>
              </Setting>
            )}
            {!own && (
              <Setting icon="invert_colors" label="Fundo" hint={dark ? 'Preto puro poupa bateria em tela OLED' : 'Do tom do tema ao branco puro'}>
                {dynamic ? (
                  <Segmented<Prefs['bg']> value={prefs.bg} onChange={(v) => setPref('bg', v)}
                    options={[{ value: 'tinted', label: 'Com cor' }, { value: 'neutral', label: 'Neutro' }, { value: 'pure', label: pure }]} />
                ) : (
                  <Segmented<'tinted' | 'pure'> value={prefs.bg === 'pure' ? 'pure' : 'tinted'} onChange={(v) => setPref('bg', v)}
                    options={[{ value: 'tinted', label: 'Do tema' }, { value: 'pure', label: pure }]} />
                )}
              </Setting>
            )}
            {dynamic && (
              <Setting icon="contrast" label="Contraste" hint="Mais diferença entre texto e fundo">
                <Segmented value={String(prefs.contrast) as '0' | '1' | '2'} onChange={(v) => setPref('contrast', Number(v) as Prefs['contrast'])}
                  options={[{ value: '0', label: 'Padrão' }, { value: '1', label: 'Médio' }, { value: '2', label: 'Alto' }]} />
              </Setting>
            )}
            <Setting icon="category" label="Cores das matérias" hint={mono ? 'No estilo monocromático as matérias ficam em cinza' : 'O quanto cada matéria se destaca'} stack>
              <div className="flex flex-wrap items-center gap-2">
                <div className={cx('flex flex-wrap gap-2', mono && 'pointer-events-none opacity-45')}>
                  {(Object.keys(SUBJECT_LABEL) as Prefs['subjects'][]).map((v) => (
                    <Chip key={v} label={SUBJECT_LABEL[v]} selected={mono ? v === 'none' : prefs.subjects === v} onClick={() => setPref('subjects', v)} />
                  ))}
                </div>
                <span className="ml-auto flex gap-1.5" aria-hidden>
                  {(['teal', 'pink', 'yellow', 'lilac', 'orange', 'sky'] as const).map((t) => <span key={t} className="size-4 rounded-full" style={{ background: `var(--c-${t})` }} />)}
                </span>
              </div>
            </Setting>
          </Group>

          <Group icon="format_shapes" title="Forma e texto" summary={summary.forma} open={open === 'forma'} onToggle={() => toggle('forma')}>
            <Setting icon="rounded_corner" label="Cantos" hint="Formato de cartões e blocos">
              <Segmented<Prefs['shape']> value={prefs.shape} onChange={(v) => setPref('shape', v)}
                options={[{ value: 'round', label: 'Redondos' }, { value: 'soft', label: 'Suaves' }, { value: 'sharp', label: 'Retos' }]} />
            </Setting>
            <Setting icon="format_size" label="Tamanho do texto" hint="Aumenta ou diminui tudo junto">
              <Segmented<Prefs['text']> value={prefs.text} onChange={(v) => setPref('text', v)}
                options={[{ value: 'sm', label: 'Menor' }, { value: 'md', label: 'Padrão' }, { value: 'lg', label: 'Maior' }]} />
            </Setting>
            <Setting icon="font_download" label="Fonte" hint="A letra usada no app inteiro" stack>
              <div className="flex flex-wrap gap-2">
                {FONT_OPTIONS.map((f) => <Chip key={f.id} label={f.label} className={f.cls} selected={prefs.font === f.id} onClick={() => setPref('font', f.id)} />)}
              </div>
            </Setting>
          </Group>

          <Group icon="celebration" title="Clima do app" summary={summary.clima} open={open === 'clima'} onToggle={() => toggle('clima')}>
            <Setting icon="school" label="Tom" hint="Sério vai direto ao ponto; zueira brinca com você">
              <Segmented<'serio' | 'zueira'> value={vibe.tone} onChange={(tone) => setVibe({ tone, asked: true, ...(tone === 'zueira' && !vibe.asked ? { memes: true } : {}) })}
                options={[{ value: 'serio', label: 'Sério', icon: 'school' }, { value: 'zueira', label: 'Zueira', icon: 'celebration' }]} />
            </Setting>
            <Setting icon="image" label="Memes" hint={vibe.tone === 'serio' ? 'Disponível no modo zueira' : 'No “posso faltar?”, nas matérias e nas férias'} off={vibe.tone === 'serio'}>
              <Switch on={vibe.tone === 'zueira' && vibe.memes} onChange={(memes) => setVibe({ memes })} label="Mostrar memes" />
            </Setting>
            <Setting icon="forum" label="Palavrão" hint="Deixa passar os memes que têm um escrito" off={!memesOn(vibe)}>
              <Switch on={memesOn(vibe) && vibe.palavrao} onChange={(palavrao) => setVibe({ palavrao })} label="Permitir palavrão" />
            </Setting>
          </Group>

          <div className="border-t border-outline-variant/60 px-1">
            <Setting icon="animation" label="Reduzir animações" hint="Desliga transições e movimentos">
              <Switch on={prefs.reduceMotion} onChange={(v) => setPref('reduceMotion', v)} label="Reduzir animações" />
            </Setting>
          </div>
        </div>

        {changed && <div className="mt-1 flex justify-end"><Button variant="text" size="sm" icon="refresh" onClick={resetTheme}>Restaurar padrão</Button></div>}
      </Card>
    </>
  );
}

function Completion() {
  const { data } = useRequisitos();
  const { data: periodos } = usePeriodos();
  const { data: aluno } = useAluno();
  const f = data && periodos ? graduationForecast(data, periodos, aluno) : null;
  const pct = data ? Math.round(Number(data.percentual_cumprida) || 0) : 0;
  // Do que falta mais horas para o que já está completo
  const reqs = data ? Object.entries(data)
    .filter(([k, v]) => REQ_LABELS[k] && typeof v === 'object' && v && v.ch_esperada > 0)
    .map(([k, v]) => ({ label: REQ_LABELS[k], ...(v as { ch_esperada: number; ch_cumprida: number; ch_pendente: number }) }))
    .sort((a, b) => b.ch_pendente - a.ch_pendente) : [];

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title="Conclusão do curso" action={<Link to="/curso" className="text-sm font-medium text-primary">Ver a escada</Link>} />
      <Card className="flex flex-1 flex-col rounded-2xl p-5">
        {!data ? <Skeleton className="h-64" /> : (
          <>
            <div className="flex items-end justify-between gap-4">
              <p className="num text-[72px]"><CountUp value={pct} suffix="%" /></p>
              <p className="text-right text-sm leading-5 text-on-surface-variant tabular"><b className="font-semibold text-on-surface">{data.totais.ch_cumprida} h</b><br />de {data.totais.ch_esperada} h</p>
            </div>
            {reqs.length > 0 && (
              <ul className="mt-7 flex flex-col gap-4">
                {reqs.map((r, i) => (
                  <li key={r.label}>
                    <p className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{r.label}</span>
                      <span className="flex shrink-0 items-center gap-1 text-on-surface-variant tabular">{r.ch_pendente > 0 ? `faltam ${r.ch_pendente} h` : <><Icon name="check" size={16} weight={700} className="text-success" />completo</>}</span>
                    </p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-container-highest" title={`${r.ch_cumprida} de ${r.ch_esperada} h`}>
                      <m.div className={cx('h-full rounded-full', r.ch_pendente > 0 ? 'bg-primary' : 'bg-success')} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (r.ch_cumprida / r.ch_esperada) * 100)}%` }} transition={{ duration: 0.9, ease: EMPHASIZED, delay: 0.1 + i * 0.06 }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {f && <ForecastNote f={f} />}
          </>
        )}
      </Card>
    </section>
  );
}

function ForecastNote({ f }: { f: Forecast }) {
  const onTime = f.lateBy === 0;
  return (
    <div className="mt-auto pt-6">
      <div className="border-t border-outline-variant/60 pt-4">
        <p className="flex items-baseline justify-between gap-4">
          <span className="font-medium">{f.remaining === 0 ? 'Carga completa' : 'Formatura prevista'}</span>
          {f.remaining > 0 && <span className={cx('num text-[34px]', onTime ? 'text-success' : 'text-warning')}>{f.forecast}</span>}
        </p>
        <p className="mt-1.5 text-sm text-on-surface-variant">
          {f.remaining === 0 ? 'Todas as horas do curso já foram cumpridas.'
            : onTime ? `No seu ritmo (${f.pace} h por semestre) você fecha no prazo${f.nominal ? ` da matriz (${f.nominal})` : ''}.`
            : `No seu ritmo (${f.pace} h por semestre). ${f.nominal ? `Para terminar em ${f.nominal}, seriam ~${f.paceForNominal} h por semestre.` : ''}`}
        </p>
      </div>
    </div>
  );
}

function Presence() {
  const { current } = usePeriod();
  const { data: cal } = useCalendario(current);
  const { data: freq } = useFrequencia(current);
  const { data: aulas, loading } = useAulas(current);
  const days = useMemo(() => (aulas ? presenceByDay(aulas) : []), [aulas]);
  const s = streaks(days);
  const start = parseDay(cal?.data_inicio);
  const end = parseDay(cal?.data_fim);
  const weeksLeft = end ? Math.max(0, Math.ceil(daysBetween(new Date(), end) / 7)) : null;
  const pct = freq?.percentual_frequencia ?? null;

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title="Presença" action={<Button variant="text" size="sm" to="/retrospectiva">Ver retrospectiva</Button>} />
      <Card className="flex flex-1 flex-col rounded-2xl p-5">
        {loading ? <Skeleton className="h-64" /> : days.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Nenhuma aula lançada ainda neste semestre.</p>
        ) : (
          <>
            <div className="flex items-end gap-5">
              <p className={cx('num text-[72px]', pct !== null && pct < 75 && 'text-error')}><CountUp value={pct} suffix="%" /></p>
              {freq && pct !== null && (
                <p className="text-sm leading-5 text-on-surface-variant tabular">
                  <b className={cx('font-semibold', pct < 75 ? 'text-error' : 'text-on-surface')}>{pct < 75 ? 'Abaixo dos 75%' : 'Frequência em dia'}</b><br />
                  {freq.total_faltas} faltas em {freq.total_aulas} aulas
                </p>
              )}
            </div>
            <div className="mt-6 mb-6"><PresenceCalendar aulas={aulas} days={days} from={start ? isoDay(start) : null} to={end ?? undefined} /></div>
            <dl className="mt-auto grid grid-cols-3 divide-x divide-outline-variant/60 border-t border-outline-variant/60 pt-4">
              <Mark value={s.current} label={s.current === 1 ? 'dia seguido sem faltar' : 'dias seguidos sem faltar'} />
              <Mark value={s.best} label="dias na melhor sequência" />
              {weeksLeft !== null && <Mark value={weeksLeft} label={weeksLeft === 1 ? 'semana até o fim' : 'semanas até o fim'} />}
            </dl>
          </>
        )}
      </Card>
    </section>
  );
}

function Mark({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-2 px-4 first:pl-0 last:pr-0">
      <dt className="text-[13px] leading-[1.3] text-on-surface-variant">{label}</dt>
      <dd className="num text-[32px]">{value}</dd>
    </div>
  );
}

/** Linha só informativa (ou com um controle à direita): o texto de apoio quebra em vez de cortar. */
function InfoRow({ icon, label, sub, right }: { icon: string; label: string; sub: string; right?: ReactNode }) {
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

function KeepLoginRow() {
  const keeps = useSyncExternalStore(onSessionChange, () => session.keepsLogin);
  // Religar exige a senha, e ela só passa pelo app na tela de login
  if (!keeps) return <InfoRow icon="key" label="Manter conectado" sub="Desligado · para ligar, saia e entre de novo com a opção marcada" />;
  return (
    <InfoRow icon="key" label="Manter conectado" sub="Senha cifrada neste aparelho · o app entra de novo sozinho quando o SUAP encerra a sessão"
      right={<Switch on onChange={() => session.forgetPassword()} label="Manter conectado" />} />
  );
}

/** O que o servidor sabe sobre o uso, dito por extenso, e a chave para sair da conta. */
function UsoRow() {
  const on = useContaUso();
  return (
    <InfoRow icon="query_stats" label="Contar meu uso" sub={on ? 'O Supaco sabe seu campus, curso, turma, por onde você chegou (Instagram, por exemplo), os dias em que você abriu o app e quantas vezes cada tela é aberta. Notas e faltas ficam de fora dessa conta.' : 'Desligado: você não entra na contagem de uso'}
      right={<Switch on={on} onChange={setContaUso} label="Contar meu uso" />} />
  );
}

/** Pede confirmação na própria linha, apaga no servidor e só então sai da conta. */
function ApagarRow({ onApagado }: { onApagado: () => void }) {
  const [estado, setEstado] = useState<'' | 'confirma' | 'indo' | 'erro'>('');
  const apagar = async () => {
    setEstado('indo');
    try { await apagarDados(); onApagado(); } catch { setEstado('erro'); }
  };
  if (!estado) return <Row onClick={() => setEstado('confirma')} icon="delete_forever" label="Apagar meus dados" sub="Tudo que o Supaco guarda no servidor sobre você" danger />;
  return (
    <div role="group" aria-label="Apagar meus dados" className="rounded-sm bg-error-container p-5 text-on-error-container">
      <p className="text-lg font-semibold">Apagar tudo do servidor?</p>
      <p className="mt-1.5 text-sm leading-5 text-pretty">Somem suas notificações, preferências, figurinhas, a sessão de conferência e o registro de uso. Você também sai da conta neste aparelho. No SUAP nada muda. Se entrar de novo, começa do zero.</p>
      {estado === 'erro' && <p role="alert" className="mt-2 text-sm font-semibold">O servidor não respondeu, e nada foi apagado. Tente de novo.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={estado === 'indo'} onClick={apagar} className="state inline-flex h-11 items-center gap-2 rounded-full bg-error px-5 font-semibold text-on-error disabled:opacity-60">{estado === 'indo' ? 'Apagando' : 'Apagar'}</button>
        <button type="button" disabled={estado === 'indo'} onClick={() => setEstado('')} className="state inline-flex h-11 items-center rounded-full px-5 font-semibold">Cancelar</button>
      </div>
    </div>
  );
}

/** O painel de uso responde 404 para qualquer conta que não seja a do dono. */
function AdminTile() {
  const { data } = usePessoalAccess();
  return data ? <Tile to="/admin" icon="manage_accounts" label="Administração" sub="Quem usa o app, de onde e o quê" /> : null;
}

function ClassroomRow() {
  const [linked, setLinked] = useState(classroom.linked);
  const [busy, setBusy] = useState(false);
  const toggle = async (on: boolean) => {
    if (!on) { classroom.unlink(); setLinked(false); refreshAll(); return; }
    setBusy(true);
    try { await connectClassroom(); setLinked(true); refreshAll(); } catch { /* popup fechado */ } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-[72px] items-center gap-4 rounded-sm bg-surface-container px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="assignment" size={22} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-base">Google Classroom</p>
        <p className="text-sm text-on-surface-variant">{busy ? 'Conectando…' : linked ? 'Conectado · tarefas na Agenda' : 'Desconectado'}</p>
      </div>
      <Switch on={linked} onChange={toggle} label="Conectar Google Classroom" />
    </div>
  );
}

/** Só aparece para o dono do painel pessoal (a API responde 404 para qualquer outra conta). */
/** Só existe para quem ligou os memes. */
function AlbumTile() {
  const vibe = useVibe();
  const { vistas } = useAlbum();
  if (!memesOn(vibe)) return null;
  return <Tile to="/figurinhas" icon="style" label="Álbum de figurinhas" sub={`${vistas.length} de ${Object.keys(MEMES).length} na coleção`} />;
}

function PessoalTile() {
  const { data } = usePessoalProbe();
  if (!data) return null;
  const pending = 'pending' in data ? data.pending.length : 0;
  return <Tile to="/atividades" icon="assignment" label="Atividades" sub={pending ? `${pending} pendentes no Classroom` : 'O que o supaco fez por você'} />;
}
