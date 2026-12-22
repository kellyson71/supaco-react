// As peças do ano: o troféu, sobre a base, e a medalha, na fita. As duas levam o meme dentro da moldura. Sem memes, a moldura traz um ícone; o número que rendeu o prêmio fica na placa.
import { useId, type CSSProperties, type ReactNode } from 'react';
import { circulo, contorno, flor, poligono } from '../lib/formas';
import { METAIS, type Metal } from '../lib/metais';
import { TROFEUS, trofeuSrc, type Trofeu as Premio } from '../lib/trofeus';
import { memesOn, useVibe } from '../lib/vibe';
import type { Vitrinavel } from './Vitrine';
import { cx } from './ui';

const MOLDURA: Record<Metal, string> = { prisma: contorno(flor(12, 0.06), 86), ouro: contorno(flor(8, 0.07), 84), prata: contorno(poligono(8, 0.25), 86), bronze: contorno(circulo, 80) };
const FUNDOS = ['#7a2f5c', '#1f5f8b', '#2c6e49', '#a63d2f', '#5b3fa0', '#8a5a12', '#0f6b6b'];
export const fundoDoTrofeu = (id: string) => FUNDOS[Object.keys(TROFEUS).indexOf(id) % FUNDOS.length];
export const metalDoTrofeu = (id: string): Metal => TROFEUS[id]?.metal ?? 'bronze';

const dentro = 'translate(100 100) scale(.83) translate(-100 -100)';
/** Alças de taça, nos mais raros. */
const Alca = ({ lado, cor, escuro }: { lado: 1 | -1; cor: string; escuro: string }) => (
  <g transform={lado < 0 ? 'translate(200 0) scale(-1 1)' : undefined} fill="none" strokeLinecap="round"><path d="M176 58C214 50 214 122 160 146" stroke={escuro} strokeWidth="15" /><path d="M176 58C214 50 214 122 160 146" stroke={cor} strokeWidth="9" /></g>
);

type Peca = { id: string; valor?: string; className?: string; falta?: boolean | 'opaca'; brilha?: boolean; /** Para compartilhar: a fonte de ícones não vai junto. */ imagem?: boolean; /** Outro ícone, para quem não usa memes. */ icone?: string };
const Metalico = ({ id, metal, giro }: { id: string; metal: Metal; giro?: boolean }) => {
  const [claro, meio, escuro] = METAIS[metal].cor;
  return <linearGradient id={id} x1={giro ? 1 : 0} y1="0" x2={giro ? 0 : 1} y2="1"><stop offset="0" stopColor={claro} /><stop offset=".32" stopColor={meio} /><stop offset=".5" stopColor={claro} /><stop offset=".68" stopColor={meio} /><stop offset="1" stopColor={escuro} /></linearGradient>;
};

/** O disco: aro de metal com o meme, o ícone ou (na imagem compartilhada) o número. Ocupa de 14 a 186 nos dois eixos. */
function Disco({ id, valor = '', brilha, imagem, icone, u }: Peca & { u: string }) {
  const memes = memesOn(useVibe());
  const metal = metalDoTrofeu(id), p = MOLDURA[metal], lado = METAIS[metal].cor[3], g = `url(#m${u})`, corpo = Math.min(62, 176 / Math.max(2, valor.length));
  return (
    <>
      <clipPath id={`c${u}`}><path d={p} transform={dentro} /></clipPath>
      <g strokeLinejoin="round"><path d={p} transform="translate(0 6)" fill={lado} stroke={lado} strokeWidth="5" /><path d={p} fill={g} stroke={g} strokeWidth="5" /></g>
      <g clipPath={`url(#c${u})`}>
        <rect width="200" height="200" fill={fundoDoTrofeu(id)} />
        {memes ? <image href={trofeuSrc(id)} x="16" y="16" width="168" height="168" preserveAspectRatio="xMidYMid slice" />
          : imagem ? <text x="100" y={100 + corpo * 0.35} fontSize={corpo} fontWeight="800" letterSpacing="-2" textAnchor="middle" fill="#fff" style={{ fontFamily: 'inherit' }}>{valor}</text>
          : <text x="100" y="140" fontSize="80" textAnchor="middle" fill="#fff" className="msr" style={{ '--fill': 1, '--wght': 500 } as CSSProperties}>{icone ?? TROFEUS[id].icon}</text>}
        <path d={p} transform={dentro} fill="none" stroke="#000" strokeWidth="8" opacity=".25" />
        <rect x="-90" y="-20" width="42" height="250" fill="#fff" opacity=".3" className={brilha ? 'reflexo reflexo-solto' : 'reflexo'} />
      </g>
    </>
  );
}

