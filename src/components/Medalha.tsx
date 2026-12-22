import { useId, type ReactNode } from 'react';
import { METAIS, type Metal } from '../lib/metais';
import { circulo, contorno, flor, poligono, type Raio } from '../lib/formas';

export { METAIS, type Metal };

const FORMA: Record<string, Raio> = {
  redonda: circulo, hexagono: poligono(6, 0.3), octogono: poligono(8, 0.2), escudo: poligono(5, 0.42), selo: flor(16, 0.05), biscoito: flor(9, 0.1), petala: flor(6, 0.12), quadrada: poligono(4, 0.45),
};
const CONTORNOS = Object.fromEntries(Object.entries(FORMA).map(([k, r]) => [k, contorno(r, k === 'quadrada' ? 98 : 90, 180, k === 'quadrada' ? -Math.PI / 4 : undefined)]));

const rot = (n: number, f: (i: number, a: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i, (i * 360) / n));
const Visto = ({ x, y, s = 1, c = '#fff', w = 5 }: { x: number; y: number; s?: number; c?: string; w?: number }) => <path d={`M${x - 7 * s} ${y}l${5 * s} ${5.5 * s}l${9.5 * s} ${-11 * s}`} fill="none" stroke={c} strokeWidth={w * s} strokeLinecap="round" strokeLinejoin="round" />;
const Estrela = ({ x, y, r, c, giro = 0 }: { x: number; y: number; r: number; c: string; giro?: number }) => (
  <path d={Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2 + giro, k = i % 2 ? r * 0.47 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join('') + 'Z'} fill={c} stroke={c} strokeWidth={r * 0.16} strokeLinejoin="round" />
);
const Brilho = ({ x, y, r, c = '#fff' }: { x: number; y: number; r: number; c?: string }) => <path d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={c} />;
const Numero = ({ x = 100, y, s, c, children }: { x?: number; y: number; s: number; c: string; children: ReactNode }) => <text x={x} y={y} fontSize={s} fill={c} textAnchor="middle" fontWeight="800" letterSpacing={-s * 0.04} style={{ fontFamily: 'inherit' }}>{children}</text>;
/** Arco de círculo em graus, com zero à direita e sentido horário. */
const arco = (cx: number, cy: number, r: number, de: number, ate: number) => {
  const p = (g: number) => `${(cx + r * Math.cos((g * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((g * Math.PI) / 180)).toFixed(2)}`;
  return `M${p(de)}A${r} ${r} 0 ${ate - de > 180 ? 1 : 0} 1 ${p(ate)}`;
};

type Desenho = { metal: Metal; forma: keyof typeof CONTORNOS; fundo: string; arte: () => ReactNode };

