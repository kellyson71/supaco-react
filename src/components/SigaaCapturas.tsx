// Capturas de verdade do navegador, com um holofote no lugar em que a pessoa deve clicar. As imagens ficam em public/capturas
// (1180 px de largura) e os lugares são dados em pixels delas. O aluno e as turmas do portal são inventados.
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import type { SigaaId } from '../lib/instituicao';
import { cx, Icon } from './ui';
import { Cursor } from './SigaaDesenhos';

export const NOME = 'Levar ao Supaco';
type Area = { x: number; y: number; w: number; h: number };
const LARGURA = 1180;

/** `foco` recorta a imagem para o que interessa ficar legível; `alvo` é o que o holofote ilumina. */
function Captura({ src, alt, altura, foco = { x: 0, y: 0, w: LARGURA, h: altura }, alvo, dica, clique = true, children }: { src: string; alt: string; altura: number; foco?: Area; alvo?: Area; dica?: string; clique?: boolean; children?: ReactNode }) {
  const px = (v: number) => `${(v / LARGURA) * 100}%`, py = (v: number) => `${(v / altura) * 100}%`;
  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-[#d3e3fd] shadow-[0_18px_48px_rgb(0_0_0/0.35)] ring-1 ring-black/15" style={{ aspectRatio: `${foco.w} / ${foco.h}` }}>
      <div className="absolute" style={{ width: `${(LARGURA / foco.w) * 100}%`, aspectRatio: `${LARGURA} / ${altura}`, left: `${(-foco.x / foco.w) * 100}%`, top: `${(-foco.y / foco.h) * 100}%` }}>
        <img src={src} alt={alt} width={LARGURA} height={altura} draggable={false} className="absolute inset-0 size-full max-w-none select-none" />
        {children}
        {alvo && (
          <span aria-hidden className="absolute" style={{ left: px(alvo.x), top: py(alvo.y), width: px(alvo.w), height: py(alvo.h) }}>
            <m.span className="absolute inset-0 rounded-lg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.5 }} style={{ boxShadow: '0 0 0 3px #1b6b3a, 0 0 0 2000px rgb(0 0 0 / 0.5)' }} />
            <m.span className="absolute inset-0 rounded-lg border-[3px] border-[#b7f397]" animate={{ scale: [1, 1.12, 1], opacity: [1, 0.5, 1] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
            {clique && <m.span className="absolute top-[70%] left-[62%]" initial={{ x: 90, y: 90, opacity: 0 }} animate={{ x: [90, 0, 0, 0, 0], y: [90, 0, 0, 0, 0], opacity: [0, 1, 1, 1, 1], scale: [1, 1, 0.8, 1, 1] }} transition={{ delay: 0.7, duration: 2.6, times: [0, 0.35, 0.45, 0.55, 1], repeat: Infinity, repeatDelay: 1.2 }}><Cursor /></m.span>}
            {dica && <span className={cx('absolute top-[calc(100%+12px)] rounded-xl bg-[#1b6b3a] px-3 py-1.5 text-[15px] leading-5 font-semibold whitespace-nowrap text-white', alvo.x > LARGURA / 2 ? 'right-0' : 'left-0', clique && (alvo.x > LARGURA / 2 ? 'mr-10' : 'ml-[calc(62%+38px)]'))}>{dica}</span>}
          </span>
        )}
      </div>
    </div>
  );
}

/** Capturas numeradas, para um passo que tem duas telas. */
export const Tela = ({ n, titulo, children }: { n?: number; titulo: string; children: ReactNode }) => (
  <figure className="w-full">
    <figcaption className="mb-3 flex items-center gap-3 text-lg leading-6 font-semibold">{n && <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-base text-on-primary">{n}</span>}{titulo}</figcaption>
    {children}
  </figure>
);

const BARRA = { x: 6, y: 85, w: 1168, h: 29 };
/** A barra escondida: onde ela aparece depois do atalho. */
export const OndeFicaABarra = () => (
  <Captura src="/capturas/barra.webp" altura={300} foco={{ x: 0, y: 0, w: 480, h: 270 }} alvo={{ ...BARRA, w: 460 }} clique={false} dica="Ela aparece aqui, embaixo do endereço" alt="Navegador com a barra de favoritos embaixo do endereço" />
);

/** O tempo do gesto de arrastar, igual na captura e na página (Sigaa.tsx), para os dois andarem juntos. */
export const GESTO = { duration: 4.6, times: [0, 0.14, 0.2, 0.56, 0.64, 0.94, 1], repeat: Infinity, ease: 'easeInOut' as const };

/** O botão sai da página e cai na barra. A imagem muda para a barra já com ele no fim. */
export function ArrastarBotao() {
  const t = GESTO;
  return (
    <Captura src="/capturas/barra.webp" altura={300} foco={{ x: 0, y: 0, w: 480, h: 290 }} alt="O botão Levar ao Supaco sendo arrastado da página até a barra de favoritos">
      <m.img src="/capturas/barra-pronta.webp" alt="" draggable={false} className="absolute inset-0 size-full max-w-none" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0, 0, 1, 1, 0] }} transition={t} />
      <m.span aria-hidden className="absolute rounded-lg border-[3px] border-dashed border-[#1b6b3a]" style={{ left: '0.7%', top: '27.500%', width: '14%', height: '10.500%' }} animate={{ opacity: [0, 0, 1, 1, 0, 0, 0] }} transition={t} />
      <m.span aria-hidden className="absolute inline-flex items-center gap-1.5 rounded-full bg-[#1b6b3a] px-4 py-2 text-[15px] font-semibold whitespace-nowrap text-white shadow-[0_10px_24px_rgb(0_0_0/0.4)]" initial={{ left: '20%', top: '70%' }}
        animate={{ left: ['20%', '20%', '20%', '1%', '1%', '1%', '20%'], top: ['70%', '70%', '68%', '26.500%', '26.500%', '26.500%', '70%'], opacity: [1, 1, 1, 1, 0, 0, 1], scale: [1, 1, 1.06, 0.9, 0.9, 1, 1] }} transition={t}><Icon name="bookmark_add" size={18} fill />{NOME}</m.span>
      <m.span aria-hidden className="absolute" initial={{ left: '40%', top: '92%' }} animate={{ left: ['40%', '29%', '29%', '8%', '8%', '14%', '40%'], top: ['92%', '78%', '76%', '36%', '36%', '60%', '92%'], scale: [1, 1, 0.86, 0.86, 1, 1, 1] }} transition={t}><Cursor /></m.span>
    </Captura>
  );
}

