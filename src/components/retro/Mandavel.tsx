// Compartilhar uma parte da retrospectiva: cada cena tem a sua imagem, que aparece antes de mandar. Onde há o nome de um
// professor ou uma nota, dá para esconder, e a imagem sai sem eles.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { vezes } from '../../lib/comparacoes';
import { parseDay } from '../../lib/dates';
import { useFotosParaImagem } from '../../lib/foto';
import { PASS } from '../../lib/grades';
import { PERFIS } from '../../lib/perfis';
import { feito, type PremioDeProfessor } from '../../lib/professores';
import { manchete, placar, type Cena, type Texto } from '../../lib/retro';
import { WEEKDAYS_SHORT } from '../../lib/schedule';
import { trofeuSrc } from '../../lib/trofeus';
import { COR_DO_DIA } from '../AnoInteiro';
import { corDoCordao, CrachaImpresso, nomeCurto } from '../Cracha';
import { MedalhaDoAno, Trofeu } from '../Trofeu';
import { cx, Icon } from '../ui';
import type { Quem } from './Cenas';
import { COR } from './cores';
import { CartaoTipo, Mandar } from './Final';
import { useMemes } from './Memes';
import { fala } from './Professores';
import { CartaoVirada } from './Reviravolta';
import { Batida, golpe, PRONTA } from './tempo';
import { Assinatura } from './Assinatura';

type ComImagem = Exclude<Cena, { tipo: 'abertura' | 'fim' }>;
export const cenaTemImagem = (c: Cena): c is ComImagem => c.tipo !== 'abertura' && c.tipo !== 'fim';
const FONTE = 'calc(var(--f) / 50)';
/** O que a pessoa pode tirar da imagem, em cada cena. */
const OCULTA: Partial<Record<Cena['tipo'], string>> = { professor: 'nome', professores: 'nome', virada: 'matéria e notas', raspando: 'matéria e nota', duelo: 'nomes das matérias', faltas: 'nomes das matérias' };
const SEM_NOME = 'Identidade protegida';
/** "Ana Souza deixou 18 de 80 aulas sem registro". */
const noticia = (x: PremioDeProfessor, esconde: boolean) => `${esconde ? 'Alguém' : nomeCurto(x.nome)} ${feito(x)}`;

/** A folha com a prévia e os botões. `professor` é quem estava na tela. */
export function Mandavel({ c: cena, t, quem, professor, onClose }: { c: ComImagem; t: Texto; quem: Quem; professor?: number; onClose: () => void }) {
  const [esconde, setEsconde] = useState(false);
  const [k, setK] = useState(professor ?? -1);
  const box = useRef<HTMLDivElement>(null), cartao = useRef<HTMLDivElement>(null);
  const fotos = useFotosParaImagem(cena.tipo === 'professores' ? cena.itens.map((x) => x.foto) : cena.tipo === 'professor' ? [cena.foto] : []);
  const c: ComImagem = cena.tipo === 'professores' ? { ...cena, itens: cena.itens.map((x) => ({ ...x, foto: fotos[x.foto] ?? '' })) } : cena.tipo === 'professor' ? { ...cena, foto: fotos[cena.foto] ?? '' } : cena;
  const { ano } = quem.convite, oculta = OCULTA[c.tipo];
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    void import('html-to-image'); // já fica pronto para quando a pessoa tocar
    return () => { document.documentElement.style.overflow = rolagem; antes?.focus?.(); };
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });
  // A mesma frase da imagem vai na legenda
  const dita = c.tipo === 'professores' && k >= 0 ? noticia(c.itens[k], esconde) : manchete(c, ano, esconde), frase = `${dita}. Faz a sua retrospectiva:`;
  const chip = (n: number, nome: string) => <button key={n} type="button" aria-pressed={k === n} onClick={() => setK(n)} className={cx('state h-11 shrink-0 rounded-full border-2 px-4 text-[15px] font-semibold whitespace-nowrap', k === n ? 'border-white bg-white text-[#14161b]' : 'border-white/35')}>{nome}</button>;
  return createPortal(
    <m.div ref={box} role="dialog" aria-modal="true" aria-label="Mandar esta parte" data-vitrine tabIndex={-1} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="fixed inset-0 z-[95] overflow-y-auto bg-[#14161b] text-white outline-none">
      <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-3 z-10 md:top-6 md:right-8"><button type="button" aria-label="Voltar" onClick={onClose} className="state flex size-12 items-center justify-center rounded-full"><Icon name="close" size={28} /></button></div>
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-5 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row md:gap-16 md:px-16 md:pt-8">
        <m.div initial={{ y: 60, scale: 0.92 }} animate={{ y: 0, scale: 1 }} transition={golpe} className="shrink-0 overflow-hidden rounded-[20px] [--f:min(60dvh,calc((100vw-2.5rem)*1.25))] md:[--f:min(82dvh,56vw)]">
          <Batida.Provider value={PRONTA}><Imagem ref={cartao} c={c} t={t} quem={quem} k={k} esconde={esconde} /></Batida.Provider>
        </m.div>
        <div className="w-full max-w-md">
          {c.tipo === 'professores' && <div className="-mx-5 mb-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">{chip(-1, 'Todos')}{c.itens.map((x, n) => chip(n, nomeCurto(x.nome)))}</div>}
          <Mandar key={`${k}${esconde}`} cartao={cartao} arquivo={`supaco-${c.tipo}-${ano}.png`} convite={quem.convite} frase={frase} style={{ background: '#fff', color: '#14161b' }} />
          {oculta && <button type="button" onClick={() => setEsconde((v) => !v)} className="state -ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[15px] font-medium"><Icon name={esconde ? 'visibility' : 'visibility_off'} size={20} />{esconde ? 'Mostrar' : 'Esconder'} {oculta}</button>}
        </div>
      </div>
    </m.div>, document.body);
}