/** Uma ilustração por conquista: conta o que aconteceu, sem depender do nome embaixo. Os números desenhados são exatos (10 livros, 25 lombadas, 30 raios). */
const DESENHOS: Record<string, Desenho> = {
  primeira: { metal: 'bronze', forma: 'redonda', fundo: '#2f8fc4', arte: () => (
    <>
      <circle cx="142" cy="62" r="19" fill="#ffd966" /><ellipse cx="150" cy="190" rx="86" ry="62" fill="#2c7a55" /><ellipse cx="74" cy="196" rx="94" ry="70" fill="#46a873" />
      <path d="M40 74h30M52 84h34" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".55" />
      <path d="M86 54V140" stroke="#fdf6e6" strokeWidth="7" strokeLinecap="round" /><path d="M90 56C108 46 120 68 146 56V98C120 110 108 88 90 98Z" fill="#ff6a48" /><path d="M118 61v40c9 3 18 2 28-3V56c-10 5-19 6-28 5Z" fill="#d94a2c" />
    </>
  ) },
  cravou: { metal: 'prata', forma: 'redonda', fundo: '#d63f45', arte: () => (
    <>
      {[[66, '#fdf3e3'], [51, '#d63f45'], [36, '#fdf3e3']].map(([r, c]) => <circle key={r} cx="100" cy="100" r={r} fill={c as string} />)}
      <Numero y={114} s={40} c="#8f1d28">60</Numero>
      <path d="M126 74L166 34" stroke="#5b3218" strokeWidth="7" strokeLinecap="round" /><path d="M152 48l2-20 14-12 1 17 17 1-12 14Z" fill="#2b2d42" /><path d="M118 82l5-16 11 11Z" fill="#2b2d42" />
    </>
  ) },
  noventa: { metal: 'ouro', forma: 'biscoito', fundo: '#4b2f9b', arte: () => (
    <>
      {rot(12, (i, a) => <path key={i} d="M100 100L88 0H112Z" fill="#6546bd" transform={`rotate(${a} 100 100)`} />)}
      <Estrela x={100} y={102} r={62} c="#ffce3d" /><path d="M100 40V102L41 82Z M100 102L159 82L118 78Z M100 102L64 152L100 134Z M100 102L136 152L129 111Z" fill="#f0a81c" opacity=".55" />
      <Numero y={117} s={42} c="#4a2306">90</Numero><Brilho x={46} y={48} r={13} /><Brilho x={157} y={140} r={10} />
    </>
  ) },
  cem: { metal: 'prisma', forma: 'selo', fundo: '#141a3c', arte: () => (
    <>
      {rot(10, (i, a) => <path key={i} d="M100 100L94 0H106Z" fill="#222c5e" transform={`rotate(${a + 18} 100 100)`} />)}
      {[-1, 1].map((s) => <g key={s} transform={s > 0 ? 'translate(200 0) scale(-1 1)' : undefined}>{[[58, 146, 52], [44, 126, 28], [38, 103, 6], [41, 80, -16], [52, 60, -38]].map(([x, y, a], i) => <ellipse key={i} cx={x} cy={y} rx="7.5" ry="15" fill={i % 2 ? '#e9a92b' : '#ffcf56'} transform={`rotate(${a - 24} ${x} ${y})`} />)}</g>)}
      <path d="M76 74L70 46L86 58L100 38L114 58L130 46L124 74Z" fill="#ffcf56" stroke="#ffcf56" strokeWidth="5" strokeLinejoin="round" /><circle cx="100" cy="64" r="5" fill="#e0475b" />
      <Numero y={128} s={50} c="#fff">100</Numero>
    </>
  ) },
  final: { metal: 'prata', forma: 'octogono', fundo: '#2c1238', arte: () => (
    <>
      <path d="M100 18C108 46 150 58 152 104C154 146 126 168 100 168S46 146 48 106C49 84 62 78 64 58C76 64 80 72 82 82C94 68 100 46 100 18Z" fill="#ff5434" />
      <path d="M103 58C108 78 134 88 134 118C134 146 118 160 100 160S66 146 67 122C68 106 76 102 78 90C86 94 90 100 91 106C98 96 103 80 103 58Z" fill="#ff9d2e" />
      <g transform="rotate(-9 100 122)"><rect x="74" y="88" width="52" height="66" rx="6" fill="#fff8ea" /><path d="M83 102h22M83 112h34" stroke="#cdbfa6" strokeWidth="5" strokeLinecap="round" /><Visto x={99} y={134} s={1.7} c="#23915f" /></g>
      <path d="M58 166C64 146 78 150 82 138C92 150 104 150 110 136C118 150 136 144 142 166Z" fill="#ffde6b" />
    </>
  ) },
  revanche: { metal: 'prata', forma: 'escudo', fundo: '#12606b', arte: () => (
    <>
      <Estrela x={128} y={76} r={52} c="#ffd042" giro={0.3} /><Estrela x={128} y={76} r={34} c="#fff3c9" giro={0.3} />
      <g transform="rotate(38 96 112)">
        <rect x="72" y="138" width="52" height="28" rx="7" fill="#fdf3e3" /><path d="M72 150h52" stroke="#d8c7a8" strokeWidth="5" />
        <path d="M66 98C60 62 86 48 108 50C134 53 142 74 136 100C132 118 126 126 124 140H74C72 124 68 112 66 98Z" fill="#e5383b" />
        <path d="M66 98C60 62 86 48 108 50C92 58 84 76 90 96Z" fill="#ff6b62" opacity=".7" />
        <path d="M68 96C52 94 50 116 62 126C74 134 92 128 92 112C92 100 82 96 68 96Z" fill="#b3202a" />
      </g>
    </>
  ) },
  inteira: { metal: 'ouro', forma: 'quadrada', fundo: '#f07f5a', arte: () => (
    <>
      <rect x="42" y="50" width="116" height="110" rx="14" fill="#7d2f1c" opacity=".35" /><rect x="42" y="44" width="116" height="110" rx="14" fill="#fffaf0" /><path d="M42 72V58a14 14 0 0 1 14-14h88a14 14 0 0 1 14 14v14Z" fill="#23314f" />
      {[68, 132].map((x) => <path key={x} d={`M${x} 34v20`} stroke="#fffaf0" strokeWidth="8" strokeLinecap="round" />)}
      {Array.from({ length: 12 }, (_, i) => { const x = 62 + (i % 4) * 25.4, y = 89 + Math.floor(i / 4) * 24; return <g key={i}><circle cx={x} cy={y} r="10" fill="#22a06b" /><Visto x={x} y={y} s={0.72} w={5} /></g>; })}
    </>
  ) },
  raspou: { metal: 'bronze', forma: 'redonda', fundo: '#1d2233', arte: () => (
    <>
      {[[180, 252, '#2fa36b'], [258, 302, '#ffc53d'], [308, 360, '#e5383b']].map(([de, ate, c]) => <path key={c} d={arco(100, 114, 58, de as number, ate as number)} fill="none" stroke={c as string} strokeWidth="19" strokeLinecap="butt" />)}
      <g transform="rotate(80 100 114)"><path d="M94 114L98 62Q100 57 102 62L106 114Z" fill="#fff" /></g><circle cx="100" cy="114" r="12" fill="#fff" /><circle cx="100" cy="114" r="5" fill="#1d2233" />
      <Numero y={157} s={27} c="#fff">25%</Numero><path d="M150 50l5-12M163 62l11-7M168 78l13-2" stroke="#ffc53d" strokeWidth="5" strokeLinecap="round" />
    </>
  ) },
  limpo: { metal: 'prata', forma: 'hexagono', fundo: '#168067', arte: () => (
    <>
      <g transform="rotate(-6 100 104)"><rect x="58" y="44" width="84" height="118" rx="11" fill="#0b4a3d" opacity=".5" /><rect x="56" y="40" width="84" height="118" rx="11" fill="#fffaf0" /><rect x="78" y="31" width="40" height="18" rx="8" fill="#ffb938" />
        {[68, 90, 112, 134].map((y, i) => <g key={y}><circle cx="75" cy={y} r="8.5" fill="#22a06b" /><Visto x={75} y={y} s={0.62} /><path d={`M92 ${y}h${[34, 26, 36, 22][i]}`} stroke="#c9d6cf" strokeWidth="7" strokeLinecap="round" /></g>)}
      </g>
      <Brilho x={154} y={60} r={16} c="#ffe08a" /><Brilho x={44} y={136} r={12} c="#ffe08a" /><Brilho x={158} y={128} r={9} />
    </>
  ) },
  'cinco-dias': { metal: 'bronze', forma: 'quadrada', fundo: '#2a7f9e', arte: () => (
    <><g transform="translate(100 104) scale(.82) translate(-100 -104)"><circle cx="152" cy="46" r="26" fill="#ffd45e" /><rect x="26" y="60" width="148" height="92" rx="16" fill="#0f4a60" opacity=".45" transform="translate(4 7)" />
      <rect x="26" y="60" width="148" height="92" rx="16" fill="#fffaf0" /><path d="M26 86V76a16 16 0 0 1 16-16H158a16 16 0 0 1 16 16v10Z" fill="#ef5b45" />{[62, 138].map((x) => <rect key={x} x={x - 4} y="50" width="8" height="20" rx="4" fill="#23343d" />)}
      {[0, 1, 2, 3, 4].map((i) => <g key={i}><circle cx={46 + i * 27} cy="119" r="12" fill="#35a66f" /><Visto x={46 + i * 27} y={119} s={0.8} /></g>)}
    </g></>
  ) },
  'cinquenta-dias': { metal: 'prisma', forma: 'selo', fundo: '#3a1b78', arte: () => (
    <>
      {rot(50, (i, a) => <rect key={i} x="98" y="18" width="4" height={i % 5 ? 11 : 19} rx="2" fill={i % 5 ? '#a98bf0' : '#ffd45e'} transform={`rotate(${a} 100 100)`} />)}
      <path d="M100 38C106 62 144 78 144 116A44 44 0 0 1 56 116C56 98 66 88 72 74C80 80 84 84 86 92C96 76 100 58 100 38Z" fill="#ff6a3d" /><path d="M102 78C106 94 128 102 128 124A28 28 0 0 1 72 124C72 112 78 106 82 98C88 102 90 106 91 110C98 100 101 90 102 78Z" fill="#ffc53d" /><Numero y={139} s={36} c="#5a1d05">50</Numero>
    </>
  ) },
  'por-um': { metal: 'prata', forma: 'escudo', fundo: '#8d2f6b', arte: () => (
    <>
      <path d="M0 128H70V108H112V200H0Z" fill="#6c1f50" /><path d="M128 84H200V200H128Z" fill="#6c1f50" /><path d="M128 84H200" stroke="#ffcf57" strokeWidth="6" />
      <Numero x={74} y={100} s={56} c="#fff">89</Numero><path d="M112 74q9 -26 26 -24" fill="none" stroke="#ffcf57" strokeWidth="5" strokeDasharray="1 10" strokeLinecap="round" />
      <circle cx="154" cy="58" r="21" fill="none" stroke="#ffcf57" strokeWidth="4" strokeDasharray="7 6" /><Numero x={154} y={66} s={22} c="#ffcf57">+1</Numero><path d="M58 112q-5 9 0 13q5 -4 0 -13ZM88 110q-5 9 0 13q5 -4 0 -13Z" fill="#7fd6ff" />
    </>
  ) },
  dobradinha: { metal: 'ouro', forma: 'hexagono', fundo: '#c23a2b', arte: () => (
    <>
      {rot(16, (i, a) => <path key={i} d="M100 100L94 -10H106Z" fill="#d65243" transform={`rotate(${a} 100 100)`} />)}
      {([[-13, 70, '#fff7e6'], [13, 130, '#ffe9b8']] as const).map(([g, x, c]) => <g key={x} transform={`rotate(${g} ${x} 108)`}><rect x={x - 32} y="66" width="64" height="86" rx="8" fill="#5d120b" opacity=".35" transform="translate(4 6)" /><rect x={x - 32} y="66" width="64" height="86" rx="8" fill={c} /><Numero x={x} y={106} s={34} c="#b3261e">90</Numero>{[120, 130, 140].map((y, i) => <path key={y} d={`M${x - 20} ${y}h${[40, 32, 22][i]}`} stroke="#c9a878" strokeWidth="4" strokeLinecap="round" />)}</g>)}
      <Estrela x={100} y={56} r={20} c="#ffd23f" />
    </>
  ) },
  'cinco-noventas': { metal: 'prisma', forma: 'biscoito', fundo: '#153c86', arte: () => (
    <>
      <circle cx="100" cy="100" r="66" fill="#1f4fa8" /><path d="M42 134L34 78L62 98L78 58L100 92L122 58L138 98L166 78L158 134Z" fill="#a96b00" transform="translate(0 7)" /><path d="M42 134L34 78L62 98L78 58L100 92L122 58L138 98L166 78L158 134Z" fill="#ffc934" stroke="#ffc934" strokeWidth="6" strokeLinejoin="round" />
      {[[34, 76, '#ff6b6b'], [78, 54, '#4dd6b4'], [100, 88, '#ff9de2'], [122, 54, '#7fc8ff'], [166, 76, '#b18cff']].map(([x, y, c]) => <circle key={x} cx={x} cy={y} r="8.500" fill={c as string} stroke="#fff" strokeWidth="3" />)}
      <rect x="42" y="118" width="116" height="24" rx="6" fill="#e59a00" /><Numero y={137} s={20} c="#fff">5 × 90</Numero>
    </>
  ) },
  'cinco-limpos': { metal: 'prisma', forma: 'petala', fundo: '#0e6b57', arte: () => (
    <>
      <ellipse cx="100" cy="166" rx="80" ry="24" fill="#0a5040" />{[[40, 84, 9], [62, 52, 12], [100, 40, 15], [138, 52, 12], [160, 84, 9]].map(([x, y, r]) => <Estrela key={x} x={x} y={y} r={r} c="#ffe07a" />)}
      <g transform="rotate(24 100 110)"><rect x="95" y="44" width="10" height="72" rx="5" fill="#e8b27a" /><path d="M78 114H122L132 164Q100 174 68 164Z" fill="#ffc23f" /><path d="M84 124L78 164M100 124V168M116 124L122 164" stroke="#d98d12" strokeWidth="4" strokeLinecap="round" /><rect x="76" y="108" width="48" height="13" rx="5" fill="#e4503c" /></g>
      <Brilho x={52} y={134} r={12} /><Brilho x={152} y={122} r={10} />
    </>
  ) },
  'tres-limpos': { metal: 'ouro', forma: 'hexagono', fundo: '#1f3c93', arte: () => (
    <>
      <path d="M22 142Q100 98 178 142V200H22Z" fill="#17306f" />
      <Estrela x={54} y={104} r={25} c="#ff9d3c" giro={-0.22} /><Estrela x={146} y={104} r={25} c="#ff9d3c" giro={0.22} /><Estrela x={100} y={84} r={42} c="#ffd54a" />
      <path d="M100 42V84L60 71Z M100 84L140 71L112 68Z" fill="#fff" opacity=".35" />
      {[66, 100, 134].map((x, i) => <g key={x}><circle cx={x} cy={i === 1 ? 150 : 140} r="12" fill="#fff" /><Visto x={x} y={i === 1 ? 150 : 140} s={0.85} c="#1f3c93" /></g>)}
    </>
  ) },
  subida: { metal: 'bronze', forma: 'escudo', fundo: '#38236f', arte: () => (
    <>
      {[[34, 138], [62, 122], [90, 104], [118, 84], [146, 62]].map(([x, y], i) => <rect key={x} x={x} y={y} width="24" height="140" rx="5" fill={['#543a99', '#6146ad', '#7055c4', '#8168da', '#947df0'][i]} />)}
      <g transform="translate(-14 -14) rotate(45 110 78)">
        <path d="M100 120q10 34 10 40q0 -6 10 -40Z" fill="#ffd042" /><path d="M94 96L80 118L96 116ZM126 96L140 118L124 116Z" fill="#c9302c" />
        <path d="M110 26C130 46 130 84 124 116H96C90 84 90 46 110 26Z" fill="#fff6ea" /><path d="M110 26C118 34 123 45 125.500 56H94.500C97 45 102 34 110 26Z" fill="#ff5b45" /><circle cx="110" cy="76" r="10" fill="#38236f" /><circle cx="110" cy="76" r="6" fill="#7fd6ff" />
      </g>
      <Brilho x={48} y={62} r={9} /><circle cx="160" cy="38" r="3" fill="#fff" /><circle cx="70" cy="42" r="3" fill="#fff" />
    </>
  ) },
  'dez-dias': { metal: 'bronze', forma: 'hexagono', fundo: '#12508f', arte: () => (
    <>
      {rot(10, (i, a) => <circle key={i} cx="100" cy="34" r="7.500" fill="#7cc4ff" transform={`rotate(${a} 100 100)`} />)}
      <path d="M112 44L66 108H94L84 156L136 88H106Z" fill="#0b3563" transform="translate(4 6)" /><path d="M112 44L66 108H94L84 156L136 88H106Z" fill="#ffd23f" stroke="#ffd23f" strokeWidth="6" strokeLinejoin="round" /><path d="M112 44L66 108H94L102 88Z" fill="#fff0ae" />
    </>
  ) },
  'trinta-dias': { metal: 'ouro', forma: 'octogono', fundo: '#e4572e', arte: () => (
    <>
      {rot(30, (i, a) => <rect key={i} x="96.800" y={i % 2 ? 26 : 20} width="6.400" height={i % 2 ? 26 : 32} rx="3.200" fill={i % 2 ? '#ffc043' : '#ffe082'} transform={`rotate(${a} 100 100)`} />)}
      <circle cx="100" cy="100" r="43" fill="#ffcf3f" /><path d={arco(100, 100, 35, 185, 275)} stroke="#fff3bf" strokeWidth="6" fill="none" strokeLinecap="round" /><Numero y={117} s={46} c="#7a2509">30</Numero>
    </>
  ) },
  'dez-materias': { metal: 'prata', forma: 'quadrada', fundo: '#f2c078', arte: () => (
    <>
      <ellipse cx="100" cy="163" rx="62" ry="7" fill="#a5692a" opacity=".5" />
      {[['#1d3557', 92, 0], ['#e63946', 82, 5], ['#2a9d8f', 88, -4], ['#f4a261', 76, 3], ['#6a4c93', 84, -6], ['#1982c4', 74, 4], ['#d62839', 80, -2], ['#2b9348', 70, 6], ['#3d348b', 76, -5], ['#ff7f51', 66, 2]].map(([c, w, dx], i) => {
        const y = 150 - i * 12, x = 100 - (w as number) / 2 + (dx as number);
        return <g key={i}><rect x={x} y={y} width={w as number} height="11" rx="2.500" fill={c as string} /><rect x={i % 2 ? x : x + (w as number) - 11} y={y + 2.2} width="11" height="6.600" fill="#fffaf0" /><path d={`M${x + (i % 2 ? 20 : 8)} ${y + 5.500}h${(w as number) * 0.4}`} stroke="#fff" strokeWidth="2" opacity=".5" /></g>;
      })}
    </>
  ) },
  'vinte-cinco': { metal: 'ouro', forma: 'redonda', fundo: '#3a2116', arte: () => (
    <>
      {[[8, 34, 72, 42], [9, 78, 116, 30], [8, 122, 160, 42]].map(([n, topo, base, x0], fila) => (
        <g key={fila}>{Array.from({ length: n }, (_, i) => { const h = 27 + ((i * 7 + fila * 5) % 4) * 3; return <g key={i}><rect x={x0 + i * 15} y={base - h} width="13" height={h} rx="2" fill={['#e76f51', '#2a9d8f', '#e9c46a', '#5fa8d3', '#c77dff', '#f28482', '#84a98c'][(i * 3 + fila * 2) % 7]} /><path d={`M${x0 + i * 15 + 3} ${base - h + 7}h7M${x0 + i * 15 + 3} ${base - 6}h7`} stroke="#fff" strokeWidth="2" opacity=".55" /></g>; })}
          <rect x="14" y={base} width="172" height="7" fill="#a86b3c" /><path d={`M14 ${topo}h0`} /></g>
      ))}
    </>
  ) },
  metade: { metal: 'prata', forma: 'redonda', fundo: '#17204d', arte: () => (
    <>
      <path d="M0 0H100V200H0Z" fill="#57b8e8" />
      <path d="M100 48A52 52 0 0 0 100 152Z" fill="#ffd23f" />{[112.5, 135, 157.5, 180, 202.5, 225, 247.5].map((g) => <path key={g} d="M160 100h15" stroke="#ffd23f" strokeWidth="8" strokeLinecap="round" transform={`rotate(${g} 100 100)`} />)}
      <path d="M100 48A52 52 0 0 1 100 152Z" fill="#e8ebfa" /><circle cx="118" cy="82" r="8" fill="#bcc3e6" /><circle cx="132" cy="106" r="6" fill="#bcc3e6" /><circle cx="112" cy="126" r="9" fill="#bcc3e6" />
      <Brilho x={156} y={56} r={9} /><Brilho x={168} y={112} r={7} /><Brilho x={142} y={160} r={8} /><path d="M34 60h22M28 146h26" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".8" />
    </>
  ) },
  reta: { metal: 'prisma', forma: 'escudo', fundo: '#0c7c78', arte: () => (
    <>
      {rot(14, (i, a) => <path key={i} d="M100 92L93 -20H107Z" fill="#1b9690" transform={`rotate(${a} 100 92)`} />)}
      {Array.from({ length: 40 }, (_, i) => <rect key={i} x={(i % 10) * 20} y={132 + Math.floor(i / 10) * 17} width="20" height="17" fill={(i + Math.floor(i / 10)) % 2 ? '#14213d' : '#fff'} />)}
      <path d="M66 84V112C66 126 134 126 134 112V84Z" fill="#22315c" /><path d="M100 48L164 76L100 104L36 76Z" fill="#14213d" stroke="#14213d" strokeWidth="5" strokeLinejoin="round" /><path d="M100 48L164 76L100 104Z" fill="#2c3e73" />
      <path d="M100 76L150 88V112" fill="none" stroke="#ffcf3f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M143 112h14l3 18h-20Z" fill="#ffcf3f" />
    </>
  ) },
  album: { metal: 'prisma', forma: 'petala', fundo: '#d43d7d', arte: () => (
    <>
      {([[-20, '#49c5b6', 62], [18, '#7b5cff', 138], [-2, '#ffd23f', 100]] as const).map(([a, c, x], i) => (
        <g key={x} transform={`rotate(${a} ${x} 104)`}><rect x={x - 31} y={i === 2 ? 60 : 66} width="62" height="80" rx="11" fill="#fff" /><rect x={x - 25} y={i === 2 ? 66 : 72} width="50" height="68" rx="7" fill={c} /></g>
      ))}
      <path d="M82 92q6 -8 12 0M106 92q6 -8 12 0" stroke="#3b1d07" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M82 104H118C118 126 82 126 82 104Z" fill="#3b1d07" /><path d="M90 116q10 -8 20 0q-10 8 -20 0Z" fill="#ff5b5b" /><path d="M76 96q-6 9 0 12q6 -3 0 -12ZM124 96q-6 9 0 12q6 -3 0 -12Z" fill="#4db8ff" />
    </>
  ) },
};