const ALVO_ENTRAR: Record<SigaaId, Area> = { ufrn: { x: 432, y: 218, w: 300, h: 326 }, ufersa: { x: 642, y: 280, w: 362, h: 252 } };
const FOCO_ENTRAR: Record<SigaaId, Area> = { ufrn: { x: 0, y: 0, w: 1040, h: 580 }, ufersa: { x: 0, y: 0, w: 1040, h: 580 } };
export const TelaDeEntrar = ({ fonte, sigla }: { fonte: SigaaId; sigla: string }) => (
  <Captura src={`/capturas/entrar-${fonte}.webp`} altura={636} foco={FOCO_ENTRAR[fonte]} alvo={ALVO_ENTRAR[fonte]} clique={false} alt={`Tela de entrar da ${sigla}, com usuário e senha`} />
);
export const TelaDoPortal = ({ fonte, sigla }: { fonte: SigaaId; sigla: string }) => (
  <Captura src={`/capturas/portal-${fonte}.webp`} altura={440} foco={{ x: 0, y: 0, w: 560, h: 270 }} alvo={{ x: 10, y: 84, w: 154, h: 30 }} dica="Clique aqui" alt={`Portal do aluno da ${sigla} aberto, com o botão ${NOME} na barra de favoritos`} />
);
/** A página de extensões do navegador: ligar a chave (0) e carregar a pasta (1). */
export const TelaDeExtensoes = ({ passo }: { passo: 0 | 1 }) => (
  <Captura src={`/capturas/extensoes-${passo}.webp`} altura={320} foco={passo ? { x: 0, y: 0, w: 700, h: 300 } : { x: 480, y: 0, w: 700, h: 300 }} alvo={passo ? { x: 18, y: 148, w: 208, h: 46 } : { x: 976, y: 100, w: 196, h: 32 }} dica={passo ? 'Clique e escolha a pasta' : 'Ligue esta chave'}
    alt={passo ? 'Página de extensões com o botão Carregar sem compactação' : 'Página de extensões com a chave Modo do desenvolvedor no canto de cima'} />
);

/** Em que aba a pessoa está e em qual ela deve fazer o passo. */
export function Abas({ abas, alvo }: { abas: string[]; alvo: number }) {
  return (
    <div className="inline-flex max-w-full items-end gap-1 self-start rounded-t-2xl border-b-4 border-primary px-1 pt-1" role="img" aria-label={alvo === 0 ? `Faça isto nesta aba: ${abas[0]}` : `Faça isto na aba ${abas[alvo]}`}>
      {abas.map((nome, i) => (
        <span key={nome} className={cx('flex min-w-0 items-center gap-2 rounded-t-xl px-4 py-2 text-[15px] leading-5', i === alvo ? 'bg-primary font-semibold text-on-primary' : 'bg-on-primary-container/12')}>
          <Icon name={i === alvo ? 'arrow_downward' : 'computer'} size={18} /><span className="truncate">{nome}</span>{i === alvo && <span className="font-normal whitespace-nowrap max-sm:hidden">{alvo === 0 ? 'você está aqui' : 'faça nesta aba'}</span>}
        </span>
      ))}
    </div>
  );
}
