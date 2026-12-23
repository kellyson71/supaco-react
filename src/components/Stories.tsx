import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { ENTRADAS, ORDEM } from '../lib/formas';
import { texto, type Cena } from '../lib/retro';
import { trofeuSrc } from '../lib/trofeus';
import { useThemeState } from '../lib/theme';
import { Trilha } from './retro/Trilha';
import { BATIDA, compassos, Relogio } from '../lib/ritmo';
import { passo } from '../lib/chegada';
import { contarAcao } from '../lib/uso';
import { memesOn, useVibe } from '../lib/vibe';
import { cenarioEm, Tela, tempos } from './retro/Cenas';
import { Fim, Tipo } from './retro/Final';
import { AURORA, VIROU } from './retro/Reviravolta';
import { cenaTemImagem, Mandavel } from './retro/Mandavel';
import { COR } from './retro/cores';
import { chamadaDosProfessores } from './retro/Professores';
import { Batida, em, FATO, PRONTA } from './retro/tempo';
import { CORES } from './Personagem';
import { cx, Icon } from './ui';

/** A cena atual, a hora em que ela começou e quanto dura, em segundos do relógio. */
type Ponto = { i: number; dir: 1 | -1; desde: number };

/** A barra do topo acompanha a cor quando a própria cena troca o fundo no meio. */
function corDoTopo(c: Cena, b: number, zueira: boolean): string | undefined {
  if (c.tipo === 'abertura' && b < 4) return 'var(--c-teal-on)';
  if (c.tipo === 'horas') return cenarioEm(c, b, zueira)?.tinta;
  if ((c.tipo === 'faltas' || c.tipo === 'placar') && b >= 4) return 'var(--c-orange-on)';
  if (c.tipo === 'virada' && !c.salvou && b >= 4) return 'var(--c-orange-on)';
  if (c.tipo === 'virada' && b >= VIROU) return AURORA.claro;
  if (c.tipo === 'perfil' && b >= 14) return CORES[c.perfil].tinta;
}

/**
 * A retrospectiva em tela cheia: uma cena por fato, que passa sozinha. Tocar avança (no terço da
 * esquerda, volta), segurar pausa, e as setas, o espaço e o Esc funcionam no teclado.
 */
