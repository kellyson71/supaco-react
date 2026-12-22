import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { animate, AnimatePresence, m, useReducedMotion } from 'motion/react';
import { compartilharCartao } from '../lib/compartilhar';
import { viu } from '../lib/figurinhas';
import { ENTRADAS, ORDEM } from '../lib/formas';
import { PERFIS, texto, type Cena, type Perfil, type Resumo, type Texto } from '../lib/retro';
import { TONES, type Tone } from '../lib/tones';
import { useThemeState } from '../lib/theme';
import { BATIDA, COMPASSO, Trilha } from '../lib/trilha';
import { contarAcao } from '../lib/uso';
import { memesOn, useVibe } from '../lib/vibe';
import { WEEKDAYS_SHORT } from '../lib/schedule';
import { golpe, Letras, tamanho } from './Cinetico';
import { Fill } from './Fill';
import { Figurinha } from './Figurinha';
import { cx, EMPHASIZED, Icon, Shape, springBouncy, type ShapeName } from './ui';

const tom = (t: Tone) => cx(TONES[t].color, TONES[t].on);
const COR: Record<Cena['tipo'], string> = {
  abertura: 'bg-primary text-on-primary', horas: 'bg-tertiary-container text-on-tertiary-container', semana: 'bg-inverse-surface text-inverse-on-surface',
  sequencia: tom('yellow'), emenda: tom('orange'), duelo: 'bg-surface-container-high text-on-surface', virada: tom('sky'), raspando: 'bg-error-container text-on-error-container',
  inteira: tom('pink'), mes: tom('lilac'), professor: tom('teal'), assunto: 'bg-surface-container text-on-surface', semestres: 'bg-secondary-container text-on-secondary-container',
  perfil: 'bg-primary-container text-on-primary-container', fim: 'bg-surface text-on-surface',
};

// ---------- O tempo ----------
// Tudo é contado em batidas da música. Uma cena tem três atos: a chamada ocupa a tela (0), o fato entra com a arte (FATO)
// e a frase fecha (FRASE). A cena sempre troca na cabeça de um compasso.
const FATO = 4, FRASE = 8;
const DURACAO: Partial<Record<Cena['tipo'], number>> = { abertura: 12, perfil: 20 };
/** Com as animações desligadas, a cena já nasce no fim. */
const PRONTA = 99;

/** Quantas batidas já passaram nesta cena. */
const Batida = createContext(0);
const useBatida = () => useContext(Batida);
const em = (batidas: number) => batidas * BATIDA;

type Ponto = { i: number; dir: 1 | -1; base: number; fim: number; dura: number; fase: number };

/**
 * A retrospectiva em tela cheia, no ritmo da música: uma cena por fato, que passa sozinha. Tocar avança (no terço da
 * esquerda, volta), segurar pausa, e as setas, o espaço, o M e o Esc funcionam no teclado.
 */
