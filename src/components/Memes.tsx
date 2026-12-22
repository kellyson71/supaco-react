import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { createPortal } from 'react-dom';
import { useAulas, useAvaliacoes, useCalendario, useParciais, usePeriod, useTasks } from '../lib/data';
import { classroom } from '../lib/classroom';
import { aGosto, dayGroups, decideDay, memePool, linesFor, loadPlans, MEMES, memeSrc, memesFor, planKey, REASONS, reply, SAMPLE, savePlans, say, verdictOf, type Choice, type Seen, type DayDecision, type Facts, type Reason, type Verdict } from '../lib/memes';
import { amar, banir, useAlbum, viu } from '../lib/figurinhas';
import { contarAcao } from '../lib/uso';
import { memesOn, setVibe, useVibe } from '../lib/vibe';
import type { Subject } from '../lib/suap';
import { Fill } from './Fill';
import { Figurinha } from './Figurinha';
import { Button, Chip, cx, EMPHASIZED, Icon, Segmented, spring, springBouncy } from './ui';

const TOTAL = Object.keys(MEMES).length;

/** Lado a lado no convite: a mesma informação nos dois tons. */
const EXEMPLOS = [
  { serio: 'Você possui 12 faltas disponíveis em Estrutura de Dados.', zueira: '12 faltas no bolso. dinheiro parado não rende', meme: 'falte-aula-filho' },
  { serio: 'É necessário obter nota 84 na próxima etapa.', zueira: 'precisa de 84. não é impossível, é só improvável', meme: 'probabilidade-fe' },
  { serio: 'Limite de faltas atingido em Banco de Dados.', zueira: 'não. senta lá. presença agora é igual boleto: obrigatória', meme: 'nao-sobrou-nada' },
];