export function Stories({ cenas, nome, semente, onClose, onTipos }: { cenas: Cena[]; nome: string; semente: string; onClose: () => void; onTipos: () => void }) {
  const vibe = useVibe();
  const zueira = vibe.tone === 'zueira';
  const { prefs } = useThemeState();
  const parado = !!(useReducedMotion() || prefs.reduceMotion);
  const [relogio] = useState(() => new Relogio());
  const [pausa, setPausa] = useState(false);
  const [p, setP] = useState<Ponto>({ i: 0, dir: 1, desde: 0 });
  const [b, setB] = useState(0);
  /** A folha de compartilhar esta cena; nos professores, com quem está na tela. */
  const [folha, setFolha] = useState<{ quem?: number; estava: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const segura = useRef<{ timer?: ReturnType<typeof setTimeout>; pausou: boolean }>({ pausou: false });
  const { i } = p;
  const ultima = i === cenas.length - 1;
  const c = cenas[i];
  const t = texto(c, { nome, zueira, semente });
  const { chamada, total, fim } = compassos(p.desde, tempos(c, t, zueira, memesOn(vibe)));
  const { resumo } = cenas[cenas.length - 1] as Extract<Cena, { tipo: 'fim' }>;
  const quem = { nome, zueira, convite: { ano: resumo.ano, perfil: resumo.perfil, dia: resumo.dia, nome }, pausar: () => setPausa(true) };

  const ir = (dir: 1 | -1, desde = relogio.agora()) => {
    const n = Math.max(0, Math.min(cenas.length - 1, i + dir));
    if (n === i) return;
    setB(0);
    setP({ i: n, dir, desde });
    setPausa(false);
  };

  // Os vídeos e as imagens das cenas vêm antes de elas chegarem
  useEffect(() => {
    const profs = cenas.find((y) => y.tipo === 'professores');
    if (profs?.tipo === 'professores') profs.itens.forEach((x) => { if (x.foto) new Image().src = x.foto; });
    if (!memesOn(vibe)) return;
    const tem = (x: Cena['tipo']) => cenas.some((y) => y.tipo === x);
    const lista = [tem('mapa') && 'perdido.webp', tem('premios') && 'gatsby.mp4', tem('semana') && 'homer.mp4', tem('sequencia') && 'forrest.mp4', tem('reprise') && 'cj.mp4', tem('raspando') && 'nazare.mp4', tem('placar') && 'stonks.mp4', tem('virada') && 'heroi.webp', tem('virada') && 'boxeador.webp'];
    lista.forEach((f) => { if (f) void fetch(`/retro/${f}`).catch(() => {}); });
    const premios = cenas.find((y) => y.tipo === 'premios');
    if (premios?.tipo === 'premios') premios.trofeus.forEach((x) => { new Image().src = trofeuSrc(x.id); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (pausa) relogio.pausar(); else relogio.iniciar(); }, [pausa, relogio]);
  useEffect(() => {
    const sumiu = () => { if (document.hidden) setPausa(true); };
    document.addEventListener('visibilitychange', sumiu);
    return () => document.removeEventListener('visibilitychange', sumiu);
  }, []);

  // O relógio: avisa a cena a cada batida e troca de cena no fim
  useEffect(() => {
    if (parado) return;
    let id = 0;
    const tique = () => {
      const s = relogio.agora() - p.desde;
      if (!ultima && s >= total) { ir(1, s - total < 0.1 ? fim : p.desde + s); return; }
      setB(Math.min(PRONTA - 1, Math.floor(s < chamada ? (s / chamada) * FATO : FATO + (s - chamada) / BATIDA)));
      id = requestAnimationFrame(tique);
    };
    id = requestAnimationFrame(tique);
    return () => cancelAnimationFrame(id);
  }, [p, parado, chamada, total]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    contarAcao('retro-assistida'); passo('assistiu');
    return () => { document.documentElement.style.overflow = rolagem; antes?.focus?.(); };
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (document.querySelector('[data-vitrine]')) return; // o troféu aberto por cima responde sozinho
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') ir(1);
      else if (e.key === 'ArrowLeft') ir(-1);
      else if (e.key === ' ' && e.target === box.current) { e.preventDefault(); setPausa((v) => !v); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const agora = parado ? PRONTA : b;
  // Só depois de a cena contar o que tinha para contar
  const podeMandar = cenaTemImagem(c) && agora >= (c.tipo === 'perfil' ? 14 : c.tipo === 'virada' && c.salvou ? VIROU + 3 : FATO);
  const abrirFolha = () => {
    const quando = c.tipo === 'professores' ? chamadaDosProfessores(c, zueira).quando : [];
    const n = quando.filter((q) => b >= q).length - 1;
    setFolha({ quem: !parado && n >= 0 && n < quando.length - 1 ? n : undefined, estava: pausa });
    setPausa(true);
  };
  const solta = () => { clearTimeout(segura.current.timer); if (segura.current.pausou) setPausa(false); };
  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label="Retrospectiva" tabIndex={-1} className={cx('fixed inset-0 z-[90] overflow-hidden outline-none select-none', COR.abertura, pausa && 'parada')}>
      <AnimatePresence initial={false}>
        <m.div key={i} exit={{ opacity: 0.999 }} transition={{ duration: 0.75 }} className="absolute inset-0"
          onPointerDown={(e) => { if (!e.currentTarget.contains(e.target as Node)) return; segura.current = { pausou: false, timer: setTimeout(() => { segura.current.pausou = true; setPausa(true); }, 260) }; }}
          onPointerCancel={solta}
          onPointerUp={(e) => {
            if (!e.currentTarget.contains(e.target as Node)) return;
            const segurou = segura.current.pausou;
            solta();
            if (!segurou) { if (pausa) setPausa(false); else ir(e.clientX < window.innerWidth / 3 ? -1 : 1); }
          }}>
          <Entrada tipo={parado || (i === 0 && p.dir > 0) ? null : p.dir < 0 ? 'volta' : ORDEM[i % ORDEM.length]} className={COR[c.tipo]}>
            <Batida.Provider value={parado ? PRONTA : b}>{c.tipo === 'perfil' ? <Tipo {...c} t={t} nome={nome} zueira={zueira} pausar={() => setPausa(true)} /> : c.tipo === 'fim' ? <Fim r={c.resumo} t={t} nome={nome} aoVerTipos={onTipos} /> : <Tela c={c} t={t} quem={quem} />}</Batida.Provider>
          </Entrada>
        </m.div>
      </AnimatePresence>

      <div style={{ color: corDoTopo(c, parado ? PRONTA : b, zueira) }} className={cx('pointer-events-none absolute inset-x-0 top-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-10 md:pt-6', COR[c.tipo].split(' ').filter((x) => x.startsWith('text-')).join(' '))}>
        <div className="flex gap-1.5" aria-hidden>
          {cenas.map((_, n) => (
            <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-current/25">
              {(n < i || (n === i && (ultima || parado))) && <span className="block h-full bg-current" />}
              {n === i && !ultima && !parado && <span key={i} style={{ animationDuration: `${total}s` }} className="cena block h-full bg-current" />}
            </span>
          ))}
        </div>
        <div className="mt-2 flex justify-end gap-1">
          {podeMandar && <button type="button" aria-label="Mandar esta parte" onClick={abrirFolha} className="state pointer-events-auto mr-1 inline-flex h-11 items-center gap-1.5 rounded-full border-2 border-current px-4 text-[15px] font-semibold"><Icon name="share" size={20} />Mandar</button>}
          {!parado && <Trilha relogio={relogio} pausa={pausa} final={ultima ? p.desde : undefined} />}
          {!ultima && !parado && <Botao icon={pausa ? 'play_arrow' : 'pause'} label={pausa ? 'Continuar' : 'Pausar'} onClick={() => setPausa((v) => !v)} />}
          <Botao icon="close" label="Fechar" onClick={onClose} />
        </div>
      </div>
      {folha && cenaTemImagem(c) && <Mandavel c={c} t={t} quem={quem} professor={folha.quem} onClose={() => { setFolha(null); if (!folha.estava) setPausa(false); }} />}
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
    if (tipo) ref.current?.animate(ENTRADAS[tipo](), { duration: em(1.2) * 1000, easing: tipo === 'persiana' || tipo === 'zíper' ? 'linear' : 'cubic-bezier(.3,0,.1,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className={cx('absolute inset-0 isolate overflow-hidden', className)}>{children}</div>;
}