// ---------- As imagens: 40 por 50, tudo em `em`, sem ícones de fonte (só a fonte do texto vai junto) ----------
/** O maior corpo em que o texto cabe em `linhas` linhas de `largura`, sem partir palavra. */
const cabe = (s: string, max: number, largura = 34.8, linhas = 2) => ({ fontSize: `${Math.min(max, largura / (0.58 * Math.max(...s.split(' ').map((w) => w.length))), (largura * linhas) / (0.53 * s.length)).toFixed(2)}em` });

/** Encolhe as letras só o quanto falta para caber na altura: há matéria e nome de todo tamanho. */
function Ajusta({ children, className }: { children: ReactNode; className?: string }) {
  const fora = useRef<HTMLDivElement>(null), dentro = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const ajusta = () => {
      let k = 1;
      dentro.current!.style.fontSize = '1em';
      for (let n = 0; n < 12 && dentro.current!.scrollHeight > fora.current!.clientHeight + 1; n++) { k *= 0.94; dentro.current!.style.fontSize = `${k}em`; }
    };
    ajusta();
    const ro = new ResizeObserver(ajusta);
    ro.observe(fora.current!);
    return () => ro.disconnect();
  });
  return <div ref={fora} className={cx('flex min-h-0 flex-1 flex-col justify-center', className)}><div ref={dentro} className="min-w-0 shrink-0 has-[>.enche]:h-full">{children}</div></div>;
}

