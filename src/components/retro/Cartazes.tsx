// Os cenários das comparações ("dava para ver as 8 temporadas de Game of Thrones 4 vezes"). Cada um é um quadrado de 400
// apoiado no rodapé; o que é chão ou mar passa das bordas, para cobrir a tela toda em qualquer largura.
import type { CSSProperties, ReactNode } from 'react';
import { m } from 'motion/react';
import type { Arte } from '../../lib/comparacoes';

/** Entra uma vez, de baixo (ou de `y`), e fica. `d` é a espera em segundos. */
const Vem = ({ d = 0, x = 0, y = 260, children }: { d?: number; x?: number; y?: number; children: ReactNode }) => (
  <m.g initial={{ x, y }} animate={{ x: 0, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 17, delay: 0.15 + d }}>{children}</m.g>
);
const Chao = ({ y, cor }: { y: number; cor: string }) => <path d={`M-2000 ${y}H2400V460H-2000Z`} fill={cor} />;
const varios = (n: number, f: (k: number) => ReactNode) => Array.from({ length: n }, (_, k) => f(k));
/** Um número de 0 a 1 que é sempre o mesmo para o mesmo `k`. */
const acaso = (k: number) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };

const livro = (x: number, h: number, cor: string, rotulo: string, k: number) => (
  <Vem key={k} d={0.25 + k * 0.14} y={-460}>
    <path d={`M${x} ${352 - h}h70v${h}h-70Z`} fill={cor} /><path d={`M${x} ${372 - h}h70v7h-70ZM${x} ${326}h70v7h-70Z`} fill="#ffc531" />
    <text x={x + 35} y={352 - h / 2 + 14} textAnchor="middle" fontSize="40" fontWeight="700" fill="#ffe2b8">{rotulo}</text>
  </Vem>
);
const janela = (x: number, y: number) => <path key={`${x}.${y}`} d={`M${x} ${y + 14}v-9a5 5 0 0 1 10 0v9Z`} fill="#ffc531" />;
const torre = (x: number, y: number, l: number, cor: string, telha: string) => <><path d={`M${x} ${y}h${l}v400h-${l}Z`} fill={cor} /><path d={`M${x - 8} ${y}h${l + 16}l-${l / 2 + 8}-${l * 1.7}Z`} fill={telha} /></>;
const cantor = (x: number, camisa: string) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-44 400V262c0-26 18-42 44-42s44 16 44 42v138Z" fill={camisa} /><path d="M-12 220h24v22l-12 14-12-14Z" fill="#c98b62" /><circle cy="186" r="33" fill="#d99b70" />
    <path d="M-68 172c22 12 114 12 136 0-6-10-26-8-30-10-4-26-10-44-22-44-6 0-10 5-16 5s-10-5-16-5c-12 0-18 18-22 44-4 2-24 0-30 10Z" fill="#f4e3c3" /><path d="M-38 160c20 8 56 8 76 0l-2-10c-20 7-52 7-72 0Z" fill="#8a4a1f" />
    <path d="M-10 203q10 9 20 0Z" fill="#5a1a10" />
    <g transform="translate(2 214) rotate(-14)"><circle r="12" fill="#d9dde6" /><path d="M-6 9H6L4 56H-4Z" fill="#1d1a22" /></g><path d="M40 300C54 276 34 250 12 246" fill="none" stroke={camisa} strokeWidth="22" strokeLinecap="round" /><circle cx="8" cy="246" r="11" fill="#d99b70" />
  </g>
);
const copo = (x: number, y: number, k: number) => (
  <Vem key={k} d={0.1 + k * 0.09} y={-460}><path d={`M${x} ${y}h84l-9 56h-66Z`} fill="#fff6e2" /><path d={`M${x + 3} ${y + 18}h78l-3 20h-72Z`} fill={k % 2 ? '#2a9d6f' : '#e63860'} /><path d={`M${x - 4} ${y - 7}h92v11h-92Z`} fill="#ffc531" /></Vem>
);