export function Trofeu({ className, falta, ...x }: Peca) {
  const u = useId().replace(/:/g, '');
  const memes = memesOn(useVibe());
  const metal = metalDoTrofeu(x.id), [, meio, escuro, lado] = METAIS[metal].cor, g = `url(#m${u})`;
  const placa = x.imagem && !memes ? 'supaco' : x.valor ?? '';
  return (
    <svg viewBox="-14 6 228 276" preserveAspectRatio="xMidYMax meet" className={cx('overflow-visible', className)} style={falta === 'opaca' ? { filter: 'grayscale(1) brightness(.35)' } : undefined} aria-hidden>
      <defs><Metalico id={`m${u}`} metal={metal} /></defs>
      {falta === true ? (
        <g fill="currentColor" opacity=".16"><path d={MOLDURA[metal]} /><path d="M84 176h32l6 38h30a8 8 0 0 1 8 8v46a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6v-46a8 8 0 0 1 8-8h30Z" /></g>
      ) : (
        <>
          <Alca lado={1} cor={meio} escuro={escuro} /><Alca lado={-1} cor={meio} escuro={escuro} />
          <path d="M82 172h36c-2 18 4 30 14 42H68c10-12 16-24 14-42Z" fill={g} stroke={escuro} strokeWidth="1.500" />
          <rect x="56" y="209" width="88" height="13" rx="5" fill={g} stroke={escuro} strokeWidth="1.500" />
          {/* A base de madeira, com a placa */}
          <path d="M48 221h104a6 6 0 0 1 6 6l6 44a6 6 0 0 1-6 7H42a6 6 0 0 1-6-7l6-44a6 6 0 0 1 6-6Z" fill="#33201c" /><path d="M48 221h104a6 6 0 0 1 6 5H42a6 6 0 0 1 6-5Z" fill="#5c3b31" />
          <rect x="54" y="233" width="92" height="33" rx="4" fill={g} /><text x="100" y="256.500" fontSize={Math.min(22, 128 / Math.max(3, placa.length))} fontWeight="800" textAnchor="middle" fill={lado} style={{ fontFamily: 'inherit' }}>{placa}</text>
          <Disco {...x} u={u} />
        </>
      )}
    </svg>
  );
}

/** A fita: duas tiras em V que se encontram na argola, com a cor da medalha. */
const Fita = ({ cor }: { cor: string }) => (
  <g>
    <path d="M22 0H76L122 92H70Z" fill={cor} /><path d="M40 0H58L104 92H88Z" fill="#fff" opacity=".85" />
    <path d="M178 0H124L78 92H130Z" fill={cor} /><path d="M178 0H124L78 92H130Z" fill="#fff" opacity=".14" /><path d="M160 0H142L96 92H112Z" fill="#fff" opacity=".9" />
  </g>
);
const CORES_DA_FITA = ['#d8432f', '#2467c9', '#138a5e', '#8a3fc0', '#d9771a'];
const corDaFita = (id: string) => CORES_DA_FITA[Object.keys(TROFEUS).indexOf(id) % CORES_DA_FITA.length];

export function MedalhaDoAno({ className, falta, ...x }: Peca) {
  const u = useId().replace(/:/g, '');
  const metal = metalDoTrofeu(x.id), [, , escuro] = METAIS[metal].cor, g = `url(#m${u})`;
  return (
    <svg viewBox="0 0 200 270" preserveAspectRatio="xMidYMin meet" className={cx('overflow-visible', className)} style={falta === 'opaca' ? { filter: 'grayscale(1) brightness(.35)' } : undefined} aria-hidden>
      <defs><Metalico id={`m${u}`} metal={metal} /></defs>
      {falta === true ? <g fill="currentColor" opacity=".16"><path d="M22 0H76L100 48L124 0H178L132 92H68Z" /><path d={MOLDURA[metal]} transform="translate(0 76)" /></g> : (
        <><Fita cor={corDaFita(x.id)} /><rect x="76" y="78" width="48" height="16" rx="8" fill={g} stroke={escuro} strokeWidth="1.500" /><g transform="translate(0 76)"><Disco {...x} u={u} /></g></>
      )}
    </svg>
  );
}