type Props = { ref: Ref<HTMLDivElement>; c: ComImagem; t: Texto; quem: Quem; k: number; esconde: boolean };
function Imagem({ ref, c, t, quem, k, esconde }: Props) {
  const memes = useMemes();
  if (c.tipo === 'perfil') { const p = PERFIS[c.perfil], v = quem.zueira ? 1 : 0; return <CartaoTipo ref={ref} fonte={FONTE} perfil={c.perfil} dia={c.dia} ano={c.ano} frase={t.depois} poder={p.poder[v]} fraco={p.fraco[v]} />; }
  if (c.tipo === 'virada' && c.salvou) return <CartaoVirada ref={ref} fonte={FONTE} c={c} quem={quem} frase={t.depois} esconde={esconde} heroi={memes} />;
  const um = c.tipo === 'professores' ? c.itens[k] : undefined;
  const meme = memes && ({ horas: 'maratona', top: 'fiel', reprise: 'reprise', semana: 'sumico', sequencia: 'presenca', emenda: 'feriado', faltas: 'sumido', duelo: 'limite', virada: 'evolucao', raspando: 'raspou', placar: 'stonks', professor: 'amigo', assunto: c.tipo === 'assunto' && /django/i.test(c.palavras[0].word) ? 'django' : 'assunto' } as Partial<Record<Cena['tipo'], string>>)[c.tipo];
  const titulo = manchete(c, quem.convite.ano, esconde);
  return (
    <div style={{ fontSize: FONTE }}>
      <div ref={ref} className={cx('relative flex h-[50em] w-[40em] flex-col overflow-hidden px-[2.4em] pt-[2.4em] pb-[1.8em]', COR[c.tipo])}>
        {um ? <UmProfessor x={um} k={k} zueira={quem.zueira} esconde={esconde} /> : (
          <>
            <div className="flex items-start justify-between gap-[1.4em]">
              <p className="min-w-0 flex-1 leading-[1] font-semibold tracking-[-0.045em] text-balance"><span style={cabe(titulo, 5, meme ? 19.4 : 35, ['premios', 'professores'].includes(c.tipo) ? 1 : meme ? 3 : 2)} className="inline-block">{titulo}</span></p>
              {meme && <img src={trofeuSrc(meme)} alt="" className="size-[12.4em] shrink-0 rotate-[4deg] rounded-[1.8em] border-[0.45em] border-white object-cover" />}
            </div>
            <Ajusta className="my-[1.5em]"><Arte c={c} esconde={esconde} /></Ajusta>
            {/* No grupo, quem lê não é o "você" da história */}
            {!['premios', 'professores', 'faltas', 'placar', 'professor'].includes(c.tipo) && !/(^|\P{L})(você|seus?|suas?)(?!\p{L})/iu.test(t.depois) && <p className="text-[2.3em] leading-[1.15] font-semibold text-balance">{t.depois}</p>}
          </>
        )}
        <Assinatura ano={quem.convite.ano} className="mt-[1.1em]" />
      </div>
    </div>
  );
}

/** A frase enorme primeiro, porque é ela que se lê na bolha da conversa; o crachá e a medalha dão a graça. */
function UmProfessor({ x, k, zueira, esconde }: { x: PremioDeProfessor; k: number; zueira: boolean; esconde: boolean }) {
  const nome = esconde ? 'Alguém' : nomeCurto(x.nome), resto = feito(x), memes = useMemes();
  return (
    <>
      <Ajusta className="justify-start!"><div className="flex gap-[2.2em] pb-[1.6em]">
        <div className="relative w-[14em] shrink-0 -rotate-2 pt-[3.4em]">
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute top-[-3em] left-[4em] h-[7.4em] w-[6em]"><path d="M8 0 50 97 92 0" fill="none" stroke={corDoCordao(k)} strokeWidth="13" /></svg>
          <CrachaImpresso x={x} n={k} oculto={esconde ? SEM_NOME : undefined} className="relative" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center pt-[2em]">
          {memes ? <img src={trofeuSrc(x.medalha)} alt="" className="size-[15em] rotate-[4deg] rounded-[2em] border-[0.45em] border-white object-cover" />
            : <p className="num text-[#b3261e]"><span style={{ fontSize: `${Math.min(8.4, 20 / x.valor.length).toFixed(2)}em` }}>{x.valor}</span></p>}
          <p className="mt-[0.7em] leading-[1.02] font-semibold tracking-[-0.03em]"><span style={cabe(x.titulo, 3, 17, 1)} className="inline-block">{x.titulo}</span></p>
        </div>
      </div></Ajusta>
      <p className="mt-[0.4em] leading-[1.02] font-semibold tracking-[-0.04em] text-balance"><span style={cabe(`${nome} ${resto}`, 3.9, 33, 4)} className="inline-block"><span className="text-[#b3261e]">{nome}</span> {resto}</span></p>
      <p className="mt-[0.5em] text-[2.3em] leading-[1.15] font-medium text-balance">{fala(x, zueira)}</p>
    </>
  );
}

