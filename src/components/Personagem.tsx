// Um personagem para cada tipo de estudante. As cores são fixas: ele aparece igual em qualquer tema, na imagem
// compartilhada e na prévia do link.
import type { ReactNode } from 'react';
import type { Perfil } from '../lib/perfis';
import { contorno, flor } from '../lib/formas';

/** Fundo do cartão, tinta do texto e cor do corpo. */
export const CORES: Record<Perfil, { fundo: string; tinta: string; corpo: string }> = {
  relogio: { fundo: '#ffd15c', tinta: '#332400', corpo: '#ff7448' },
  foguete: { fundo: '#27318a', tinta: '#f0f1ff', corpo: '#ff6a5b' },
  milagre: { fundo: '#a9dcff', tinta: '#0a2a40', corpo: '#fff3d1' },
  virada: { fundo: '#ff8552', tinta: '#381000', corpo: '#ffe184' },
  minimalista: { fundo: '#e8e1d3', tinta: '#27231b', corpo: '#93aa8c' },
  estrategista: { fundo: '#164a3b', tinta: '#e6fff4', corpo: '#f5e5bd' },
  emendador: { fundo: '#2fc4bd', tinta: '#002f2e', corpo: '#ffd050' },
  fantasma: { fundo: '#33254f', tinta: '#f4edff', corpo: '#f7f3ff' },
  maratonista: { fundo: '#ff6076', tinta: '#38000d', corpo: '#ffe6cf' },
  turista: { fundo: '#97d163', tinta: '#152e08', corpo: '#ff9dba' },
  apaixonado: { fundo: '#ffb4cd', tinta: '#470823', corpo: '#e63860' },
  constante: { fundo: '#c8b8ff', tinta: '#22124f', corpo: '#6fd0ae' },
};

const T = '#1d1a22'; // traço
const BOLHA = contorno(flor(7, 0.035), 62), ONDA = contorno(flor(12, 0.06), 62), CORACAO = 'M120 190C70 156 56 128 60 102C64 76 96 68 120 96C144 68 176 76 180 102C184 128 170 156 120 190Z';

const Corpo = ({ d = BOLHA, cor, y = 24 }: { d?: string; cor: string; y?: number }) => <path d={d} transform={`translate(20 ${y})`} fill={cor} />;
const Olhos = ({ x = 120, y = 116, s = 19, r = 7, olha = 0, cor = T }: { x?: number; y?: number; s?: number; r?: number; olha?: number; cor?: string }) => (
  <g className="pisca" style={{ transformOrigin: `${x}px ${y}px` }}>{[-s, s].map((d) => <g key={d}><ellipse cx={x + d} cy={y} rx={r} ry={r * 1.35} fill={cor} /><circle cx={x + d + r * 0.3 + olha} cy={y - r * 0.5} r={r * 0.34} fill="#fff" /></g>)}</g>
);
const Linha = ({ d, w = 6, cor = T }: { d: string; w?: number; cor?: string }) => <path d={d} fill="none" stroke={cor} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const Fechados = ({ y = 116, x = 120, s = 20 }: { y?: number; x?: number; s?: number }) => <Linha d={`M${x - s - 9} ${y}q9 9 18 0M${x + s - 9} ${y}q9 9 18 0`} w={5} />;
const Bochecha = ({ y = 132, cor = '#ff5f6d' }: { y?: number; cor?: string }) => <><ellipse cx="86" cy={y} rx="9" ry="6" fill={cor} opacity=".45" /><ellipse cx="154" cy={y} rx="9" ry="6" fill={cor} opacity=".45" /></>;
const Pernas = ({ d = 'M100 182v24h-10M140 182v24h10' }: { d?: string }) => <Linha d={d} w={7} />;

