// O troféu do ano: uma moldura de metal sobre a base, com o meme dentro. Sem memes, a moldura traz um ícone; o número que rendeu o prêmio fica na placa.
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

export function Trofeu({ id, valor, className, falta, brilha, imagem }: { id: string; valor?: string; className?: string; falta?: boolean | 'opaca'; brilha?: boolean; /** Para compartilhar: a fonte de ícones não vai junto. */ imagem?: boolean }) {
  const u = useId().replace(/:/g, '');
  const memes = memesOn(useVibe());
  const metal = metalDoTrofeu(id), p = MOLDURA[metal], [claro, meio, escuro, lado] = METAIS[metal].cor, g = `url(#m${u})`;
  const semIcone = imagem && !memes, texto = valor ?? '', placa = semIcone ? 'supaco' : texto, corpo = Math.min(62, 176 / Math.max(2, texto.length));
  return (
    <svg viewBox="-14 6 228 276" preserveAspectRatio="xMidYMax meet" className={cx('overflow-visible', className)} style={falta === 'opaca' ? { filter: 'grayscale(1) brightness(.35)' } : undefined} aria-hidden>
      <defs>
        <linearGradient id={`m${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={claro} /><stop offset=".32" stopColor={meio} /><stop offset=".5" stopColor={claro} /><stop offset=".68" stopColor={meio} /><stop offset="1" stopColor={escuro} /></linearGradient>
        <clipPath id={`c${u}`}><path d={p} transform={dentro} /></clipPath>
      </defs>
      {falta === true ? (
        <g fill="currentColor" opacity=".16"><path d={p} /><path d="M84 176h32l6 38h30a8 8 0 0 1 8 8v46a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6v-46a8 8 0 0 1 8-8h30Z" /></g>
      ) : (
        <>
          {(metal === 'prisma' || metal === 'ouro') && <><Alca lado={1} cor={meio} escuro={escuro} /><Alca lado={-1} cor={meio} escuro={escuro} /></>}
          <path d="M82 172h36c-2 18 4 30 14 42H68c10-12 16-24 14-42Z" fill={g} stroke={escuro} strokeWidth="1.500" />
          <rect x="56" y="209" width="88" height="13" rx="5" fill={g} stroke={escuro} strokeWidth="1.500" />
          {/* A base de madeira, com a placa */}
          <path d="M48 221h104a6 6 0 0 1 6 6l6 44a6 6 0 0 1-6 7H42a6 6 0 0 1-6-7l6-44a6 6 0 0 1 6-6Z" fill="#33201c" /><path d="M48 221h104a6 6 0 0 1 6 5H42a6 6 0 0 1 6-5Z" fill="#5c3b31" />
          <rect x="54" y="233" width="92" height="33" rx="4" fill={g} /><text x="100" y="256.500" fontSize={Math.min(22, 128 / Math.max(3, placa.length))} fontWeight="800" textAnchor="middle" fill={lado} style={{ fontFamily: 'inherit' }}>{placa}</text>
          <g strokeLinejoin="round"><path d={p} transform="translate(0 6)" fill={lado} stroke={lado} strokeWidth="5" /><path d={p} fill={g} stroke={g} strokeWidth="5" /></g>
          <g clipPath={`url(#c${u})`}>
            <rect width="200" height="200" fill={fundoDoTrofeu(id)} />
            {memes ? <image href={trofeuSrc(id)} x="16" y="16" width="168" height="168" preserveAspectRatio="xMidYMid slice" /> : semIcone ? (
              <text x="100" y={100 + corpo * 0.35} fontSize={corpo} fontWeight="800" letterSpacing="-2" textAnchor="middle" fill="#fff" style={{ fontFamily: 'inherit' }}>{texto}</text>
            ) : (
              <text x="100" y="140" fontSize="80" textAnchor="middle" fill="#fff" className="msr" style={{ '--fill': 1, '--wght': 500 } as CSSProperties}>{TROFEUS[id].icon}</text>
            )}
            <path d={p} transform={dentro} fill="none" stroke="#000" strokeWidth="8" opacity=".25" />
            <rect x="-90" y="-20" width="42" height="250" fill="#fff" opacity=".3" className={brilha ? 'reflexo reflexo-solto' : 'reflexo'} />
          </g>
        </>
      )}
    </svg>
  );
}

/** As costas: metal liso, com o que aconteceu gravado. */
function Costas({ c, quem }: { c: Vitrinavel; quem: string }) {
  const u = useId().replace(/:/g, '');
  const metal = metalDoTrofeu(c.id), p = MOLDURA[metal], [claro, meio, escuro, lado] = METAIS[metal].cor, g = `url(#v${u})`;
  return (
    <span className="relative block [container-type:inline-size]">
      <svg viewBox="-14 6 228 276" className="block w-full overflow-visible" aria-hidden>
        <defs><linearGradient id={`v${u}`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor={claro} /><stop offset=".45" stopColor={meio} /><stop offset=".6" stopColor={claro} /><stop offset="1" stopColor={escuro} /></linearGradient></defs>
        <path d="M82 172h36c-2 18 4 30 14 42H68c10-12 16-24 14-42Z" fill={g} /><rect x="56" y="209" width="88" height="13" rx="5" fill={g} />
        <path d="M48 221h104a6 6 0 0 1 6 6l6 44a6 6 0 0 1-6 7H42a6 6 0 0 1-6-7l6-44a6 6 0 0 1 6-6Z" fill="#33201c" />
        <path d={p} fill={g} stroke={g} strokeWidth="5" strokeLinejoin="round" /><path d={p} transform={dentro} fill={meio} opacity=".5" />
      </svg>
      <span className="absolute inset-x-[22%] top-[9%] flex h-[50%] flex-col items-center justify-center gap-[.35em] text-center leading-[1.15] font-semibold" style={{ color: lado, fontSize: '4cqw' }}>
        <span className="text-[1.35em] font-bold tracking-tight text-balance">{c.nome}</span><span>{quem}</span>{c.onde && <span className="line-clamp-3 text-[.82em] text-balance">{c.onde}</span>}
      </span>
    </span>
  );
}

/** Como a vitrine mostra um troféu. */
export const PECA_TROFEU = {
  nome: 'Troféu', largura: 'w-[min(62vw,34dvh,20rem)]', cartao: 'w-[186px]',
  fundo: fundoDoTrofeu, metal: metalDoTrofeu,
  frente: (c: Vitrinavel, modo?: 'opaca' | 'falta' | 'imagem'): ReactNode => <Trofeu id={c.id} valor={c.valor} falta={modo === 'falta' ? true : modo === 'opaca' && modo} imagem={modo === 'imagem'} brilha={!modo} className="w-full" />,
  verso: (c: Vitrinavel, quem: string): ReactNode => <Costas c={c} quem={quem} />,
};

/** Um troféu ganho, do jeito que a vitrine lê. */
export const naVitrine = (t: Premio): Vitrinavel => ({ id: t.id, nome: t.nome, como: t.serio, zueira: t.zueira, feita: true, onde: t.onde, valor: t.valor, medida: t.medida, professor: t.professor });
/** Um que não veio este ano: só a silhueta e como se ganha. */
export const queFaltou = (id: string): Vitrinavel => ({ id, nome: TROFEUS[id].nome, como: TROFEUS[id].como, zueira: TROFEUS[id].como.toLowerCase(), feita: false });