export function Stories({ cenas, nome, semente, onClose }: { cenas: Cena[]; nome: string; semente: string; onClose: () => void }) {
  const vibe = useVibe();
  const zueira = vibe.tone === 'zueira';
  const { prefs } = useThemeState();
  const parado = !!(useReducedMotion() || prefs.reduceMotion);
  const trilha = useRef<Trilha>(null);
  const [mudo, setMudo] = useState(false);
  const [pronta, setPronta] = useState(false);
  const [pausa, setPausa] = useState(false);
  const [p, setP] = useState<Ponto>({ i: 0, dir: 1, base: 0, fim: DURACAO[cenas[0].tipo]!, dura: em(DURACAO[cenas[0].tipo]!), fase: 0 });
  const [b, setB] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const segura = useRef<{ timer?: ReturnType<typeof setTimeout>; pausou: boolean }>({ pausou: false });
  const { i } = p;
  const ultima = i === cenas.length - 1;
  const c = cenas[i];
  const t = texto(c, { nome, zueira, semente });

  const ir = (dir: 1 | -1) => {
    const n = Math.max(0, Math.min(cenas.length - 1, i + dir));
    if (n === i) return;
    const agora = trilha.current?.agora() ?? 0, base = Math.round(agora / BATIDA);
    const fim = Math.ceil((base + (DURACAO[cenas[n].tipo] ?? 16)) / COMPASSO) * COMPASSO;
    setB(0);
    setP({ i: n, dir, base, fim, dura: em(fim) - agora, fase: -(agora % BATIDA) });
    setPausa(false);
  };
  const silenciar = () => { const v = !mudo; setMudo(v); trilha.current?.silenciar(v); };

  // A música: espera um instante por ela para as duas começarem juntas; se demorar, a história começa sem som
  useEffect(() => {
    const tr = new Trilha();
    let vivo = true;
    trilha.current = tr;
    setMudo(tr.mudo);
    void Promise.race([tr.carregar(), new Promise((ok) => setTimeout(ok, 1500))]).then(() => { if (vivo) { tr.iniciar(); setPronta(true); } });
    const sumiu = () => { if (document.hidden) setPausa(true); };
    document.addEventListener('visibilitychange', sumiu);
    return () => { vivo = false; tr.encerrar(); document.removeEventListener('visibilitychange', sumiu); };
  }, []);
  useEffect(() => { if (pronta) { if (pausa) trilha.current?.pausar(); else trilha.current?.iniciar(); } }, [pausa, pronta]);

  // O relógio: avisa a cena a cada batida e troca de cena no fim
  useEffect(() => {
    if (parado || !pronta) return;
    let id = 0;
    const tique = () => {
      const g = Math.floor((trilha.current?.agora() ?? 0) / BATIDA + 0.002);
      if (!ultima && g >= p.fim) { ir(1); return; }
      setB(Math.max(0, Math.min(32, g - p.base)));
      id = requestAnimationFrame(tique);
    };
    id = requestAnimationFrame(tique);
    return () => cancelAnimationFrame(id);
  }, [p, parado, pronta]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    contarAcao('retro-assistida');
    return () => { document.documentElement.style.overflow = rolagem; antes?.focus?.(); };
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      trilha.current?.destravar();
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') ir(1);
      else if (e.key === 'ArrowLeft') ir(-1);
      else if (e.key.toLowerCase() === 'm') silenciar();
      else if (e.key === ' ' && e.target === box.current) { e.preventDefault(); setPausa((v) => !v); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const solta = () => { clearTimeout(segura.current.timer); if (segura.current.pausou) setPausa(false); };
  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label="Retrospectiva" tabIndex={-1} className={cx('fixed inset-0 z-[90] overflow-hidden outline-none select-none', COR.abertura, pausa && 'parada')}>
      <AnimatePresence initial={false}>
        <m.div key={i} exit={{ opacity: 0.999 }} transition={{ duration: 0.75 }} style={{ '--fase': `${p.fase}s` } as CSSProperties} className="absolute inset-0"
          onPointerDown={() => { segura.current = { pausou: false, timer: setTimeout(() => { segura.current.pausou = true; setPausa(true); }, 260) }; }}
          onPointerCancel={solta}
          onPointerUp={(e) => {
            const segurou = segura.current.pausou;
            solta();
            trilha.current?.destravar();
            if (!segurou) { if (pausa) setPausa(false); else ir(e.clientX < window.innerWidth / 3 ? -1 : 1); }
          }}>
          <Entrada tipo={parado || !pronta || (i === 0 && p.dir > 0) ? null : p.dir < 0 ? 'volta' : ORDEM[i % ORDEM.length]} className={COR[c.tipo]}>
            {pronta || parado ? <Batida.Provider value={parado ? PRONTA : b}><Tela c={c} t={t} meme={memesOn(vibe)} nome={nome} zueira={zueira} /></Batida.Provider> : <Afinando />}
          </Entrada>
        </m.div>
      </AnimatePresence>

      <div className={cx('pointer-events-none absolute inset-x-0 top-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-10 md:pt-6', COR[c.tipo].split(' ').filter((x) => x.startsWith('text-')).join(' '))}>
        <div className="flex gap-1.5" aria-hidden>
          {cenas.map((_, n) => (
            <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-current/25">
              {(n < i || (n === i && (ultima || parado))) && <span className="block h-full bg-current" />}
              {n === i && !ultima && !parado && pronta && <span key={i} style={{ animationDuration: `${p.dura}s` }} className="cena block h-full bg-current" />}
            </span>
          ))}
        </div>
        <div className="mt-2 flex justify-end gap-1">
          <Botao icon={mudo ? 'volume_off' : 'volume_up'} label={mudo ? 'Ligar a música' : 'Desligar a música'} onClick={silenciar} />
          {!ultima && !parado && <Botao icon={pausa ? 'play_arrow' : 'pause'} label={pausa ? 'Continuar' : 'Pausar'} onClick={() => setPausa((v) => !v)} />}
          <Botao icon="close" label="Fechar" onClick={onClose} />
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{t.antes} {t.titulo}. {t.depois}</p>
    </div>, document.body);
}

const Botao = ({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="state pointer-events-auto flex size-11 items-center justify-center rounded-full"><Icon name={icon} size={26} /></button>
);

/** A cor da cena nova cobre a antiga numa forma que abre em pouco mais de uma batida. */
function Entrada({ tipo, className, children }: { tipo: string | null; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (tipo) ref.current?.animate(ENTRADAS[tipo](), { duration: em(1.4) * 1000, easing: tipo === 'persiana' || tipo === 'zíper' ? 'linear' : 'cubic-bezier(.3,0,.1,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className={cx('absolute inset-0 isolate overflow-hidden', className)}>{children}</div>;
}

const Afinando = () => <div className="flex h-full items-center justify-center"><Shape shape="sunny" size={140} spin className="pulso" /></div>;

// ---------- Texto em movimento ----------

/** O primeiro ato: a frase de chamada enche a tela, uma palavra a cada meia batida, e sai para dar lugar ao fato. */
function Chamada({ s, ate = FATO }: { s: string; ate?: number }) {
  const b = useBatida();
  const palavras = s.split(' ');
  const passo = Math.min(0.5, (ate - 1.5) / palavras.length);
  return (
    <AnimatePresence>
      {b < ate && (
        <m.div key="chamada" aria-hidden exit={{ y: '-14vh', opacity: 0 }} transition={{ duration: 0.24, ease: 'easeIn' }} className="absolute inset-0 flex items-center px-6 md:px-16">
          <p className="max-w-[82rem] leading-[0.95] font-semibold tracking-[-0.045em] text-balance" style={tamanho(s, s.length > 34 ? 12 : 15, s.length > 34 ? 8 : 11)}>
            {palavras.map((w, n) => (
              <m.span key={n} initial={{ scale: 1.9, opacity: 0, rotate: n % 2 ? 5 : -5 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ ...golpe, opacity: { duration: 0.06, delay: em(n * passo) }, delay: em(n * passo) }} className="mr-[0.22em] inline-block">{w}</m.span>
            ))}
          </p>
        </m.div>
      )}
    </AnimatePresence>
  );
}

/** Conta de `de` até `ate`, desacelerando, e para em cima da batida. */
function Conta({ de = 0, ate, batidas = 3 }: { de?: number; ate: number; batidas?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const pronta = useBatida() === PRONTA;
  useEffect(() => {
    const el = ref.current!;
    if (pronta) { el.textContent = String(ate); return; }
    const ctl = animate(de, ate, { duration: em(batidas), ease: [0.2, 0.6, 0.2, 1], onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
    return () => ctl.stop();
  }, [de, ate, batidas, pronta]);
  return <span ref={ref} className="tabular">{de}</span>;
}

/** O segundo e o terceiro atos: a chamada volta pequena, o título bate e a frase fecha. `num` conta o número do título. */
function Fala({ t, num, className, inicio = FATO, frase = FRASE, children }: { t: Texto; num?: boolean; className?: string; inicio?: number; frase?: number; children?: ReactNode }) {
  const b = useBatida();
  if (b < inicio) return null;
  const [n, ...resto] = t.titulo.split(' ');
  return (
    <div className={cx('relative max-w-[74rem]', className)}>
      <m.p initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={golpe} className="text-xl leading-7 font-semibold text-balance md:text-3xl md:leading-10">{t.antes}</m.p>
      {children ?? (num ? (
        <p aria-hidden className="num mt-3" style={tamanho(t.titulo, 17, 14, 0.86)}>
          <m.span initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={golpe} className="mr-[0.25em] inline-block origin-left"><Conta ate={Number(n)} /></m.span>
          <Letras s={resto.join(' ')} className="!inline-block" atraso={em(1)} />
        </p>
      ) : <Letras s={t.titulo} className="mt-3 leading-[0.94] font-semibold tracking-[-0.045em]" style={tamanho(t.titulo, t.titulo.length > 12 ? 14 : 18, t.titulo.length > 12 ? 11 : 14)} />)}
      {/* O lugar da frase já fica guardado, para o título não pular quando ela chega */}
      <m.p initial={false} animate={b >= frase ? { y: 0, opacity: 1 } : { y: 28, opacity: 0 }} transition={golpe} className="mt-5 max-w-[38rem] text-lg leading-7 font-medium text-pretty md:mt-7 md:text-2xl md:leading-9">{t.depois}</m.p>
    </div>
  );
}

const Palco = ({ children, em: onde = 'justify-end' }: { children: ReactNode; em?: string }) => (
  <div className={cx('relative flex h-full flex-col px-6 pt-28 pb-[max(3rem,env(safe-area-inset-bottom))] md:px-16 md:pt-32 md:pb-16', onde)}>{children}</div>
);

// ---------- Arte ----------

/** Faixas de texto gigante que correm em sentidos opostos atrás da cena. */
function Correndo({ s, linhas = 5, className = 'opacity-[.09]' }: { s: string; linhas?: number; className?: string }) {
  const volta = Array.from({ length: Math.max(4, Math.ceil(44 / (s.length + 1))) }, () => s).join(' ') + ' ';
  return (
    <div aria-hidden className={cx('absolute inset-[-12%] -z-10 flex rotate-[-7deg] flex-col justify-center gap-[1vmin] overflow-hidden', className)}>
      {Array.from({ length: linhas }, (_, n) => (
        <p key={n} className={cx('w-max text-[19vmin] leading-[0.92] font-bold tracking-[-0.05em] whitespace-pre', n % 2 ? 'corre' : 'corre-volta')}>{volta}{volta}</p>
      ))}
    </div>
  );
}

/** Anéis que nascem no centro da forma, um a cada batida. */
function Aneis({ shape, className, n = 4 }: { shape: ShapeName; className: string; n?: number }) {
  return (
    <span aria-hidden className={cx('absolute -z-10 flex items-center justify-center', className)}>
      {Array.from({ length: n }, (_, k) => (
        <m.span key={k} initial={{ scale: 0.15, opacity: 0 }} animate={{ scale: [0.15, 1.7], opacity: [0.32, 0], rotate: [0, 40] }} transition={{ duration: em(n), ease: 'linear', repeat: Infinity, delay: em(k) }} className="absolute"><Shape shape={shape} size={520} /></m.span>
      ))}
    </span>
  );
}

type Props = { c: Cena; t: Texto; meme: boolean; nome: string; zueira: boolean };
function Tela({ c, t, meme, nome, zueira }: Props) {
  const b = useBatida();
  const fato = b >= FATO;
  switch (c.tipo) {
    case 'abertura': return <Abertura ano={c.ano} t={t} />;
    case 'horas': return (
      <>
        {fato && <><Correndo s="aula" linhas={6} /><span aria-hidden className="absolute inset-0 -z-10"><Fill value={0.62} dir="up" className="opacity-10" /><Fill value={0.4} dir="up" className="opacity-10" /></span></>}
        <Chamada s={t.antes} />
        <Palco em="justify-center"><Fala t={t} num /></Palco>
      </>
    );
    case 'semana': {
      const max = Math.max(...c.porDia), dias = [1, 2, 3, 4, 5, 6].filter((d) => d <= 5 || c.porDia[d] > 0);
      // Os outros dias sobem primeiro, um por meia batida; o campeão espera e entra por último
      const fila = [...dias.filter((d) => d !== c.dia), c.dia];
      return (
        <>
          <Chamada s={t.antes} />
          {fato && (
            <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 flex h-[50%] items-end gap-1.5 px-6 md:gap-3 md:px-16">
              {dias.map((d) => {
                const quando = em(d === c.dia ? 3.5 : fila.indexOf(d) * 0.5);
                return (
                  <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-3">
                    <m.span initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...golpe, delay: quando + 0.12 }} className="num text-2xl md:text-5xl">{c.porDia[d]}</m.span>
                    <m.div initial={{ height: 0 }} animate={{ height: `${Math.max(9, (c.porDia[d] / max) * 78)}%` }} transition={{ type: 'spring', stiffness: 260, damping: d === c.dia ? 14 : 22, delay: quando }}
                      className={cx('relative flex w-full items-end justify-center rounded-t-2xl pb-4 text-sm font-semibold md:text-lg', d === c.dia ? tom('orange') : 'bg-inverse-on-surface/15')}>{WEEKDAYS_SHORT[d]}</m.div>
                  </div>
                );
              })}
            </div>
          )}
          <Palco em="justify-start"><Fala t={t} frase={9} /></Palco>
        </>
      );
    }
    case 'sequencia': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <div aria-hidden className="absolute inset-0 -z-10 flex flex-wrap content-start gap-3 p-6 pt-28 opacity-30 md:gap-5 md:p-16 md:pt-32">
            {Array.from({ length: c.dias }, (_, n) => (
              <m.span key={n} initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...springBouncy, delay: n * (em(4) / c.dias) }}><Shape shape={n % 2 ? 'cookie' : 'flower'} size={c.dias > 70 ? 26 : c.dias > 40 ? 36 : 64} className="pulso" /></m.span>
            ))}
          </div>
        )}
        <Palco><Fala t={t} num /></Palco>
      </>
    );
    case 'emenda': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <div aria-hidden className="absolute top-[16%] left-1/2 -z-10 flex -translate-x-1/2 gap-3 md:top-[14%] md:left-auto md:right-16 md:translate-x-0 md:gap-5">
            {['falta', 'feriado', 'falta'].map((f, n) => (
              <m.div key={n} initial={{ y: '-70vh', rotate: [-60, 0, 60][n] }} animate={{ y: 0, rotate: [-7, 3, 9][n] }} transition={{ type: 'spring', stiffness: 190, damping: 15, delay: em([0, 2, 1][n]) }}
                className={cx('flex h-36 w-28 flex-col justify-between rounded-2xl p-3 md:h-60 md:w-48 md:p-5', n === 1 ? 'bg-inverse-surface text-inverse-on-surface' : 'bg-surface text-on-surface')}>
                <span className="h-2 rounded-full bg-current/25" /><Icon name={n === 1 ? 'celebration' : 'close'} size={52} weight={700} className="self-center" /><span className="text-center font-semibold md:text-xl">{f}</span>
              </m.div>
            ))}
          </div>
        )}
        <Palco><Fala t={t} /></Palco>
      </>
    );
    case 'duelo': return <Copos t={t} itens={[{ nome: c.alta.nome, media: c.alta.media, cls: tom('teal') }, { nome: c.baixa.nome, media: c.baixa.media, cls: tom('orange') }]} />;
    case 'semestres': return <Copos t={t} itens={[{ nome: c.a.label, media: c.a.media, cls: tom('sky') }, { nome: c.b.label, media: c.b.media, cls: tom('lilac') }]} />;
    case 'virada': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <m.svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: em(4), ease: [0.2, 0.6, 0.2, 1] }} className="absolute inset-0 -z-10 size-full opacity-20">
            <path d="M-4 92 C22 92 24 82 40 82 S62 62 70 46 S86 12 104 8" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 'clamp(28px,6vw,90px)' }} />
          </m.svg>
        )}
        <Palco em="justify-center">
          <Fala t={t} frase={9}>
            <p aria-hidden className="num mt-3 flex items-baseline gap-[0.18em] text-[clamp(7rem,24vw,20rem)]">
              <m.span initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} transition={{ delay: em(4), duration: 0.2 }} className="text-[0.32em] line-through decoration-[0.08em]">{c.de}</m.span>
              <m.span initial={{ scale: 0.55 }} animate={{ scale: 1 }} transition={{ duration: em(4), ease: [0.2, 0.6, 0.2, 1] }} className="inline-block origin-bottom-left"><Conta de={c.de} ate={c.para} batidas={4} /></m.span>
            </p>
          </Fala>
        </Palco>
      </>
    );
    case 'raspando': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <>
            <span aria-hidden className="absolute inset-0 -z-10"><Fill value={c.media / 100} dir="up" className="opacity-15" /></span>
            <m.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: em(1), ease: EMPHASIZED }} className="absolute inset-x-0 bottom-[60%] -z-10 origin-left border-t-[3px] border-dashed border-current" />
            <span aria-hidden className="num absolute right-6 bottom-[calc(60%+0.75rem)] -z-10 text-2xl md:right-16 md:text-4xl">60</span>
          </>
        )}
        <Palco><Fala t={t} /></Palco>
      </>
    );
    case 'inteira': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <>
            <m.div aria-hidden initial={{ scale: 3.4, rotate: -50, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }} className="absolute top-20 right-0 -z-10 md:right-20">
              <Aneis shape="flower" className="inset-0 opacity-60" />
              <span className="pulso block"><Shape shape="flower" size={320} className="text-on-surface/80"><Icon name="check" size={190} weight={700} className="text-surface" /></Shape></span>
            </m.div>
          </>
        )}
        <Palco><Fala t={t} /></Palco>
      </>
    );
    case 'mes': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <div aria-hidden className="absolute inset-x-6 top-24 -z-10 grid grid-cols-7 gap-1.5 md:inset-x-auto md:top-28 md:right-16 md:w-[42vw] md:gap-3">
            {Array.from({ length: 28 }, (_, n) => {
              // Os quadrados que caem são as faltas; a posição é só desenho, o número certo está no texto
              const caiu = (n * 11) % 28 < Math.min(24, c.faltas);
              return (
                <span key={n} className="relative aspect-square rounded-xl border-2 border-dashed border-current/30">
                  <m.span initial={{ scale: 0 }} animate={caiu ? { scale: 1, y: [0, 0, '90vh'], rotate: [0, 0, (n % 2 ? 1 : -1) * 70] } : { scale: 1 }}
                    transition={caiu ? { scale: { ...golpe, delay: n * 0.03 }, default: { times: [0, 0.6, 1], duration: em(6), delay: (n % 7) * 0.05, ease: ['linear', 'easeIn'] } } : { ...golpe, delay: n * 0.03 }} className="absolute -inset-0.5 rounded-xl bg-[color-mix(in_srgb,currentColor_28%,transparent)]" />
                </span>
              );
            })}
          </div>
        )}
        <Palco><Fala t={t} /></Palco>
      </>
    );
    case 'professor': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <>
            <m.div aria-hidden initial={{ scale: 0, rotate: -140 }} animate={{ scale: 1, rotate: 0 }} transition={springBouncy} className="absolute top-20 -right-10 -z-10 md:right-20">
              <Aneis shape="cookie" className="inset-0 opacity-50" />
              <span className="pulso block"><Shape shape="cookie" size={360} spin className="opacity-25" /></span>
              <span className="absolute inset-0 flex items-center justify-center text-[9rem] font-semibold tracking-[-0.05em]">{c.nome.split(' ').filter((x) => x.length > 2).slice(0, 2).map((x) => x[0]).join('')}</span>
            </m.div>
          </>
        )}
        <Palco><Fala t={t} /></Palco>
      </>
    );
    case 'assunto': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <div aria-hidden className="absolute inset-x-6 top-24 -z-10 flex flex-wrap items-baseline gap-x-5 gap-y-1 md:inset-x-16 md:gap-x-10">
            {c.palavras.slice(1).map((w, n) => (
              <m.span key={w.word} initial={{ opacity: 0, scale: 2.2 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...golpe, delay: em(n * 0.5) }}
                style={{ fontSize: `clamp(1.5rem, ${6.4 - n * 0.6}vw, ${6 - n * 0.55}rem)` }} className={cx('leading-tight font-semibold tracking-[-0.03em]', ['text-primary', 'text-tertiary', 'text-on-surface-variant'][n % 3])}>{w.word}</m.span>
            ))}
          </div>
        )}
        <Palco><Fala t={t} frase={9} /></Palco>
      </>
    );
    case 'perfil': return <Tipo c={c} t={t} meme={meme} zueira={zueira} />;
    case 'fim': return <Fim r={c.resumo} t={t} nome={nome} />;
  }
}