export const metalDe = (id: string): Metal => DESENHOS[id]?.metal ?? 'bronze';
export const fundoDe = (id: string) => DESENHOS[id]?.fundo ?? '#444';
const RARIDADE: Metal[] = ['prisma', 'ouro', 'prata', 'bronze'];
export const raridade = (id: string) => RARIDADE.indexOf(metalDe(id));

const face = 'translate(100 100) scale(.84) translate(-100 -100)';

/** A frente. `apagada` é a medalha que ainda falta: a mesma peça, sem metal e sem cor (`opaca` tampa o que está atrás, para a cerimônia). */
export function Medalha({ id, className, apagada, brilha }: { id: string; className?: string; apagada?: boolean | 'opaca'; brilha?: boolean }) {
  const u = useId().replace(/:/g, '');
  const d = DESENHOS[id];
  if (!d) return null;
  const p = CONTORNOS[d.forma], [claro, meio, escuro, lado] = METAIS[d.metal].cor;
  return (
    <svg viewBox="0 0 200 206" className={className} style={apagada === 'opaca' ? { filter: 'grayscale(1) brightness(.4)' } : apagada ? { filter: 'grayscale(1) contrast(.6)', opacity: 0.42 } : undefined} aria-hidden>
      <defs>
        <linearGradient id={`m${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={claro} /><stop offset=".32" stopColor={meio} /><stop offset=".5" stopColor={claro} /><stop offset=".68" stopColor={meio} /><stop offset="1" stopColor={escuro} /></linearGradient>
        <clipPath id={`c${u}`}><path d={p} transform={face} /></clipPath>
      </defs>
      <g strokeLinejoin="round">
        <path d={p} transform="translate(0 7)" fill={lado} stroke={lado} strokeWidth="6" />
        <path d={p} fill={`url(#m${u})`} stroke={`url(#m${u})`} strokeWidth="6" />
        <path d={p} transform="translate(100 100) scale(.9) translate(-100 -100)" fill="none" stroke={escuro} strokeWidth="2.500" opacity=".55" />
      </g>
      <g clipPath={`url(#c${u})`}>
        <rect width="200" height="206" fill={d.fundo} />
        <g transform="translate(100 100) scale(.9) translate(-100 -100)">{d.arte()}</g>
        {/* Sombra da borda no esmalte e o reflexo do alto */}
        <path d={p} transform={face} fill="none" stroke="#000" strokeWidth="9" opacity=".22" /><path d={p} transform={`translate(0 5) ${face}`} fill="none" stroke="#fff" strokeWidth="3" opacity=".22" />
        <ellipse cx="74" cy="34" rx="84" ry="44" fill="#fff" opacity=".12" transform="rotate(-24 74 34)" />
        {!apagada && <rect x="-90" y="-20" width="46" height="250" fill="#fff" opacity=".34" className={brilha ? 'reflexo reflexo-solto' : 'reflexo'} />}
      </g>
    </svg>
  );
}

/** O verso, em metal liso: quem ganhou, o quê e quando. */
export function Verso({ id, nome, quem, onde, className }: { id: string; nome: string; quem: string; onde?: string; className?: string }) {
  const u = useId().replace(/:/g, '');
  const d = DESENHOS[id];
  if (!d) return null;
  const p = CONTORNOS[d.forma], [claro, meio, escuro, lado] = METAIS[d.metal].cor;
  return (
    <span className={`relative block [container-type:inline-size] ${className ?? ''}`}>
      <svg viewBox="0 0 200 206" className="block w-full" aria-hidden>
        <defs><linearGradient id={`v${u}`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor={claro} /><stop offset=".45" stopColor={meio} /><stop offset=".6" stopColor={claro} /><stop offset="1" stopColor={escuro} /></linearGradient></defs>
        <g strokeLinejoin="round"><path d={p} transform="translate(0 7)" fill={lado} stroke={lado} strokeWidth="6" /><path d={p} fill={`url(#v${u})`} stroke={`url(#v${u})`} strokeWidth="6" />
          <path d={p} transform={face} fill={meio} opacity=".5" /><path d={p} transform={face} fill="none" stroke={escuro} strokeWidth="2" opacity=".6" /></g>
      </svg>
      <span className="absolute inset-[20%] flex flex-col items-center justify-center gap-[.35em] text-center leading-[1.15] font-semibold" style={{ color: lado, fontSize: '4.2cqw' }}>
        <span className="text-[1.35em] font-bold tracking-tight text-balance">{nome}</span><span className="text-balance">{quem}</span>{onde && <span className="text-[.82em] text-balance opacity-80">{onde}</span>}
      </span>
    </span>
  );
}