const DESENHO: Record<Perfil, (c: string) => ReactNode> = {
  relogio: (c) => <>
    <Pernas /><Linha d="M62 140C40 146 34 160 40 172M178 140C200 146 206 160 200 172" w={7} />
    <circle cx="82" cy="58" r="17" fill="#fff" /><circle cx="158" cy="58" r="17" fill="#fff" /><Linha d="M120 56V42M108 40h24" w={8} />
    <circle cx="120" cy="124" r="66" fill={c} /><circle cx="120" cy="124" r="52" fill="#fffaf0" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M120 ${i % 3 ? 78 : 76}v${i % 3 ? 4 : 8}`} transform={`rotate(${i * 30} 120 124)`} stroke={T} strokeWidth={i % 3 ? 3 : 5} strokeLinecap="round" />)}
    <g className="ponteiro"><Linha d="M120 124V94" w={5} cor="#e23f2a" /></g><Linha d="M120 124L139 114" w={6} cor="#e23f2a" />
    <Olhos y={118} r={6} s={20} /><Linha d="M108 144q12 10 24 0" w={5} />
  </>,
  foguete: (c) => <>
    <g className="chama"><path d="M98 188C96 214 112 220 120 238C128 220 144 214 142 188Z" fill="#ffb02e" /><path d="M108 188C107 204 116 208 120 220C124 208 133 204 132 188Z" fill="#fff1b8" /></g>
    <path d="M78 140C54 150 46 172 50 194L86 178ZM162 140C186 150 194 172 190 194L154 178Z" fill="#c93a35" />
    <path d="M120 16C160 48 170 96 160 152L152 190H88L80 152C70 96 80 48 120 16Z" fill="#f4f5ff" /><path d="M120 16C138 30 150 48 157 70H83C90 48 102 30 120 16Z" fill={c} />
    <circle cx="120" cy="116" r="33" fill="#9fd8ff" stroke={T} strokeWidth="6" /><Olhos y={112} s={12} r={5.5} /><Linha d="M112 126q8 7 16 0" w={4.5} /><rect x="86" y="172" width="68" height="18" rx="6" fill={c} />
    {[[34, 60, 6], [206, 40, 8], [214, 112, 5], [22, 120, 4]].map(([x, y, r]) => <path key={x} d={`M${x} ${y - r * 1.8}L${x + r * 0.5} ${y - r * 0.5}L${x + r * 1.8} ${y}L${x + r * 0.5} ${y + r * 0.5}L${x} ${y + r * 1.8}L${x - r * 0.5} ${y + r * 0.5}L${x - r * 1.8} ${y}L${x - r * 0.5} ${y - r * 0.5}Z`} fill="#ffe07a" />)}
  </>,
  milagre: (c) => <>
    <path d="M66 118C40 84 16 90 10 72C4 110 12 150 62 152ZM174 118C200 84 224 90 230 72C236 110 228 150 178 152Z" fill="#fff" /><Linha d="M22 104q20 4 34 18M24 126q18 0 32 8M218 104q-20 4-34 18M216 126q-18 0-32 8" w={4} cor="#9cc6e6" />
    <ellipse cx="120" cy="36" rx="38" ry="11" fill="none" stroke="#ffb71c" strokeWidth="9" /><Corpo cor={c} /><Fechados /><Linha d="M106 138q14 14 28 0" /><Bochecha y={134} />
    <path d="M88 168L120 176L152 168V206L120 214L88 206Z" fill="#fff" stroke={T} strokeWidth="5" strokeLinejoin="round" /><text x="120" y="203" textAnchor="middle" fontSize="24" fontWeight="800" fill="#1c8a4b">60,1</text>
  </>,
  virada: (c) => <>
    <Linha d="M22 196L66 168L92 190L136 150" w={12} cor="#a83309" /><g className="flutua"><g transform="rotate(-14 130 110)"><Linha d="M78 92L52 70M170 86L196 52" w={8} /><Corpo cor={c} y={12} /><path d="M66 82C96 60 148 60 176 82L172 98C146 80 98 80 70 98Z" fill="#e23f2a" /><path d="M174 84L204 78L196 92L210 104L176 98Z" fill="#e23f2a" />
      <Olhos y={114} /><Linha d="M100 100l14 5M140 105l14-5" w={5} /><path d="M100 132H142C140 150 128 154 120 154S102 150 100 132Z" fill={T} /><path d="M108 133h26v6h-26z" fill="#fff" /></g></g>
    <Linha d="M176 176L216 136M216 136H188M216 136V164" w={12} cor="#fff" />
  </>,
  minimalista: (c) => <>
    <ellipse cx="120" cy="206" rx="88" ry="12" fill="#cfc5b1" /><path d="M36 150C36 134 60 132 78 138H168C190 132 206 138 206 156V196H36Z" fill="#fffdf6" stroke={T} strokeWidth="5" /><text x="172" y="182" textAnchor="middle" fontSize="30" fontWeight="800" fill={T}>60</text>
    <g transform="rotate(-10 100 120)"><Corpo cor={c} y={14} /><Fechados x={112} y={116} /><circle cx="116" cy="136" r="5" fill={T} /></g>
    <g className="flutua" fill={T} fontWeight="800"><text x="172" y="86" fontSize="26">z</text><text x="190" y="62" fontSize="34">z</text><text x="212" y="34" fontSize="42">z</text></g>
  </>,
  estrategista: (c) => <>
    <path d="M18 204H222V222H18Z" fill="#0d3127" />{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${18 + i * 34} 204h17v18h-17z`} fill="#f5e5bd" opacity=".55" />)}
    <path d="M78 204C78 184 92 178 92 160H148C148 178 162 184 162 204Z" fill={c} /><Corpo cor={c} y={4} /><path d="M72 62L66 22L94 42L120 12L146 42L174 22L168 62Z" fill="#ffc531" stroke={T} strokeWidth="5" strokeLinejoin="round" /><circle cx="120" cy="46" r="7" fill="#e23f2a" />
    <circle cx="99" cy="102" r="19" fill="#fff" stroke={T} strokeWidth="6" /><circle cx="143" cy="102" r="19" fill="#fff" stroke={T} strokeWidth="6" /><Linha d="M118 100h6" w={6} /><Olhos x={121} y={103} s={22} r={5.5} /><Linha d="M106 138q18 8 28-6" />
    <Linha d="M170 128C196 128 200 150 192 168" w={7} /><path d="M176 204C176 190 186 188 186 176A12 12 0 1 1 202 176C202 188 212 190 212 204Z" fill="#111" />
  </>,
  emendador: (c) => <>
    <circle cx="196" cy="42" r="24" fill="#fff0a8" /><path d="M0 196C30 182 60 210 90 196S150 182 180 196S222 206 240 196V240H0Z" fill="#0f8f93" />
    <g className="flutua"><ellipse cx="120" cy="176" rx="92" ry="28" fill="#ff6a5b" />{[-70, -24, 24, 70].map((x) => <path key={x} d={`M${112 + x} 152h18l3 48h-24z`} fill="#fff" />)}<Corpo cor={c} y={6} />
      <path d="M72 96H168V104C168 122 128 124 124 106H116C112 124 72 122 72 104Z" fill={T} /><Linha d="M82 104l10-4M136 104l10-4" w={4} cor="#fff" /><Linha d="M102 136q18 14 36 0" /><Linha d="M176 126L202 108" w={7} /><path d="M190 76H222L214 112H198Z" fill="#fff" /><path d="M193 90h26l-4 22h-17z" fill="#ff9d2e" /><Linha d="M210 76L220 54" w={4} cor="#e63860" /></g>
  </>,
  fantasma: (c) => <>
    <ellipse cx="120" cy="222" rx="56" ry="8" fill="#1f1533" /><g className="flutua"><path d="M52 118C52 72 82 40 120 40S188 72 188 118V200C178 214 166 214 156 200C146 188 134 188 124 200C114 214 104 214 94 200C84 188 74 190 66 204C58 210 52 206 52 196Z" fill={c} />
      <ellipse cx="100" cy="104" rx="11" ry="16" fill={T} /><ellipse cx="142" cy="104" rx="11" ry="16" fill={T} /><circle cx="104" cy="98" r="4" fill="#fff" /><circle cx="146" cy="98" r="4" fill="#fff" /><ellipse cx="121" cy="138" rx="8" ry="11" fill={T} /><Bochecha y={126} cor="#b98cff" />
      <g transform="rotate(8 178 158)"><rect x="150" y="136" width="62" height="46" rx="6" fill="#ffd15c" stroke={T} strokeWidth="5" /><Linha d="M160 150h42M160 160h42M160 170h22" w={3} /><Linha d="M196 166l10 10M206 166l-10 10" w={4} cor="#e23f2a" /></g></g>
  </>,
  maratonista: (c) => <>
    <Linha d="M10 92H42M4 122H34M14 152H40" w={8} cor="#fff" /><g className="corrida"><Linha d="M106 178L84 204L62 198M138 178L164 196L156 220" w={9} /><path d="M50 190l20 4-4 14-22-6zM146 214l22 4-2 12-24-4z" fill="#fff" stroke={T} strokeWidth="4" strokeLinejoin="round" /><Linha d="M64 132L42 146L56 164M178 128L202 118L196 96" w={8} /></g>
    <Corpo cor={c} /><path d="M61 92C92 74 150 74 179 92L181 108C150 90 92 90 59 108Z" fill="#2c6bff" /><Olhos y={122} olha={1} /><path d="M106 142H136C134 156 128 160 121 160S108 156 106 142Z" fill={T} /><path d="M176 74c10 14 8 22 0 22s-10-8 0-22z" fill="#8fdcff" />
  </>,
  turista: (c) => <>
    <Pernas /><Linha d="M62 146C46 158 42 168 42 178M178 146C188 150 192 156 192 164" w={7} /><g><rect x="14" y="172" width="54" height="44" rx="8" fill="#a5551f" stroke={T} strokeWidth="5" /><Linha d="M32 172v-10h18v10" w={5} /><path d="M24 188h14v10H24zM46 196h12v10H46z" fill="#ffd15c" /></g>
    <Corpo cor={c} /><path d="M34 84C60 98 180 98 206 84C200 70 176 72 168 70C164 34 148 26 120 26S76 34 72 70C64 72 40 70 34 84Z" fill="#fff1c4" stroke={T} strokeWidth="5" strokeLinejoin="round" /><path d="M72 62C100 72 140 72 168 62V76C140 86 100 86 72 76Z" fill="#e63860" />
    <Olhos y={118} olha={2} /><Linha d="M108 138h24" /><Linha d="M80 142C96 160 144 160 160 142" w={4} /><rect x="96" y="154" width="48" height="32" rx="6" fill={T} /><circle cx="120" cy="170" r="11" fill="#9fd8ff" stroke="#fff" strokeWidth="3" /><path d="M172 164l40-8 6 40-40 8z" fill="#fff" stroke={T} strokeWidth="4" strokeLinejoin="round" /><Linha d="M182 178l10 8 8-16 10 10" w={3} cor="#2f8a3a" />
  </>,
  apaixonado: (c) => <>
    <Pernas d="M106 184v22h-10M134 184v22h10" /><path d={CORACAO} fill={c} /><Bochecha y={134} cor="#ffd0dc" />
    {[98, 142].map((x) => <path key={x} className="bate" style={{ transformOrigin: `${x}px 116px` }} d={`M${x} 130C${x - 16} 118 ${x - 16} 104 ${x - 8} 103C${x - 4} 102 ${x} 107 ${x} 110C${x} 107 ${x + 4} 102 ${x + 8} 103C${x + 16} 104 ${x + 16} 118 ${x} 130Z`} fill="#fff" />)}
    <Linha d="M108 142q12 12 24 0" /><g transform="rotate(-6 120 180)"><path d="M84 162H154V204H84Z" fill="#2c6bff" stroke={T} strokeWidth="5" strokeLinejoin="round" /><path d="M94 162v42" stroke={T} strokeWidth="4" /><path d="M124 194c-14-10-12-20-5-20 3 0 5 3 5 5 0-2 2-5 5-5 7 0 9 10-5 20z" fill="#fff" /></g><Linha d="M66 142C58 164 68 182 86 184M174 142C182 164 172 182 152 184" w={8} />
    <g className="flutua" fill={c}><path d="M36 70c-14-10-12-20-5-20 3 0 5 3 5 5 0-2 2-5 5-5 7 0 9 10-5 20zM206 58c-17-12-15-25-6-25 4 0 6 4 6 6 0-2 2-6 6-6 9 0 11 13-6 25z" /></g>
  </>,
  constante: (c) => <>
    <ellipse cx="120" cy="214" rx="70" ry="10" fill="#a793ee" /><g className="flutua"><path d="M46 188C60 170 92 172 120 178C148 172 180 170 194 188C186 206 150 202 120 196C90 202 54 206 46 188Z" fill={c} /><Corpo cor={c} d={ONDA} y={10} /><Fechados y={108} /><Linha d="M106 128q14 10 28 0" /><Linha d="M64 132C44 146 46 166 62 172M176 132C196 146 194 166 178 172" w={8} cor="#2a7d63" /><circle cx="64" cy="173" r="7" fill={c} stroke="#2a7d63" strokeWidth="4" /><circle cx="176" cy="173" r="7" fill={c} stroke="#2a7d63" strokeWidth="4" />
      <path d="M120 58C104 44 108 30 120 22C132 30 136 44 120 58ZM118 58C98 58 90 46 90 36C104 34 116 44 118 58ZM122 58C142 58 150 46 150 36C136 34 124 44 122 58Z" fill="#ff7aa8" /></g>
  </>,
};

export const Personagem = ({ tipo, className }: { tipo: Perfil; className?: string }) => (
  <svg viewBox="0 0 240 240" aria-hidden className={className} fontFamily="'Google Sans Flex', system-ui, sans-serif">{DESENHO[tipo](CORES[tipo].corpo)}</svg>
);