/** Convite da primeira visita. Em vez de explicar o modo zueira, mostra: a chave troca o tom ali mesmo. */
export function VibePrompt() {
  const vibe = useVibe();
  const [zueira, setZueira] = useState(false);
  const [i, setI] = useState(0);
  // Alterna sozinho até a pessoa mexer na chave
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (vibe.asked || !auto) return;
    const id = setInterval(() => setZueira((z) => { if (z) setI((n) => n + 1); return !z; }), 2600);
    return () => clearInterval(id);
  }, [vibe.asked, auto]);
  const ex = EXEMPLOS[i % EXEMPLOS.length];

  return (
    <AnimatePresence initial={false}>
      {!vibe.asked && (
        <m.section key="vibe" aria-label="Escolha o tom do app" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EMPHASIZED }} className="overflow-hidden">
          <div className={cx('relative mb-4 flex min-h-60 flex-col justify-between gap-6 overflow-hidden rounded-2xl p-5 transition-colors duration-500 md:p-7', zueira ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container')}>
            <Segmented<'serio' | 'zueira'> value={zueira ? 'zueira' : 'serio'} onChange={(v) => { setAuto(false); setZueira(v === 'zueira'); }} className="self-start"
              options={[{ value: 'serio', label: 'Sério', icon: 'school' }, { value: 'zueira', label: 'Zueira', icon: 'celebration' }]} />
            <div className="flex min-h-28 items-center gap-5">
              <AnimatePresence mode="wait" initial={false}>
                <m.p key={`${i}${zueira}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22, ease: EMPHASIZED }}
                  className={cx('min-w-0 flex-1 text-balance', zueira ? 'text-[26px] leading-[1.1] font-semibold tracking-[-0.02em] md:text-[40px]' : 'text-lg leading-6 text-on-surface-variant md:text-2xl md:leading-8')}>
                  {zueira ? ex.zueira : ex.serio}
                </m.p>
              </AnimatePresence>
              <AnimatePresence>
                {zueira && (
                  <m.div key={ex.meme} initial={{ scale: 0, rotate: 30 }} animate={{ scale: 1, rotate: 5 }} exit={{ scale: 0, rotate: -20 }} transition={springBouncy} className="shrink-0 md:mr-6">
                    <Figurinha id={ex.meme} alt="" className="size-24 md:size-36" />
                  </m.div>
                )}
              </AnimatePresence>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button icon="celebration" onClick={() => setVibe({ tone: 'zueira', memes: true, asked: true })}>Quero a zueira</Button>
              <Button variant="text" onClick={() => setVibe({ asked: true })} className="!text-current">Fico no sério</Button>
              <span className="text-[13px] opacity-75 max-md:hidden">Dá para trocar quando quiser em Você, Aparência.</span>
            </div>
          </div>
        </m.section>
      )}
    </AnimatePresence>
  );
}

const HERO: Record<Verdict, { box: string; tag: string; dot: string }> = {
  pode: { box: 'bg-success-container text-on-success-container', tag: 'pode', dot: 'bg-success' },
  depende: { box: 'bg-warning-container text-on-warning-container', tag: 'depende', dot: 'bg-warning' },
  'melhor-nao': { box: 'bg-error-container text-on-error-container', tag: 'melhor não', dot: 'bg-error' },
  zerou: { box: 'bg-error-container text-on-error-container', tag: 'não', dot: 'bg-error' },
  estourou: { box: 'bg-error-container text-on-error-container', tag: 'já era', dot: 'bg-error' },
};

const short = (name: string) => name.split(' ').slice(0, 2).join(' ');

/** Menu de escolha: o dia inteiro ou uma matéria só. */
function ScopeMenu({ day, sel, onPick }: { day: DayDecision; sel: number; onPick: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);

  // O menu vai para fora da fileira (que rola na horizontal e cortaria o que passa da borda)
  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 280)) });
  };
  useEffect(() => {
    if (!open) return;
    place();
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !menu.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  const cur = sel >= 0 ? day.decisions[sel] : null;
  const options = [{ i: -1, label: `dia inteiro · ${day.lessons} ${day.lessons === 1 ? 'aula' : 'aulas'}`, verdict: day.verdict }, ...day.decisions.map((d, i) => ({ i, label: `gazear ${short(d.target.subject.name)} · ${d.target.item.start}`, verdict: d.verdict }))];
  const current = options.find((o) => o.i === sel) ?? options[0];

  return (
    <>
      <button ref={btn} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}
        className={cx('state flex h-8 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium', cur ? 'border-transparent bg-secondary-container text-on-secondary-container' : 'border-outline-variant text-on-surface-variant')}>
        <span className={cx('size-2 rounded-full', HERO[current.verdict].dot)} />
        {current.label}
        <m.span animate={{ rotate: open ? 180 : 0 }} className="inline-flex"><Icon name="expand_more" size={18} /></m.span>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <m.ul ref={menu} role="listbox" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: EMPHASIZED }}
              style={{ top: pos.top, left: pos.left }}
              className="fixed z-[70] max-h-[60vh] w-72 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl bg-surface-container-high py-1 text-on-surface shadow-[0_8px_28px_rgb(0_0_0/0.3)] ring-1 ring-outline-variant/50">
              {options.map((o) => (
                <li key={o.i} role="option" aria-selected={o.i === sel}>
                  <button onClick={() => { onPick(o.i); setOpen(false); }} className={cx('state flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm', o.i === sel && 'bg-secondary-container text-on-secondary-container')}>
                    <span className={cx('size-2.5 shrink-0 rounded-full', HERO[o.verdict].dot)} />
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    <span className="shrink-0 text-xs font-medium opacity-80">{HERO[o.verdict].tag}</span>
                  </button>
                </li>
              ))}
            </m.ul>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

/**
 * O baralho de memes: arraste a carta de cima para qualquer lado (ou toque nela) e a próxima aparece.
 * As de trás são figurinhas de verdade, então dá para ver o que vem.
 */
function Baralho({ atual, fundo, onJogar }: { atual: string; fundo: string[]; onJogar: () => void }) {
  const lado = useRef(1);
  const arrastou = useRef(false);
  const jogar = (dir: number) => { lado.current = dir; contarAcao('meme-trocado'); onJogar(); };
  return (
    <div className="relative size-60 md:size-72 lg:size-80">
      {fundo.map((id, i) => (
        <m.div key={i} aria-hidden animate={{ rotate: i ? 9 : -7, x: i ? 14 : -12, y: i ? 8 : 4 }} transition={spring} className="absolute inset-0" style={{ zIndex: -i }}>
          <Figurinha id={id} alt="" className="size-full brightness-[.55]" />
        </m.div>
      ))}
      <AnimatePresence initial={false}>
        <m.button key={atual} drag dragSnapToOrigin dragElastic={0.9} dragMomentum={false} whileDrag={{ scale: 1.04, cursor: 'grabbing' }}
          onDragStart={() => { arrastou.current = true; }}
          onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 90 || Math.abs(i.velocity.x) > 500) jogar(Math.sign(i.offset.x) || 1); setTimeout(() => { arrastou.current = false; }); }}
          onClick={() => { if (!arrastou.current) jogar(lado.current * -1); }}
          initial={{ scale: 0.9, rotate: -5, opacity: 0 }} animate={{ scale: 1, rotate: 2, opacity: 1, x: 0 }}
          exit={{ x: lado.current * 420, rotate: lado.current * 28, opacity: 0, transition: { duration: 0.32, ease: 'easeIn' } }} transition={spring}
          aria-label={`${MEMES[atual]}. Toque ou arraste para ver outro`} className="absolute inset-0 z-10 cursor-grab touch-pan-y">
          <Figurinha id={atual} className="size-full" />
        </m.button>
      </AnimatePresence>
    </div>
  );
}

function Reacao({ icon, label, on, off, onClick }: { icon: string; label: string; on?: boolean; off?: boolean; onClick: () => void }) {
  return (
    <m.button onClick={onClick} disabled={off} aria-label={label} title={label} aria-pressed={on} whileTap={{ scale: 0.8 }} transition={springBouncy}
      className={cx('state flex size-12 items-center justify-center rounded-full disabled:opacity-50', on && 'bg-current/15')}>
      <Icon name={icon} size={24} fill={on} />
    </m.button>
  );
}

/**
 * Topo da Hoje no modo zueira: dá para faltar o dia? O veredito vale para todas as aulas do dia
 * (o pior caso manda); dá para trocar o dia e escolher uma matéria só para ver se dá para gazear.
 * Botão direito (ou toque longo) na resposta mostra os outros motivos, do que mais ao que menos pesou.
 */
export function SkipHero({ subjects, now, holiday }: { subjects: Subject[]; now: Date; holiday?: boolean }) {
  const vibe = useVibe();
  const gostos = useAlbum();
  const { current } = usePeriod();
  const { data: aulas } = useAulas(current);
  const { data: cal } = useCalendario(current);
  const { data: avaliacoes } = useAvaliacoes();
  const { data: parciais } = useParciais(current);
  const { data: tasks } = useTasks(classroom.linked && classroom.tokenValid);
  const [dayI, setDayI] = useState(0);
  /** -1 = o dia todo; senão, o índice da aula. */
  const [sel, setSel] = useState(-1);
  const [roll, setRoll] = useState(0);
  /** Memes e frases que já saíram: "outra" foge deles para não repetir. */
  const [seen, setSeen] = useState<Seen>({ memes: [], lines: [] });
  /** 0 = a resposta de verdade; n = o n-ésimo motivo da lista (do mais ao menos pesado). */
  const [alt, setAlt] = useState(0);
  const [plans, setPlans] = useState(loadPlans);
  const [debug, setDebug] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [forced, setForced] = useState<{ reason: Reason; line: number; facts?: Facts } | null>(null);

  const groups = useMemo(() => dayGroups(subjects, now, holiday), [subjects, now, holiday]);
  const group = groups[Math.min(dayI, groups.length - 1)];
  const day = useMemo(() => (group ? decideDay(group.targets, { subjects, now, aulas, cal, avaliacoes, parciais, tasks }) : null), [group, subjects, now, aulas, cal, avaliacoes, parciais, tasks]);

  const memes = memesOn(vibe);
  const mostrado = useRef<string | null>(null);
  useEffect(() => { if (memes && mostrado.current) viu(mostrado.current); });

  if (vibe.tone !== 'zueira' || !day || !group) return null;
  const gosto = { ...gostos, palavrao: vibe.palavrao };
  const single = sel >= 0 ? day.decisions[Math.min(sel, day.decisions.length - 1)] : null;
  const decision = single ?? day.pivot;
  const verdict = forced ? verdictOf(forced.reason) : single ? single.verdict : day.verdict;
  const h = HERO[verdict];

  // Outros motivos que pesaram nessa decisão, para explorar com o botão direito
  const others = decision.factors;
  const altFactor = alt > 0 ? others[(alt - 1) % others.length] : null;
  const view = forced ?? (altFactor ? { reason: altFactor.reason, line: roll } : null);
  const viewFacts = forced ? forced.facts ?? SAMPLE : decision.facts;
  const said = view
    ? say(decision, now, view.line + roll, seen, view.reason, viewFacts, verdictOf(view.reason), gosto)
    : say(decision, now, roll, seen, undefined, undefined, undefined, gosto);
  mostrado.current = said.meme;
  // As duas cartas de trás são as próximas que podem sair
  const fundo = aGosto(memePool(view?.reason ?? decision.main, verdict), gosto).filter((id) => id !== said.meme && !seen.memes.includes(id)).slice(0, 2);
  const scope = single ? [single.target] : group.targets;
  const keys = scope.map(planKey);
  const plan = keys.every((k) => plans[k] === plans[keys[0]]) ? plans[keys[0]] : undefined;
  const linha = plan && !view ? reply(plan, verdict, keys[0]) : said.line;
  const { facts } = decision;
  const when = group.when;

  const choose = (choice: Choice | null) => {
    const next = { ...plans };
    keys.forEach((k) => { if (choice) next[k] = choice; else delete next[k]; });
    setPlans(next);
    savePlans(next);
    if (choice === 'faltar' && verdict === 'pode') {
      import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 60, spread: 60, origin: { y: 0.25 }, disableForReducedMotion: true }));
    }
  };
  const reset = () => { setRoll(0); setForced(null); setAlt(0); setSeen({ memes: [], lines: [] }); };
  /** Troca a resposta por outra, lembrando o que acabou de aparecer. */
  const another = () => {
    setSeen((s) => ({ memes: [said.meme, ...s.memes].slice(0, 5), lines: [said.line, ...s.lines].slice(0, 4) }));
    setForced(null);
    setRoll((n) => n + 1);
  };
  const pickScope = (i: number) => { setSel(i); reset(); };
  const pickDay = (i: number) => { setDayI(i); setSel(-1); reset(); };
  const explore = (e: MouseEvent) => {
    e.preventDefault();
    setForced(null);
    setSeen({ memes: [], lines: [] });
    setAlt((n) => (n + 1) % (others.length + 1));
  };

  const compartilhar = async () => {
    setEnviando(true);
    try {
      const { compartilharFigurinha } = await import('../lib/compartilhar');
      contarAcao('meme-enviado');
      await compartilharFigurinha({ meme: said.meme, titulo: h.tag, frase: linha, cor: verdict });
    } finally { setEnviando(false); }
  };

  return (
    <div>
      {/* Qual dia, e o dia inteiro ou uma matéria só */}
      <div className="no-scrollbar -mx-4 mb-2 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {groups.length > 1 && groups.map((g, i) => (
          <Chip key={g.date} selected={i === dayI} onClick={() => pickDay(i)} label={g.when} />
        ))}
        {groups.length > 1 && <span className="mx-1 h-5 w-px shrink-0 bg-outline-variant" />}
        <ScopeMenu day={day} sel={sel} onPick={pickScope} />
      </div>

      <section aria-label="Posso faltar?" onContextMenu={explore} className={cx('relative overflow-hidden rounded-t-2xl rounded-b-sm p-5 md:p-8', h.box)}>
        {/* O cartão enche com as faltas já gastas na matéria que decide */}
        <Fill value={facts.limit ? facts.used / facts.limit : 0} className="opacity-10" />
        <div className={cx('relative grid gap-x-10 gap-y-7', memes && 'md:grid-cols-[minmax(0,1fr)_auto] md:items-center')}>
          <div className="flex min-w-0 flex-col">
            <p className="text-sm font-semibold">
              {forced ? `prévia da situação: ${forced.reason}` : altFactor ? `outro motivo, ${alt} de ${others.length}: ${altFactor.label}` : single ? `gazear ${single.target.subject.name}, ${when} às ${single.target.item.start}?` : `faltar ${when} inteiro?`}
            </p>
            {/* O veredito cai na tela como um carimbo */}
            <AnimatePresence mode="popLayout" initial={false}>
              <m.h2 key={verdict + dayI + sel} initial={{ scale: 1.5, opacity: 0, rotate: 3 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                className="mt-1 origin-left text-[clamp(4.25rem,11.5vw,10rem)] leading-[0.82] font-bold tracking-[-0.06em] [word-spacing:-0.08em] max-md:pb-1">
                {h.tag}
              </m.h2>
            </AnimatePresence>
            <AnimatePresence mode="wait" initial={false}>
              <m.p key={linha + alt} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18, ease: EMPHASIZED }}
                className="mt-5 min-h-[3.4em] max-w-[36rem] text-[21px] leading-[1.2] font-semibold tracking-[-0.01em] text-pretty md:mt-7 md:text-[28px]">
                {linha}
              </m.p>
            </AnimatePresence>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {forced || altFactor ? (
                <Button variant="tonal" icon="close" onClick={reset}>voltar à resposta</Button>
              ) : plan ? (
                <>
                  <span className="flex items-center gap-2 text-[15px] font-semibold"><Icon name={plan === 'faltar' ? 'weekend' : 'school'} size={22} fill />{plan === 'faltar' ? 'você vai faltar' : 'você vai pra aula'}</span>
                  <Button variant="text" onClick={() => choose(null)} className="!text-current">mudei de ideia</Button>
                </>
              ) : (
                <>
                  <Button icon="weekend" onClick={() => choose('faltar')}>vou faltar</Button>
                  <Button variant="tonal" icon="school" onClick={() => choose('aula')}>vou pra aula</Button>
                </>
              )}
              {!memes && !plan && <Button variant="text" icon="refresh" onClick={() => another()} className="!text-current">outra</Button>}
            </div>
          </div>

          {memes && (
            <div className="flex flex-col items-center gap-4 md:mr-4">
              <Baralho atual={said.meme} fundo={fundo} onJogar={another} />
              <div className="flex items-center gap-1">
                <Reacao icon="thumb_down" label="Sem graça: não mostrar mais" on={gostos.nao.includes(said.meme)} onClick={() => { banir(said.meme); another(); }} />
                <Reacao icon="favorite" label="Amei: mostrar mais" on={gostos.amei.includes(said.meme)} onClick={() => amar(said.meme)} />
                <Reacao icon="ios_share" label="Mandar no grupo" onClick={compartilhar} off={enviando} />
                <Reacao icon="refresh" label="Outro meme" onClick={() => another()} />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Por que essa resposta: no dia todo, o veredito de cada matéria; numa só, o que pesou */}
      <div className="mt-1 overflow-hidden rounded-t-sm rounded-b-2xl bg-surface-container">
        {single || day.decisions.length === 1 ? (
          <div className="p-4 md:px-8 md:py-5">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              {decision.factors.slice(0, 6).map((f) => (
                <li key={f.reason} className="flex items-center gap-1.5">
                  <Icon name={f.weight > 0 ? 'check' : f.weight < 0 ? 'priority_high' : 'info'} size={18} weight={600} className={f.weight > 0 ? 'text-success' : f.weight < 0 ? 'text-error' : 'text-on-surface-variant'} />{f.label}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-on-surface-variant tabular">
              {facts.used} de {facts.limit} faltas usadas
              {decision.verdict !== 'estourou' && <>; faltando essa ({facts.cost} {facts.cost === 1 ? 'aula' : 'aulas'}), {facts.after < 0 ? `estoura em ${-facts.after}` : `sobram ${facts.after}`}</>}
            </p>
          </div>
        ) : (
          <ul className="grid divide-outline-variant/50 max-md:divide-y md:auto-cols-fr md:grid-flow-col md:divide-x">
            {day.decisions.map((d, i) => (
              <li key={planKey(d.target)}>
                <button onClick={() => pickScope(i)} className="state flex h-full w-full items-start gap-3 px-5 py-3.5 text-left md:px-6 md:py-4">
                  <span className={cx('mt-1.5 size-3 shrink-0 rounded-full', HERO[d.verdict].dot)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{d.target.subject.name}</span>
                    <span className="block truncate text-[13px] text-on-surface-variant">{d.target.item.start}, {d.factors[0]?.label}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{HERO[d.verdict].tag}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-end gap-1 border-t border-outline-variant/50 px-2 py-1">
          <Button variant="text" size="sm" icon="troubleshoot" onClick={() => setDebug(true)}>como eu decidi</Button>
          {single && <Button variant="text" size="sm" icon="arrow_outward" to={`/disciplinas/${decision.target.subject.code}`}>abrir matéria</Button>}
          {memes && <Button variant="text" size="sm" icon="style" to="/figurinhas">{`álbum ${gostos.vistas.length}/${TOTAL}`}</Button>}
        </div>
      </div>

      <AnimatePresence>
        {debug && <SkipDebug day={day} onClose={() => setDebug(false)} onPreview={(reason, line, facts) => { setAlt(0); setForced({ reason, line, facts }); setRoll(0); setDebug(false); }} />}
      </AnimatePresence>
    </div>
  );
}

/** Depuração: a conta de cada aula do dia e todas as situações possíveis, com frases e memes. */
function SkipDebug({ day, onClose, onPreview }: { day: DayDecision; onClose: () => void; onPreview: (reason: Reason, line: number, facts?: Facts) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label="Como a decisão foi tomada">
      <m.div className="absolute inset-0 bg-black/50" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <m.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.3, ease: EMPHASIZED }}
        className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl bg-surface-container-high text-on-surface sm:max-w-2xl sm:rounded-xl">
        <div className="flex items-center gap-3 px-5 pt-4 pb-2">
          <h2 className="flex-1 text-xl font-semibold tracking-tight">Como a decisão foi tomada</h2>
          <button onClick={onClose} aria-label="Fechar" className="state flex size-10 items-center justify-center rounded-full"><Icon name="close" /></button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <section>
            <p className="mb-2 text-sm font-medium text-on-surface-variant">Aulas do dia · veredito do dia: {HERO[day.verdict].tag} (vale o pior caso)</p>
            <div className="flex flex-col gap-2">
              {day.decisions.map((d) => (
                <div key={planKey(d.target)} className="rounded-xl bg-surface-container-highest p-3 text-sm">
                  <p className="flex items-center gap-2 font-medium"><span className={cx('size-2.5 rounded-full', HERO[d.verdict].dot)} />{d.target.subject.name} · {d.target.item.start}
                    <span className="ml-auto tabular">{HERO[d.verdict].tag} · soma {d.score > 0 ? '+' : ''}{d.score} · motivo: {d.main}</span></p>
                  <table className="mt-2 w-full text-xs">
                    <tbody>
                      {d.factors.map((f) => (
                        <tr key={f.reason} onClick={() => onPreview(f.reason, 0, d.facts)} onContextMenu={(e) => { e.preventDefault(); onPreview(f.reason, 0, d.facts); }} title="Ver essa frase no topo da Hoje, com os dados reais"
                          className="cursor-pointer border-t border-outline-variant/40 hover:bg-surface-container">
                          <td className={cx('w-10 py-1 font-semibold tabular', f.weight > 0 ? 'text-success' : f.weight < 0 ? 'text-error' : 'text-on-surface-variant')}>{f.weight > 0 ? '+' : ''}{f.weight}</td>
                          <td className="w-32 py-1 text-on-surface-variant">{f.reason}</td>
                          <td className="py-1">{f.label}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-on-surface-variant">pode: soma ≥ 1 · depende: de −2 a 0 · melhor não: ≤ −3 · toque (ou botão direito) num fator para ver a frase dele com os dados reais</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <p className="mb-2 text-sm font-medium text-on-surface-variant">Todas as situações · toque numa frase para ver no topo da Hoje (com dados de exemplo)</p>
            <div className="flex flex-col gap-2">
              {REASONS.map((r) => (
                <div key={r} className="rounded-xl bg-surface-container-highest p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <span className={cx('size-2.5 rounded-full', HERO[verdictOf(r)].dot)} />
                    <p className="flex-1 text-sm font-medium">{r}</p>
                    {memesFor(r).map((id) => <img key={id} src={memeSrc(id)} alt={MEMES[id]} loading="lazy" className="size-10 rounded-md object-cover" />)}
                  </div>
                  <ul className="flex flex-col gap-1">
                    {linesFor(r).map((line, i) => (
                      <li key={i}><button onClick={() => onPreview(r, i)} className="state w-full rounded-lg bg-surface-container px-3 py-1.5 text-left text-sm">{line}</button></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      </m.div>
    </div>,
    document.body,
  );
}
