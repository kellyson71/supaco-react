import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { animate, AnimatePresence, m, useMotionValue, useReducedMotion } from 'motion/react';
import { compartilharCartao } from '../lib/compartilhar';
import { flor, recorte } from '../lib/formas';
import { useThemeState } from '../lib/theme';
import { useVoz } from '../lib/vibe';
import { golpe, Letras, tamanho } from './Cinetico';
import { fundoDe, Medalha, METAIS, metalDe, Verso, type Metal } from './Medalha';
import { cx, EMPHASIZED, Icon, Shape, type ShapeName } from './ui';
import { Assinatura } from './retro/Assinatura';

/** O que a vitrine precisa saber de uma peça: serve para uma conquista e para um troféu do ano. */
export type Vitrinavel = {
  id: string; nome: string; como: string; zueira: string; feita: boolean; onde?: string; passo?: { n: number; de: number };
  valor?: string; medida?: string; curto?: string; /** Troféu do ano em forma de taça; as outras peças são medalhas. */ taca?: boolean; professor?: { nome: string; foto: string };
};
/** Como cada tipo de peça se desenha. */
export type TipoDePeca = {
  largura: string; cartao: string; fundo: (id: string) => string; metal: (id: string) => Metal;
  frente: (c: Vitrinavel, modo?: 'opaca' | 'falta' | 'imagem') => ReactNode; verso: (c: Vitrinavel, quem: string) => ReactNode;
};
const MEDALHA: TipoDePeca = {
  largura: 'w-[min(72vw,40dvh,24rem)]', cartao: 'w-[220px]', fundo: fundoDe, metal: metalDe,
  frente: (c, modo) => <Medalha id={c.id} apagada={modo === 'falta' ? true : modo === 'opaca' && modo} brilha={!modo} className="w-full" />,
  verso: (c, quem) => <Verso id={c.id} nome={c.nome} quem={quem} onde={c.onde} />,
};

/** Os atos da entrega: a peça apagada cai, treme juntando luz, e estoura. */
type Ato = 'cai' | 'treme' | 'aberta';
const QUANDO = { treme: 560, aberta: 1960 };

/**
 * Uma medalha em tela cheia, que gira com o dedo e tem o verso gravado. Com `entrega`, ela é desbloqueada na frente da
 * pessoa. Serve para a galeria (setas passam para a vizinha) e para a fila de medalhas novas.
 */