/** O desenho de cada cena, parado no fim. */
function Arte({ c, esconde }: { c: Exclude<ComImagem, { tipo: 'perfil' }>; esconde: boolean }) {
  switch (c.tipo) {
    case 'horas': return (
      <ul>{c.comparacoes.slice(0, 2).map((x) => (
        <li key={x.nome} className="flex items-center justify-between gap-[1.6em] border-t-[0.2em] border-current/25 py-[1.1em]">
          <div className="min-w-0"><p className="text-[1.8em] leading-[1.15] font-medium">{x.antes}</p><p className="text-[2.5em] leading-[1.05] font-semibold tracking-[-0.02em] text-balance">{x.nome}</p></div>
          <p className="num shrink-0 text-right text-[2.9em]">{vezes(x.vezes)}</p>
        </li>))}</ul>
    );
    case 'top': return (
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-[1.1em]">{c.itens.map((x, n) => (
        <li key={`${x.nome}${x.semestre}`}><p className="flex items-baseline justify-between gap-[0.8em] text-[2.1em] leading-[1.15] font-semibold"><span className="truncate">{n + 1}. {x.nome}</span><span className="num shrink-0">{x.aulas}</span></p>
          <span className="mt-[0.5em] block h-[1em] rounded-full bg-current" style={{ width: `${(x.aulas / c.itens[0].aulas) * 100}%`, opacity: n ? 0.45 : 1 }} /></li>))}</ol>
    );
    case 'reprise': return <div><p className="leading-[1.05] font-semibold tracking-[-0.03em] text-balance"><span style={cabe(`“${c.conteudo}”`, 4.4, 35, 4)} className="inline-block">“{c.conteudo}”</span></p><p className="mt-[0.7em] text-[2.1em] leading-[1.15] font-semibold">{c.materia.nome}, {c.materia.semestre}</p></div>;
    case 'semana': {
      const max = Math.max(...c.porDia), dias = [1, 2, 3, 4, 5, 6].filter((d) => d <= 5 || c.porDia[d] > 0);
      return (
        <div className="enche flex h-full items-end gap-[0.9em]">{dias.map((d) => (
          <div key={d} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-[0.7em]"><p className="num text-[3.2em]">{c.porDia[d]}</p>
            <div className={cx('flex w-full items-end justify-center rounded-[1.1em] pb-[0.8em]', d === c.dia ? 'bg-[var(--c-orange)] text-[var(--c-orange-on)]' : 'bg-inverse-on-surface/15')} style={{ height: `${Math.max(14, (c.porDia[d] / max) * 78)}%` }}><span className="text-[1.8em] font-semibold">{WEEKDAYS_SHORT[d]}</span></div></div>))}</div>
      );
    }
    case 'sequencia': {
      const linhas = c.calendario.some((d) => parseDay(d.data)!.getDay() === 6) ? 6 : 5, lado = Math.min(34.8 / Math.ceil(c.calendario.length / linhas), 19 / linhas);
      return (
        <div className="grid w-max grid-flow-col" style={{ gridTemplateRows: `repeat(${linhas}, ${lado}em)`, gridAutoColumns: `${lado}em` }}>{c.calendario.map((d) => {
          const na = d.data >= c.de && d.data <= c.ate && d.estado === 'foi';
          return <span key={d.data} className={cx('m-[7%] flex items-center justify-center rounded-[26%]', na ? 'bg-current' : 'border-[0.15em] border-current/30')}><span className="font-semibold" style={{ fontSize: `${(lado * 0.36).toFixed(2)}em`, color: na ? '#1d1a22' : undefined, opacity: na ? 1 : 0.5 }}>{d.estado === 'faltou' ? '✕' : parseDay(d.data)!.getDate()}</span></span>;
        })}</div>
      );
    }
    case 'emenda': {
      const w = Math.min(7.6, 34.8 / c.tira.length);
      return (
        <div><div className="flex">{c.tira.map((d) => { const dia = parseDay(d.data)!; return (
          <div key={d.data} style={{ width: `${w}em`, height: `${w * 1.6}em` }} className={cx('flex shrink-0 flex-col items-center justify-evenly border-[0.2em] border-current first:rounded-l-[1.4em] last:rounded-r-[1.4em] [&+*]:border-l-0', d.tipo === 'feriado' ? 'bg-[#1d1a22] text-white' : d.tipo === 'falta' && 'bg-white text-[#1d1a22]')}>
            {([[WEEKDAYS_SHORT[dia.getDay()].slice(0, 3), 0.22], [dia.getDate(), 0.42], [d.tipo === 'fds' ? 'folga' : d.tipo, 0.19]] as const).map(([s, f], n) => <span key={n} className={n === 1 ? 'num' : 'font-semibold'} style={{ fontSize: `${(w * f).toFixed(2)}em` }}>{s}</span>)}
          </div>); })}</div><p className="mt-[0.9em] text-[2.4em] leading-[1.1] font-semibold">{c.feriado[0].toUpperCase() + c.feriado.slice(1)}, com {c.faltas} {c.faltas === 1 ? 'falta' : 'faltas'}</p></div>
      );
    }
    case 'faltas': return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-[1.6em]">{[c.mais, c.menos].map((x, n) => {
        const bola = Math.min(2.3, Math.sqrt((31 * 6.4) / x.aulas));
        return (
          <div key={n} className={cx('rounded-[1.8em] px-[1.8em] py-[1.4em]', n ? 'bg-[var(--c-teal)] text-[var(--c-teal-on)]' : 'bg-[var(--c-orange)] text-[var(--c-orange-on)]')}>
            <p className="flex items-baseline justify-between gap-[0.8em] text-[2em] leading-[1.15] font-semibold"><span className="truncate">{esconde ? (n ? 'A que menos faltei' : 'A que mais faltei') : x.nome}</span><span className="shrink-0">{x.faltas} de {x.aulas}</span></p>
            <div className="mt-[0.9em] flex flex-wrap">{Array.from({ length: x.aulas }, (_, i) => <span key={i} style={{ width: `${bola * 0.78}em`, height: `${bola * 0.78}em`, margin: `${bola * 0.11}em` }} className={cx('rounded-full border-[0.15em] border-current', i < x.aulas - x.faltas && 'bg-current')} />)}</div>
          </div>
        );
      })}</div>
    );
    case 'duelo': return (
      <div className="enche flex h-full items-end gap-[1.6em]">{[c.alta, c.baixa].map((x, n) => (
        <div key={n} style={{ height: `${Math.max(76, x.media)}%` }} className={cx('flex min-w-0 flex-1 flex-col justify-between rounded-[1.8em] p-[1.6em]', n ? 'bg-[var(--c-orange)] text-[var(--c-orange-on)]' : 'bg-[var(--c-teal)] text-[var(--c-teal-on)]')}>
          <p className="num text-[6em]">{x.media}</p><p className="line-clamp-3 text-[2em] leading-[1.15] font-semibold">{esconde ? (n ? 'A outra' : 'A preferida') : x.nome}</p></div>))}</div>
    );
    case 'virada': return esconde ? <Subida /> : <><div className="flex items-baseline gap-[2em]"><p className="num text-[7em] opacity-55">{c.de}</p><p className="num text-[13em]">{c.para}</p></div><p className="mt-[1em] text-[1.9em] leading-[1.2] font-semibold">{c.nome}</p></>;
    case 'raspando': return esconde ? <Subida /> : (
      <div><p className="num text-[13em]">{c.media}</p><span className="relative mt-[1.6em] block h-[2em] rounded-full bg-current/20"><span className="absolute inset-y-0 left-0 rounded-full bg-current" style={{ width: `${c.media}%` }} /><span className="absolute inset-y-[-0.8em] w-[0.35em] bg-current" style={{ left: `${PASS}%` }} /></span>
        <p className="mt-[0.9em] text-[1.8em] leading-[1.2] font-semibold">{c.nome}, {c.semestre}</p></div>
    );
    case 'mapa': return (
      <div>
        <svg viewBox="0 0 31 12.4" className="block w-full">{c.dias.map((d) => <circle key={d.data} cx={Number(d.data.slice(8, 10)) - 0.5} cy={(Number(d.data.slice(5, 7)) - 0.5) * 1.03} r=".36" fill={COR_DO_DIA[d.estado]} />)}</svg>
        <div className="mt-[2.2em] flex justify-between">{([[c.aula, 'com aula'], [c.falta, 'com falta'], [c.livre, 'livres']] as const).map(([n, nome], i) => <div key={nome} style={{ color: i === 1 ? COR_DO_DIA.falta : undefined }}><p className="num text-[4.6em]">{n}</p><p className="mt-[0.3em] text-[2em] font-semibold">{nome}</p></div>)}</div>
      </div>
    );
    case 'premios': return (
      <div className="grid grid-cols-3 gap-x-[1.4em] gap-y-[1.2em]">{c.trofeus.slice(0, 6).map((x) => (
        <div key={x.id} className="min-w-0 text-center"><div className="mx-auto flex h-[10em] w-[9em] items-end justify-center">{x.taca ? <Trofeu id={x.id} valor={x.valor} imagem className="max-h-full w-full" /> : <MedalhaDoAno id={x.id} valor={x.valor} imagem className="max-h-full w-[7.4em]" />}</div><p className="mt-[0.5em] text-[1.8em] leading-[1.05] font-semibold text-balance">{x.nome}</p></div>))}</div>
    );
    case 'professor': return (
      <div><div className="flex items-center justify-between"><p className="num text-[14em]">{c.aulas}</p>{!esconde && c.foto && <img src={c.foto} alt="" className="aspect-[3/4] w-[9em] rotate-[3deg] rounded-[1.2em] border-[0.4em] border-white object-cover" />}</div><ul className="mt-[1.2em] grid gap-[0.4em]">{!esconde && c.materias.slice(0, 3).map((x) => <li key={`${x.nome}${x.semestre}`} className="text-[2.2em] leading-[1.1] font-semibold text-balance">{x.nome}, {x.semestre}</li>)}</ul></div>
    );
    case 'professores': return (
      <ul className="grid gap-[0.8em]">{c.itens.slice(0, 5).map((x, n) => (
        <li key={x.id} className="flex items-center gap-[1.2em] rounded-[1.6em] bg-white py-[0.7em] pr-[1.4em] pl-[1em]">
          <MedalhaDoAno id={x.medalha} valor={x.valor} imagem className="w-[4.4em] shrink-0" />
          <p className="min-w-0 flex-1 text-[2.1em] leading-[1.1] font-semibold tracking-[-0.02em] text-balance"><span style={{ color: corDoCordao(n) }}>{esconde ? 'Alguém' : nomeCurto(x.nome)}</span> {feito(x)}</p>
        </li>))}</ul>
    );
    case 'assunto': return <ul className="grid gap-[0.7em]">{c.palavras.slice(1, 6).map((w, n) => <li key={w.word} className={cx('truncate leading-[1.1] font-semibold tracking-[-0.03em]', ['text-primary', 'text-tertiary', 'text-on-surface-variant'][n % 3])}><span style={{ fontSize: `${4.6 - n * 0.55}em` }}>{w.word}</span></li>)}</ul>;
    case 'placar': {
      const total = placar(c.rounds);
      return (
        <div>
          <p className="num flex justify-between text-[3.4em]"><span style={{ opacity: total.a < total.b ? 0.45 : 1 }}>{c.a}</span><span style={{ opacity: total.b < total.a ? 0.45 : 1 }}>{c.b}</span></p>
          <ul className="mt-[1.4em]">{c.rounds.map((r) => (
            <li key={r.nome} className="grid grid-cols-[8em_1fr_8em] items-center border-t-[0.15em] border-current/25 py-[1em]"><span className="num text-[2.8em]" style={{ opacity: r.a < r.b ? 0.45 : 1 }}>{r.a}{r.sufixo}</span><span className="text-center text-[1.9em] leading-[1.15] font-semibold">{r.nome}</span><span className="num text-right text-[2.8em]" style={{ opacity: r.b < r.a ? 0.45 : 1 }}>{r.b}{r.sufixo}</span></li>))}</ul>
        </div>
      );
    }
  }
}

/** Sem a matéria e as notas, fica só a subida. */
const Subida = () => <svg viewBox="0 0 100 46" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="w-full" style={{ strokeWidth: 3 } as CSSProperties}><path d="M2 20h96" strokeDasharray="1 5" strokeWidth="1.5" opacity=".6" /><path d="M4 26C18 28 24 42 42 42S66 30 94 6M80 5l14 1-3 14" /></svg>;