/** As costas: metal liso, com o que aconteceu gravado. */
function Costas({ c, quem }: { c: Vitrinavel; quem: string }) {
  const u = useId().replace(/:/g, '');
  const metal = metalDoTrofeu(c.id), p = MOLDURA[metal], [, meio, , lado] = METAIS[metal].cor, g = `url(#v${u})`;
  return (
    <span className="relative block [container-type:inline-size]">
      <svg viewBox={c.taca ? '-14 6 228 276' : '0 0 200 270'} className="block w-full overflow-visible" aria-hidden>
        <defs><Metalico id={`v${u}`} metal={metal} giro /></defs>
        {!c.taca && <Fita cor={corDaFita(c.id)} />}
        {c.taca && <><path d="M82 172h36c-2 18 4 30 14 42H68c10-12 16-24 14-42Z" fill={g} /><rect x="56" y="209" width="88" height="13" rx="5" fill={g} />
        <path d="M48 221h104a6 6 0 0 1 6 6l6 44a6 6 0 0 1-6 7H42a6 6 0 0 1-6-7l6-44a6 6 0 0 1 6-6Z" fill="#33201c" /></>}
        <g transform={c.taca ? undefined : 'translate(0 76)'}><path d={p} fill={g} stroke={g} strokeWidth="5" strokeLinejoin="round" /><path d={p} transform={dentro} fill={meio} opacity=".5" /></g>
      </svg>
      <span className={cx('absolute inset-x-[22%] flex h-[50%] flex-col items-center justify-center gap-[.35em] text-center leading-[1.15] font-semibold', c.taca ? 'top-[9%]' : 'top-[40%]')} style={{ color: lado, fontSize: '4cqw' }}>
        <span className="text-[1.35em] font-bold tracking-tight text-balance">{c.nome}</span><span>{quem}</span>{c.onde && <span className="line-clamp-3 text-[.82em] text-balance">{c.onde}</span>}
      </span>
    </span>
  );
}

/** A peça de um prêmio, no formato dele. */
export const Peca = ({ taca, ...x }: Peca & { taca?: boolean }) => (taca ? <Trofeu {...x} /> : <MedalhaDoAno {...x} />);
/** O motivo em uma linha: "28 faltas na sexta". */
export const Motivo = ({ c }: { c: Pick<Vitrinavel, 'valor' | 'medida' | 'curto'> }) => <><b className="font-bold text-[#ffd98a]">{c.valor}</b> {c.curto ?? c.medida}</>;

/** Como a vitrine mostra um prêmio. */
export const PECA_TROFEU = {
  largura: 'w-[min(62vw,34dvh,20rem)]', cartao: 'w-[168px]',
  fundo: fundoDoTrofeu, metal: metalDoTrofeu,
  frente: (c: Vitrinavel, modo?: 'opaca' | 'falta' | 'imagem'): ReactNode => <Peca taca={c.taca} id={c.id} valor={c.valor} falta={modo === 'falta' ? true : modo === 'opaca' && modo} imagem={modo === 'imagem'} brilha={!modo} className="w-full" />,
  verso: (c: Vitrinavel, quem: string): ReactNode => <Costas c={c} quem={quem} />,
};

/** Um prêmio ganho, do jeito que a vitrine lê. */
export const naVitrine = (t: Premio): Vitrinavel => ({ id: t.id, nome: t.nome, como: t.serio, zueira: t.zueira, feita: true, onde: t.onde, valor: t.valor, medida: t.medida, curto: t.curto, taca: t.taca, professor: t.professor });
/** Um que não veio este ano: só a silhueta e como se ganha. */
export const queFaltou = (id: string): Vitrinavel => ({ id, taca: TROFEUS[id].metal === 'prisma', nome: TROFEUS[id].nome, como: TROFEUS[id].como, zueira: TROFEUS[id].como.toLowerCase(), feita: false });