export function Vitrine({ itens, peca = MEDALHA, inicio = 0, entrega = false, aviso, quem, onClose, onVista }: {
  itens: Vitrinavel[]; peca?: TipoDePeca; inicio?: number; entrega?: boolean; aviso?: string; quem: string; onClose: () => void; onVista?: (id: string) => void;
}) {
  const v = useVoz();
  const { prefs } = useThemeState();
  const parado = !!(useReducedMotion() || prefs.reduceMotion);
  const [[i, vez], setI] = useState([inicio, 0]);
  const c = itens[i];
  const comeca = (x: Vitrinavel, abrir: boolean): Ato => (abrir && x.feita && !parado ? 'cai' : 'aberta');
  const [ato, setAto] = useState<Ato>(() => comeca(c, entrega));
  const [festa, setFesta] = useState(entrega);
  const [estado, setEstado] = useState<'' | 'indo' | 'salva' | 'erro'>('');
  const box = useRef<HTMLDivElement>(null);
  const cartao = useRef<HTMLDivElement>(null);
  const aberta = ato === 'aberta';
  const resta = itens.length - 1 - i;
  const ir = (n: number, abrir = entrega) => {
    if (n < 0 || n >= itens.length) return;
    setI([n, vez + 1]); setAto(comeca(itens[n], abrir)); setFesta(abrir); setEstado('');
  };

  useEffect(() => {
    if (ato === 'aberta') { if (c.feita) onVista?.(c.id); return; }
    const timer = setTimeout(() => setAto(ato === 'cai' ? 'treme' : 'aberta'), ato === 'cai' ? QUANDO.treme : QUANDO.aberta - QUANDO.treme);
    return () => clearTimeout(timer);
  }, [ato, vez]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.documentElement.style.overflow = rolagem; antes?.focus?.(); };
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (!aberta) setAto('aberta');
      else if (e.key === 'ArrowRight') ir(i + 1);
      else if (e.key === 'ArrowLeft') ir(i - 1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const mandar = async () => {
    if (!cartao.current || estado === 'indo') return;
    setEstado('indo');
    try { setEstado(await compartilharCartao(cartao.current, `supaco-${c.id}.png`) === 'salva' ? 'salva' : ''); } catch { setEstado('erro'); }
  };

  const metal = METAIS[peca.metal(c.id)];
  const cor = `color-mix(in srgb, ${peca.fundo(c.id)} ${c.feita ? 46 : 12}%, #0a0c10)`;
  return createPortal(
    <m.div ref={box} role="dialog" aria-modal="true" aria-label={aberta ? c.nome : 'Medalha nova'} data-vitrine tabIndex={-1} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      onClick={() => { if (!aberta) setAto('aberta'); }} className="fixed inset-0 z-[95] overflow-hidden bg-[#0a0c10] text-white outline-none select-none">
      <AnimatePresence initial={false}>
        {/* A cor da medalha toma a tela quando ela abre */}
        {aberta && <m.span key={`cor${vez}`} aria-hidden initial={{ clipPath: recorte(flor(9, 0.12), 0, 0, 50, 40) }} animate={{ clipPath: recorte(flor(9, 0.12), 125, 0.8, 50, 40) }} exit={{ opacity: 0 }} transition={{ duration: festa ? 0.6 : 0.45, ease: [0.3, 0, 0.1, 1] }} className="absolute inset-0" style={{ background: cor }} />}
      </AnimatePresence>
      <Raios ligado={c.feita && ato !== 'cai'} aberta={aberta} cor={metal.cor[0]} key={`r${vez}`} />

      <div className="relative flex h-full flex-col items-center justify-center gap-7 px-6 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:gap-9">
        <div className={cx('relative', peca.largura)}>
          {aberta && festa && c.feita && !parado && <Estouro key={`e${vez}`} cores={[...metal.cor.slice(0, 3), peca.fundo(c.id), '#ffffff']} />}
          {aberta
            ? <Peca key={`p${vez}`} c={c} peca={peca} quem={quem} gira={festa && c.feita && !parado} />
            : (
              <m.div key={`f${vez}`} initial={{ y: '-90vh', rotate: -30 }} animate={ato === 'cai' ? { y: 0, rotate: 0 } : { y: 0, rotate: [0, -3, 3, -5, 5, -8, 8, -11, 11, 0], x: [0, 3, -3, 5, -5, 8, -8, 11, -11, 0], scale: [1, 1, 0.98, 0.97, 0.95, 0.93, 0.91, 0.88, 0.84, 0.74] }}
                transition={ato === 'cai' ? { type: 'spring', stiffness: 210, damping: 17 } : { duration: (QUANDO.aberta - QUANDO.treme) / 1000, ease: 'easeIn' }}>
                {peca.frente(c, 'opaca')}
              </m.div>
            )}
          {/* Clarão no instante em que abre */}
          {aberta && festa && c.feita && !parado && <m.span key={`c${vez}`} aria-hidden initial={{ scale: 0.4, opacity: 0.95 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }} className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(#fff_30%,transparent_70%)]" />}
        </div>

        <div className="flex min-h-[15.5rem] w-full max-w-3xl flex-col items-center text-center">
          {aberta && (
            <m.div key={`t${vez}`} className="flex w-full flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: festa ? 0.25 : 0 }}>
              <p className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: c.feita ? metal.cor[0] : undefined }}>
                <span aria-hidden className="size-3 rounded-full" style={{ background: `linear-gradient(135deg, ${metal.cor[0]}, ${metal.cor[1]} 55%, ${metal.cor[2]})` }} />{!c.taca ? (peca === MEDALHA ? metal.nome : metal.nome === 'Lendária' ? 'Medalha lendária' : `Medalha de ${metal.nome.toLowerCase()}`) : `Troféu ${metal.nome === 'Lendária' ? 'lendário' : `de ${metal.nome.toLowerCase()}`}`}{aviso && entrega ? `, ${aviso}` : ''}
              </p>
              <h2 className="mt-2 w-full">
                <span className="sr-only">{c.nome}</span>
                <Letras s={c.nome} atraso={festa ? 0.3 : 0} className="leading-[1] font-semibold tracking-[-0.04em]" style={tamanho(c.nome, 11, 4.6)} />
              </h2>
              {c.medida && <p className="mt-3 text-xl leading-7 font-semibold text-balance"><span className="num text-3xl" style={{ color: metal.cor[0] }}>{c.valor}</span> {c.medida}</p>}
              <p className="mt-3 max-w-md text-lg leading-7 font-medium text-pretty">{v(c.como, c.zueira)}</p>
              {c.feita ? c.onde && <p className="mt-1 text-[15px] leading-6 text-white/75">{c.onde}</p> : c.passo && c.passo.n > 0 && (
                <div className="mt-4 flex w-full max-w-xs items-center gap-3"><span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15"><m.span initial={{ width: 0 }} animate={{ width: `${(c.passo.n / c.passo.de) * 100}%` }} transition={{ duration: 0.9, ease: EMPHASIZED }} className="block h-full rounded-full bg-white" /></span><b className="font-semibold tabular">{c.passo.n} de {c.passo.de}</b></div>
              )}
              {c.professor && <p className="mt-4 flex items-center gap-3 rounded-full bg-white/12 py-1.5 pr-5 pl-1.5 text-left text-[15px] leading-5 font-semibold"><Foto src={c.professor.foto} />{c.professor.nome}</p>}
              {c.feita && (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {entrega && resta > 0 && <Acao cheia onClick={() => ir(i + 1)}>Próxima{resta > 1 ? ` (${resta})` : ''}</Acao>}
                  <Acao cheia={!entrega || resta === 0} icon={estado === 'indo' ? 'progress_activity' : 'share'} onClick={mandar}>{estado === 'indo' ? 'Gerando a imagem' : 'Compartilhar'}</Acao>
                  {!entrega && !parado && <Acao icon="replay" onClick={() => ir(i, true)}>Abrir de novo</Acao>}
                </div>
              )}
              <p role="status" className="mt-2 min-h-5 text-sm font-medium">{estado === 'salva' ? 'Imagem salva' : estado === 'erro' ? 'Não deu para gerar a imagem. Tente de novo.' : ''}</p>
            </m.div>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 top-0 flex justify-end p-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:p-6"><button type="button" aria-label="Fechar" onClick={(e) => { e.stopPropagation(); onClose(); }} className="state flex size-12 items-center justify-center rounded-full"><Icon name="close" size={28} /></button></div>
      {!entrega && itens.length > 1 && (
        <>
          <Seta lado="left" icon="chevron_left" label="Anterior" off={i === 0} onClick={() => ir(i - 1)} />
          <Seta lado="right" icon="chevron_right" label="Próxima" off={resta === 0} onClick={() => ir(i + 1)} />
        </>
      )}

      {/* O cartão que vira imagem fica fora da tela */}
      <div aria-hidden className="pointer-events-none fixed top-0 left-[200vw]">
        <div ref={cartao} className="relative flex h-[450px] w-[360px] flex-col items-center justify-between overflow-hidden px-7 pt-9 pb-6 text-center text-white" style={{ background: cor }}>
          <div className={peca.cartao}>{peca.frente(c, 'imagem')}</div>
          <div><p className="text-[34px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">{c.nome}</p>{c.medida && <p className="mt-2 text-[17px] leading-5 font-semibold text-balance">{c.valor} {c.medida}</p>}<p className="mt-2 text-[15px] leading-5 font-medium text-balance">{v(c.como, c.zueira)}</p></div>
          {peca === MEDALHA ? <p className="text-[13px] font-semibold opacity-80">{quem} no supaco.vercel.app</p> : <Assinatura de={quem} className="w-full text-[9px]" />}
        </div>
      </div>
    </m.div>, document.body);
}

const Acao = ({ children, icon, cheia, onClick }: { children: React.ReactNode; icon?: string; cheia?: boolean; onClick: () => void }) => (
  <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} className={cx('state inline-flex h-13 items-center gap-2 rounded-full px-6 text-base font-semibold', cheia ? 'bg-white text-[#14161b]' : 'bg-white/14 text-white')}>{icon && <Icon name={icon} size={21} />}{children}</button>
);
const Seta = ({ lado, icon, label, off, onClick }: { lado: 'left' | 'right'; icon: string; label: string; off: boolean; onClick: () => void }) => (
  <button type="button" aria-label={label} disabled={off} onClick={onClick} className={cx('state absolute top-[34%] flex size-12 items-center justify-center rounded-full disabled:opacity-0 md:top-1/2 md:size-14', lado === 'left' ? 'left-1 md:left-8' : 'right-1 md:right-8')}><Icon name={icon} size={34} /></button>
);

/** A foto do professor, que nem sempre existe ou abre. */
function Foto({ src }: { src: string }) {
  const [ok, setOk] = useState(!!src);
  return ok ? <img src={src} alt="" onError={() => setOk(false)} className="size-10 rounded-full object-cover object-[50%_20%]" /> : <span className="flex size-10 items-center justify-center rounded-full bg-white/15"><Icon name="school" size={22} fill /></span>;
}

/** A peça com frente e verso. Arrastar gira; ao soltar, ela para na face mais próxima. */
function Peca({ c, peca, quem, gira }: { c: Vitrinavel; peca: TipoDePeca; quem: string; gira: boolean }) {
  const y = useMotionValue(gira ? -1440 : 0);
  const alvo = useRef(0);
  const vai = (para: number, velocity = 0) => { alvo.current = para; return animate(y, para, { type: 'spring', stiffness: 62, damping: 13, velocity }); };
  useEffect(() => { if (gira) { const ctl = animate(y, 0, { type: 'spring', stiffness: 26, damping: 9.5 }); return () => ctl.stop(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const face: CSSProperties = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };
  if (!c.feita) return <m.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={golpe}>{peca.frente(c, 'falta')}</m.div>;
  return (
    <m.div initial={gira ? { scale: 0.3 } : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 190, damping: 12 }} className="cursor-grab touch-pan-y active:cursor-grabbing"
      onPan={(_, info) => y.set(y.get() + info.delta.x * 0.7)}
      onPanEnd={(_, info) => vai(Math.round((y.get() + info.velocity.x * 0.16) / 180) * 180, info.velocity.x * 0.7)}
      onTap={() => vai(alvo.current + 180)}>
      <m.div role="img" aria-label={`${c.taca ? 'Troféu' : 'Medalha'} ${c.nome}. Toque para ver o verso`} style={{ rotateY: y, transformPerspective: 1100, transformStyle: 'preserve-3d' }} className="relative">
        <div style={face} className="drop-shadow-[0_24px_30px_rgb(0_0_0/.4)]">{peca.frente(c)}</div>
        <div style={{ ...face, transform: 'rotateY(180deg)' }} className="absolute inset-0">{peca.verso(c, quem)}</div>
      </m.div>
    </m.div>
  );
}

/** Feixes atrás da peça: nascem no tremor e ficam girando devagar depois. */
function Raios({ ligado, aberta, cor }: { ligado: boolean; aberta: boolean; cor: string }) {
  if (!ligado) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute top-[36%] left-1/2 -translate-1/2">
      <m.svg viewBox="-100 -100 200 200" initial={{ scale: aberta ? 1 : 0, opacity: aberta ? 0.09 : 0 }} animate={{ scale: 1, opacity: aberta ? 0.09 : 0.6 }} transition={{ duration: aberta ? 0.5 : 1.3, ease: aberta ? 'easeOut' : 'easeIn' }} className={cx('w-[190vmax]', aberta && 'spin-slow')}>
        {Array.from({ length: 14 }, (_, n) => <path key={n} d={`M0 0L${n % 2 ? -5 : -9} -100H${n % 2 ? 5 : 9}Z`} fill={cor} transform={`rotate(${(n * 360) / 14})`} />)}
      </m.svg>
    </span>
  );
}

const PECAS: ShapeName[] = ['flower', 'cookie', 'clover', 'sunny', 'soft'];
function Estouro({ cores }: { cores: string[] }) {
  return (
    <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2">
      {Array.from({ length: 34 }, (_, n) => {
        const a = (n / 34) * 2 * Math.PI + (n % 3) * 0.2, longe = 26 + ((n * 17) % 30);
        return (
          <m.span key={n} initial={{ x: 0, y: 0, scale: 0, rotate: 0 }} animate={{ x: `${Math.cos(a) * longe}vmax`, y: [`0vmax`, `${Math.sin(a) * longe}vmax`, `${Math.sin(a) * longe + 26}vmax`], scale: [0, 1, 0.9], opacity: [1, 1, 0], rotate: (n % 2 ? 1 : -1) * (260 + n * 9) }}
            transition={{ duration: 2.1 + (n % 5) * 0.18, ease: [0.1, 0.7, 0.3, 1], times: [0, 0.5, 1] }} className="absolute -translate-1/2" style={{ color: cores[n % cores.length] }}><Shape shape={PECAS[n % PECAS.length]} size={14 + ((n * 7) % 26)} /></m.span>
        );
      })}
    </span>
  );
}