/** O ano cai em quatro painéis, um algarismo por batida, e eles sobem juntos para mostrar o título. */
function Abertura({ ano, t }: { ano: number; t: Texto }) {
  const b = useBatida();
  return (
    <>
      {b >= 4 && <><Correndo s={String(ano)} /><Aneis shape="sunny" className="top-1/2 left-1/2 opacity-40" /></>}
      <Palco em="justify-center"><Fala t={t} frase={7} /></Palco>
      <AnimatePresence>
        {b < 4 && (
          <m.div key="ano" aria-hidden className="absolute inset-0 grid grid-cols-2 md:grid-cols-4">
            {[...String(ano)].map((d, n) => (
              <m.div key={n} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.4, ease: [0.5, 0, 0.2, 1], delay: n * 0.05 }} className="relative overflow-hidden [clip-path:inset(0_0_0%_0)]">
                {b >= n && (
                  <m.div initial={{ y: '-100%' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className={cx('flex size-full items-center justify-center', tom((['teal', 'orange', 'lilac', 'yellow'] as Tone[])[n]))}>
                    <m.span initial={{ scale: 2.4 }} animate={{ scale: 1 }} transition={golpe} className="num text-[clamp(9rem,26vw,30rem)] md:text-[24vw]">{d}</m.span>
                  </m.div>
                )}
              </m.div>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Dois copos lado a lado: chegam de lados opostos, batem juntos e enchem até a média. */
function Copos({ t, itens }: { t: Texto; itens: { nome: string; media: number; cls: string }[] }) {
  const b = useBatida();
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="flex h-full flex-col">
          <div className="px-6 pt-24 pb-6 md:px-16 md:pt-28">
            <m.p initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={golpe} className="text-2xl leading-8 font-semibold tracking-tight text-balance md:text-5xl md:leading-[1.1]">{t.antes}</m.p>
            <m.p initial={false} animate={b >= 9 ? { y: 0, opacity: 1 } : { y: 28, opacity: 0 }} transition={golpe} className="mt-2 max-w-[36rem] text-lg leading-7 font-medium text-pretty md:text-2xl md:leading-9">{t.depois}</m.p>
          </div>
          <div className="flex min-h-0 flex-1 gap-1.5 px-1.5 pb-1.5">
            {itens.map((x, n) => (
              <m.div key={n} initial={{ x: n ? '110%' : '-110%', rotate: n ? 8 : -8 }} animate={{ x: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 22 }} className={cx('relative flex min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-2xl p-5 md:p-10', x.cls)}>
                {b >= 5 && <span aria-hidden className="absolute inset-0"><Fill value={x.media / 100} dir="up" className="opacity-20" /></span>}
                <p className="num relative text-[clamp(4.5rem,17vw,15rem)]">{b >= 5 ? <m.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ duration: em(3), ease: EMPHASIZED }} className="inline-block origin-bottom-left"><Conta ate={x.media} /></m.span> : <span className="opacity-0">0</span>}</p>
                <p className="relative mt-4 text-lg leading-6 font-semibold text-balance break-words md:text-3xl md:leading-9">{x.nome}</p>
              </m.div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** A roleta passa por todos os tipos e para no da pessoa. */
function Tipo({ c, t, meme, zueira }: { c: Extract<Cena, { tipo: 'perfil' }>; t: Texto; meme: boolean; zueira: boolean }) {
  const b = useBatida();
  const caiu = b >= 9;
  const fig = PERFIS[c.perfil].memes[0];
  useEffect(() => { if (meme && caiu) viu(fig); }, [meme, fig, caiu]);
  const nomes = (Object.keys(PERFIS) as Perfil[]).filter((k) => k !== c.perfil).map((k) => (zueira ? PERFIS[k].nome.toLowerCase() : PERFIS[k].nome));
  const fita = [...nomes, ...nomes, ...nomes, t.titulo, nomes[0], nomes[1]];
  const alvo = nomes.length * 3;
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && !caiu && (
        <div aria-hidden className="absolute inset-0 overflow-hidden px-6 [mask-image:linear-gradient(transparent,#000_38%,#000_62%,transparent)] md:px-16">
          <m.div initial={{ y: 0 }} animate={{ y: `${-alvo * 1.12}em` }} transition={{ duration: em(4.6), ease: [0.12, 0.55, 0.12, 1] }} className="absolute top-1/2 text-[clamp(2.6rem,8.5vw,8rem)] font-semibold tracking-[-0.045em]">
            {fita.map((x, n) => <p key={n} className="h-[1.12em] -translate-y-1/2 leading-[1.12] whitespace-nowrap">{x}</p>)}
          </m.div>
        </div>
      )}
      {caiu && (
        <>
          <Aneis shape="cookie" className="right-[24%] bottom-[34%] opacity-60" />
          <span aria-hidden className="pulso absolute -right-80 -bottom-80 -z-10"><Shape shape="cookie" size={900} spin className="opacity-10" /></span>
          {meme && b >= 10 && (
            <m.div initial={{ y: '-60vh', rotate: 50 }} animate={{ y: 0, rotate: 6 }} transition={{ type: 'spring', stiffness: 170, damping: 14 }} className="absolute top-24 right-6 md:top-28 md:right-20">
              <Figurinha id={fig} className="size-40 md:size-80" />
            </m.div>
          )}
        </>
      )}
      <Palco><Fala t={t} inicio={9} frase={12} /></Palco>
    </>
  );
}

const ESTOURO: [ShapeName, Tone, number, number, number][] = [
  ['flower', 'orange', -44, -34, 130], ['cookie', 'sky', 47, -20, 150], ['clover', 'yellow', -30, 42, 110], ['sunny', 'lilac', 46, 30, 140], ['soft', 'teal', 8, -46, 80],
  ['flower', 'pink', -48, 14, 90], ['cookie', 'yellow', 24, 46, 100], ['clover', 'teal', -14, -44, 64],
];

/** O resumo do ano num cartão, pronto para virar imagem. */
function Fim({ r, t, nome }: { r: Resumo; t: Texto; nome: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<'' | 'indo' | 'salva' | 'erro'>('');
  const mandar = async () => {
    if (!ref.current || estado === 'indo') return;
    setEstado('indo');
    contarAcao('retro-enviada');
    try { setEstado(await compartilharCartao(ref.current, `supaco-${r.ano}.png`) === 'salva' ? 'salva' : ''); } catch { setEstado('erro'); }
  };
  const dados: [string, string][] = [
    [`${Math.round(r.presenca * 100)}%`, 'de presença'], [String(r.aulas), 'aulas assistidas'],
    ...(r.media !== null ? [[String(r.media), 'média geral'] as [string, string]] : []), [`${r.aprovadas}/${r.materias}`, 'matérias aprovadas'],
    [String(r.sequencia), 'dias seguidos sem faltar'], [String(r.faltas), r.faltas === 1 ? 'falta' : 'faltas'],
  ];
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 px-6 pt-20 pb-8 md:flex-row md:gap-20 md:px-16">
      <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden">{ESTOURO.map(([shape, tone, x, y, size], n) => (
        <m.span key={n} initial={{ x: 0, y: 0, scale: 0, rotate: 0 }} animate={{ x: `${x}vw`, y: `${y}vh`, scale: 1, rotate: 120 * (n % 2 ? 1 : -1) }} transition={{ type: 'spring', stiffness: 70, damping: 13, delay: em(1) + n * 0.02 }} className="absolute top-1/2 left-1/2 -translate-1/2"><Shape shape={shape} size={size} className={cx(TONES[tone].text, 'pulso')} /></m.span>
      ))}</span>
      <m.div initial={{ rotateY: 540, y: 260, scale: 0.4 }} animate={{ rotateY: 0, rotate: -2.5, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 14 }} style={{ transformPerspective: 1200 }} className="min-h-0">
        <div ref={ref} className="relative flex aspect-[4/5] h-[min(54dvh,30rem)] flex-col overflow-hidden rounded-[28px] bg-primary p-6 text-on-primary md:h-[min(74dvh,36rem)] md:p-9">
          <Shape shape="sunny" size={320} className="absolute -top-24 -right-28 opacity-15" />
          <p className="num relative text-[clamp(3.5rem,9dvh,6.5rem)]">{r.ano}</p>
          <p className="relative mt-3 text-lg font-semibold md:text-2xl">{nome} no IFRN</p>
          <dl className="relative mt-auto grid grid-cols-2 gap-x-4 gap-y-4 md:gap-y-6">
            {dados.map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="mt-1.5 text-xs font-medium md:text-sm">{l}</dt><dd className="num text-[1.7rem] md:text-[2.6rem]">{v}</dd></div>)}
          </dl>
          <p className="relative mt-5 text-xs font-semibold md:mt-7">supaco.vercel.app</p>
        </div>
      </m.div>
      <div className="max-w-md max-md:text-center" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <p className="text-3xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance md:text-6xl">{t.titulo}</p>
        <p className="mt-3 text-lg font-medium md:mt-5 md:text-2xl md:leading-8">{t.depois}</p>
        <button type="button" onClick={mandar} className="state mt-6 inline-flex h-14 items-center gap-2.5 rounded-full bg-primary px-7 text-base font-semibold text-on-primary md:mt-9">
          <Icon name={estado === 'indo' ? 'progress_activity' : 'share'} size={22} />{estado === 'indo' ? 'Gerando a imagem' : 'Compartilhar'}
        </button>
        <p role="status" className="mt-3 min-h-6 text-sm font-medium">{estado === 'salva' ? 'Imagem salva' : estado === 'erro' ? 'Não deu para gerar a imagem. Tente de novo.' : ''}</p>
      </div>
    </div>
  );
}
