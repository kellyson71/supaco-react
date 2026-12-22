import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { ENTRADAS, ORDEM } from '../lib/formas';
import { texto, type Cena } from '../lib/retro';
import { useThemeState } from '../lib/theme';
import { BATIDA, COMPASSO, Trilha } from '../lib/trilha';
import { contarAcao } from '../lib/uso';
import { useVibe } from '../lib/vibe';
import { duracao, Tela } from './retro/Cenas';
import { Fim, Tipo } from './retro/Final';
import { Batida, em, PRONTA, tom } from './retro/tempo';
import { CORES } from './Personagem';
import { cx, Icon, Shape } from './ui';

const COR: Record<Cena['tipo'], string> = {
  abertura: 'bg-primary text-on-primary', horas: 'bg-tertiary-container text-on-tertiary-container', top: 'bg-inverse-surface text-inverse-on-surface', reprise: tom('lilac'),
  semana: 'bg-inverse-surface text-inverse-on-surface', sequencia: 'bg-[#1d1a22] text-[#ffd15c]', emenda: tom('yellow'), faltas: 'bg-surface-container-high text-on-surface', duelo: 'bg-surface-container-high text-on-surface',
  virada: tom('sky'), raspando: 'bg-error-container text-on-error-container', mes: tom('lilac'), professor: tom('teal'), assunto: 'bg-surface-container text-on-surface', placar: 'bg-inverse-surface text-inverse-on-surface',
  perfil: 'bg-[#1d1a22] text-white', fim: 'bg-primary text-on-primary',
};

type Ponto = { i: number; dir: 1 | -1; base: number; fim: number; dura: number; fase: number };

/** A barra do topo acompanha a cor quando a própria cena troca o fundo no meio. */
function corDoTopo(c: Cena, b: number): string | undefined {
  if (c.tipo === 'abertura' && b < 4) return 'var(--c-teal-on)';
  if (c.tipo === 'horas' && b >= 8 && b < 8 + c.comparacoes.length * 4) return `var(--c-${['sky', 'yellow', 'pink'][Math.floor((b - 8) / 4)]}-on)`;
  if ((c.tipo === 'faltas' || c.tipo === 'placar') && b >= 4) return 'var(--c-orange-on)';
  if (c.tipo === 'perfil' && b >= 15) return CORES[c.perfil].tinta;
}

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
  const [p, setP] = useState<Ponto>({ i: 0, dir: 1, base: 0, fim: duracao(cenas[0]), dura: em(duracao(cenas[0])), fase: 0 });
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
    const fim = Math.ceil((base + duracao(cenas[n])) / COMPASSO) * COMPASSO;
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
      setB(Math.max(0, Math.min(64, g - p.base)));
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
            {pronta || parado ? <Batida.Provider value={parado ? PRONTA : b}>{c.tipo === 'perfil' ? <Tipo {...c} t={t} nome={nome} zueira={zueira} pausar={() => setPausa(true)} /> : c.tipo === 'fim' ? <Fim r={c.resumo} t={t} nome={nome} /> : <Tela c={c} t={t} />}</Batida.Provider> : <Afinando />}
          </Entrada>
        </m.div>
      </AnimatePresence>

      <div style={{ color: corDoTopo(c, parado ? PRONTA : b) }} className={cx('pointer-events-none absolute inset-x-0 top-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-10 md:pt-6', COR[c.tipo].split(' ').filter((x) => x.startsWith('text-')).join(' '))}>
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