type Cenario = { fundo: string; tinta: string; cena: ReactNode };
export const CENARIOS: Record<Arte, Cenario> = {
  // A muralha de gelo, o castelo e um dragão passando na frente da lua
  muralha: { fundo: '#17264a', tinta: '#eaf2ff', cena: <>
    <circle cx="292" cy="92" r="62" fill="#dfe9ff" />
    <Vem d={0.1}><path d="M-2000 214h1960l18-16h60l12 14h70l16-20h64l14 16h90l20-18h74l16 24H2400V460H-2000Z" fill="#8fb9e6" /><path d="M-2000 214h1960l18-16h60l12 14h70l16-20h64l14 16h90l20-18h74l16 24H2400v18H-2000Z" fill="#f3f9ff" /><path d="M-10 250l16 60-12 40M96 240l-10 70 18 50M214 244l12 56-16 60M330 250l-14 64 18 40M404 246l10 70" fill="none" stroke="#6a9bd1" strokeWidth="5" strokeLinecap="round" /></Vem>
    <Vem d={0.3}><path d="M60 400V292h14v-14h12v14h12v-14h12v14h12v-46h12v-16h14v16h14v-16h14v16h14v46h14v-60l26-44 26 44v60h14v-22h14v14h12v-14h14v14h12v-14h14v122Z" fill="#0c152d" />{[[136, 262], [150, 290], [236, 252], [236, 290], [100, 316], [290, 306]].map(([x, y]) => janela(x, y))}</Vem>
    <m.g initial={{ x: 420, y: -60 }} animate={{ x: 0, y: 0 }} transition={{ duration: 2.2, ease: [0.2, 0.6, 0.3, 1], delay: 0.2 }}>
      <path d="M196 116c14-4 26-4 38 0 4-26 20-52 50-70-2 14 2 22 10 28-12 2-16 8-16 16 14-4 24 0 32 10-14-2-24 4-30 16 26-2 44 6 62 26-20-10-42-12-62-6-18 6-36 6-52-2-10 8-22 10-34 6l-20 8 6-14-14-6 22-4c2-4 5-7 8-8Z" fill="#0c152d" /><path d="M176 124l-8-12 16 6Z" fill="#0c152d" />
    </m.g>
    <Chao y={372} cor="#f3f9ff" />
    <g className="neve" fill="#fff">{varios(34, (k) => <circle key={k} cx={-20 + acaso(k) * 520} cy={acaso(k + 90) * 360 + 30} r={2 + acaso(k + 200) * 3} />)}</g>
  </> },
  // O vulcão, o anel e os três volumes
  vulcao: { fundo: '#45101a', tinta: '#ffe2b8', cena: <>
    <Vem><path d="M-60 400L132 150h136L460 400Z" fill="#22080d" /><path d="M132 150h136l24 32-22 12-14 40-20-34-22 58-20-50-22 24-14-40-34-10Z" fill="#ff6a1f" /><path d="M150 150h100l-14 16-22-6-24 10-20-8Z" fill="#ffc531" /></Vem>
    <m.g initial={{ y: -340 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 50, damping: 13, delay: 0.5 }}><g transform="rotate(-14 200 78)"><ellipse cx="200" cy="78" rx="62" ry="42" fill="none" stroke="#ffc531" strokeWidth="19" /><path d="M146 62c8-18 26-26 48-27" fill="none" stroke="#fff4c4" strokeWidth="6" strokeLinecap="round" /></g></m.g>
    <Vem d={0.1}><path d="M-2000 352h1900l70-34 60 20 50-30 60 44h440l60-40 70 26 50-24 80 38H2400V460H-2000Z" fill="#130407" /></Vem>
    {livro(82, 118, '#7c2230', 'I', 0)}{livro(165, 134, '#205a4c', 'II', 1)}{livro(248, 124, '#27407e', 'III', 2)}
    <Chao y={351} cor="#130407" />
  </> },
  // A mesa do escritório, com o grampeador dentro da gelatina
  escritorio: { fundo: '#cfe3ea', tinta: '#14303b', cena: <>
    <Vem y={-300}>{varios(9, (k) => <path key={k} d={`M210 ${20 + k * 17}h150v9h-150Z`} fill="#fff" />)}<path d="M356 20v176" stroke="#9fbac4" strokeWidth="3" /></Vem>
    <Vem d={0.1}><Chao y={316} cor="#a86b3c" /><Chao y={334} cor="#7d4a26" /></Vem>
    <Vem d={0.3} y={-420}>{varios(7, (k) => <path key={k} d={`M${322 + ((k * 5) % 9)} ${306 - k * 11}h92v9h-92Z`} fill={k % 2 ? '#fff' : '#eaf0f2'} />)}</Vem>
    <g transform="translate(34 0)"><Vem d={0.45} y={-420}><path d="M84 306c0-22 6-104 18-112 14-9 122-9 136 0 12 8 18 90 18 112Z" fill="#ffc531" opacity=".62" /><g transform="rotate(-10 170 250)"><path d="M112 268h116v13H112Z" fill="#1d1a22" /><path d="M112 262c4-22 20-30 44-30h64c10 0 12 14 2 16l-84 12Z" fill="#c22f3d" /><circle cx="124" cy="262" r="7" fill="#d9dde6" /></g><path d="M84 306c0-22 6-104 18-112 14-9 122-9 136 0 12 8 18 90 18 112Z" fill="#ffd96b" opacity=".38" /><path d="M106 290c0-24 4-62 10-80" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".85" /><path d="M62 304h216v12H62Z" fill="#fff" /></Vem></g>
    <g transform="translate(42 0)"><Vem d={0.6} y={-420}><path d="M-34 262c-34-4-34 40 2 38" fill="none" stroke="#fff" strokeWidth="11" /><path d="M-36 240h72v66a10 10 0 0 1-10 10h-52a10 10 0 0 1-10-10Z" fill="#fff" /><path d="M-36 240h72v12h-72Z" fill="#6b3a1c" /></Vem></g>
  </> },
  // O trailer no meio do deserto
  deserto: { fundo: '#f8c866', tinta: '#2e1c05', cena: <>
    <circle cx="300" cy="112" r="56" fill="#fff0b8" />
    <Vem><path d="M-2000 300h1840l24-96h120l30 96h110l18-70h70l22 70h90l20-120h150l34 120H2400V460H-2000Z" fill="#dd7a3c" /><path d="M-136 204h120l8 24h-134ZM132 230h70l8 24h-86ZM364 180h150l8 28H360Z" fill="#c4602a" /></Vem>
    <Vem d={0.15}><Chao y={318} cor="#e9a24e" /></Vem>
    <Vem d={0.3} x={520} y={0}>
      <path d="M96 336V216a16 16 0 0 1 16-16h168c20 0 28 12 32 30l10 40h12a10 10 0 0 1 10 10v56Z" fill="#f7efdc" /><path d="M96 270h226l4 18H96Z" fill="#b65a2a" /><path d="M276 214c14 0 20 6 24 20l6 30h-40v-50Z" fill="#9fd4dc" /><path d="M118 218h44v34h-44ZM176 218h30v34h-30Z" fill="#6b4a2a" /><path d="M218 218h36v118h-36Z" fill="#e2d5b8" /><circle cx="246" cy="282" r="4" fill="#2e1c05" />
      <circle cx="142" cy="338" r="24" fill="#2e1c05" /><circle cx="142" cy="338" r="10" fill="#d9dde6" /><circle cx="292" cy="338" r="24" fill="#2e1c05" /><circle cx="292" cy="338" r="10" fill="#d9dde6" /><path d="M150 200v-20h16v20Z" fill="#6b4a2a" />
    </Vem>
    {[[158, 158, 15], [140, 128, 21], [108, 92, 28]].map(([x, y, r], k) => <m.circle key={k} cx={x} cy={y} r={r} fill="#5cc9e8" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 1 + k * 0.25 }} />)}
    <Vem d={0.45}><path d="M20 372V262a15 15 0 0 1 30 0v26h8a8 8 0 0 0 8-8v-16a9 9 0 0 1 18 0v22c0 14-10 24-24 24H50v62Z" fill="#3f8a4d" /><path d="M20 332H8c-14 0-22-9-22-22v-20a8 8 0 0 1 16 0v18a7 7 0 0 0 7 7h11Z" fill="#3f8a4d" /></Vem>
    <Chao y={371} cor="#d98d3b" />
  </> },
  // A escola no alto do penhasco, com velas no ar
  castelo: { fundo: '#1f1c52', tinta: '#fff1c9', cena: <>
    <circle cx="316" cy="86" r="42" fill="#fff1c9" />
    <Vem><path d="M10 400c10-60 40-84 60-92h250c30 12 60 40 70 92Z" fill="#0f0d30" /></Vem>
    <Vem d={0.15}>{torre(96, 210, 38, '#3a3585', '#17143f')}{torre(256, 196, 42, '#3a3585', '#17143f')}<path d="M126 250h142v150H126Z" fill="#332e78" /><path d="M116 252l80-56 82 56Z" fill="#17143f" />{torre(174, 150, 46, '#453f9c', '#17143f')}{torre(310, 262, 28, '#332e78', '#17143f')}
      {[[110, 232], [110, 264], [272, 220], [272, 256], [192, 176], [192, 210], [142, 280], [166, 280], [190, 280], [214, 280], [238, 280], [319, 284]].map(([x, y]) => janela(x, y))}<path d="M184 330v-24a13 13 0 0 1 26 0v24Z" fill="#ffc531" /></Vem>
    <Vem d={0.3}><Chao y={344} cor="#2c4f9e" /><path d="M110 360h70M206 368h90M60 380h110M230 388h130M-160 364h120M400 372h140" stroke="#ffc531" strokeWidth="5" strokeLinecap="round" opacity=".75" /></Vem>
    {[[24, 150], [64, 96], [130, 62], [214, 30], [366, 172], [392, 120]].map(([x, y], k) => <Vem key={k} d={0.4 + k * 0.1} y={-300}><path d={`M${x} ${y}h11v34h-11Z`} fill="#fff" /><path d={`M${x + 5.5} ${y - 20}c9 11 7 18 0 18s-9-7 0-18Z`} fill="#ff9d2e" /></Vem>)}
  </> },
  // Os sete livros empilhados, com a coruja em cima
  pilha: { fundo: '#f2b8a0', tinta: '#401508', cena: <>
    <Vem><Chao y={362} cor="#a3452c" /></Vem>
    {[['#7c2230', 250], ['#205a4c', 226], ['#5b3a8c', 244], ['#1f4f9c', 258], ['#c9742a', 234], ['#2b7d53', 222], ['#a32638', 204]].map(([cor, l], k) => {
      const x = 200 - (l as number) / 2 + ((k * 13) % 17) - 8, y = 334 - k * 28;
      return <Vem key={k} d={0.1 + k * 0.11} y={-460}><path d={`M${x} ${y}h${l}v28h-${l}Z`} fill={cor as string} /><path d={`M${x + 18} ${y}h9v28h-9ZM${x + (l as number) - 58} ${y}h9v28h-9Z`} fill="#ffc531" /><path d={`M${x + (l as number) - 12} ${y + 4}h12v20h-12Z`} fill="#fff6e2" /></Vem>;
    })}
    <Vem d={1} y={-460}><path d="M152 166c-8-50 4-92 48-92s56 42 48 92Z" fill="#fffaf0" /><path d="M158 92l-4-26 26 14ZM242 92l4-26-26 14Z" fill="#fffaf0" /><circle cx="180" cy="104" r="19" fill="#ffc531" /><circle cx="220" cy="104" r="19" fill="#ffc531" /><circle cx="182" cy="105" r="9" fill="#1d1a22" /><circle cx="218" cy="105" r="9" fill="#1d1a22" /><path d="M193 114h14l-7 14Z" fill="#e8742a" /><path d="M176 142l8 7 8-7 8 7 8-7 8 7 8-7" fill="none" stroke="#c9b9a0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></Vem>
  </> },
  // Os olhos de ressaca, por cima das ondas
  ressaca: { fundo: '#f4dfb8', tinta: '#12323f', cena: <>
    <Vem d={0.35}><path d="M44 196c22-40 98-46 128-4-30 34-100 38-128 4ZM228 192c30-42 106-36 128 4-28 34-98 30-128-4Z" fill="#fffaf0" /><circle cx="112" cy="186" r="25" fill="#1f7d86" /><circle cx="288" cy="186" r="25" fill="#1f7d86" /><circle cx="112" cy="186" r="12" fill="#12323f" /><circle cx="288" cy="186" r="12" fill="#12323f" /><circle cx="121" cy="177" r="5" fill="#fff" /><circle cx="297" cy="177" r="5" fill="#fff" />
      <path d="M36 200c22-52 108-58 142-6M364 200c-22-52-108-58-142-6" fill="none" stroke="#12323f" strokeWidth="9" strokeLinecap="round" /><path d="M40 138c30-28 84-32 122-10M360 138c-30-28-84-32-122-10" fill="none" stroke="#12323f" strokeWidth="12" strokeLinecap="round" /></Vem>
    {[['#6fc3c4', 262, 0], ['#2f97a0', 300, 40], ['#176272', 340, 10]].map(([cor, y, d], k) => <Vem key={k} d={k * 0.14}><g className="onda" style={{ animationDelay: `${-k * 1.7}s` }}><path d={`M${-2040 + (d as number)} ${y}${'q25-34 50 0t50 0'.repeat(45)}V460H-2040Z`} fill={cor as string} /></g></Vem>)}
  </> },
  // A estrada até as dunas e o mar
  estrada: { fundo: '#ffd392', tinta: '#3d1c04', cena: <>
    <Vem d={0.1}><circle cx="222" cy="184" r="62" fill="#ff8552" /></Vem>
    <Vem><path d="M-2000 262H2400V460H-2000Z" fill="#3aa6c9" /><path d="M230 282c40-90 110-120 190-112 90 10 130 90 260 112v60H200Z" fill="#fff0c9" /><path d="M396 171c-20 34-16 70 4 112h50c-20-40-26-76-14-108Z" fill="#6fae5a" /></Vem>
    <Vem d={0.15}><Chao y={296} cor="#d98d3b" /><path d="M-2000 460V330H100c60 0 70-34 110-34h40c-30 6-24 44 30 44H2400v120Z" fill="#3b3a42" /><path d="M-1990 376H2400" stroke="#ffd15c" strokeWidth="7" strokeDasharray="42 34" /></Vem>
    <Vem d={0.4}><path d="M58 330V214h9v116Z" fill="#6b4a2a" /><path d="M6 192h138l18 21-18 21H6Z" fill="#2a7d4f" /><text x="78" y="220" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fff">Natal 389 km</text></Vem>
    <m.g initial={{ x: -420 }} animate={{ x: 0 }} transition={{ duration: 2.6, ease: [0.2, 0.5, 0.4, 1], delay: 0.3 }}>
      {[[128, 0], [234, -14]].map(([x, r], k) => <g key={k} transform={`translate(${x} 296) rotate(${r}) scale(1.05)`}><path d="M0 14C12 24 24 20 28 4L62 28C80 34 96 34 96 50v8H0Z" fill="#2c6bff" /><path d="M-4 54H98v8a6 6 0 0 1-6 6H2a6 6 0 0 1-6-6Z" fill="#fff" /><path d="M36 22l8-8M46 29l8-8M56 35l8-8" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></g>)}
    </m.g>
  </> },
  // A torre de copos de macarrão
  copos: { fundo: '#ff8a4c', tinta: '#331003', cena: <>
    <Vem><Chao y={366} cor="#8f3413" /></Vem>
    {[[14, 0], [112, 0], [210, 0], [308, 0], [63, 1], [161, 1], [259, 1], [112, 2], [210, 2], [161, 3]].map(([x, l], k) => copo(x - 3, 310 - l * 64, k))}
    <Vem d={1.1} y={-300}><path d="M166 112c0-22 12-6 16-18s14-8 20 0 14-10 22 0 14-4 14 18Z" fill="#ffd96b" /><path d="M214 104L262 18M226 106L280 28" stroke="#6b2a10" strokeWidth="7" strokeLinecap="round" /></Vem>
  </> },
  // A dupla no palco
  palco: { fundo: '#3d1458', tinta: '#ffe3f3', cena: <>
    <path d="M60-40L-60 400H150ZM340-40L250 400H460Z" fill="#ffc531" opacity=".22" /><path d="M200-60L90 400H310Z" fill="#ff7eb6" opacity=".22" />
    <Vem><Chao y={352} cor="#1f0730" /></Vem>
    <Vem d={0.25} x={-300} y={0}>{cantor(130, '#2c6bff')}</Vem><Vem d={0.4} x={300} y={0}>{cantor(270, '#e63860')}</Vem>
    <Vem d={0.15}><path d="M-2000 460V378h4400v82Z" fill="#12031d" />{varios(23, (k) => <circle key={k} cx={-470 + k * 56 + acaso(k) * 14} cy={388 + acaso(k + 9) * 14} r={24} fill="#12031d" />)}{[-20, 92, 200, 312, 420].map((x, k) => <path key={x} d={`M${x} 392l${k % 2 ? 8 : -8}-46h12l${k % 2 ? 0 : 12} 46Z`} fill="#12031d" />)}</Vem>
  </> },
};

export const Cartaz = ({ arte, className, style }: { arte: Arte; className?: string; style?: CSSProperties }) => <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden className={className} style={style}>{CENARIOS[arte].cena}</svg>;
