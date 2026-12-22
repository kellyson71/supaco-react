// Entrada de quem usa o SIGAA. Sem instalar nada: a pessoa guarda um favorito, entra no site da própria universidade e clica nele.
// Quem tem a extensão (extensao/) pula o favorito, e os dados se atualizam sozinhos.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { instituicaoDe, UNIVERSIDADES, type SigaaId } from '../lib/instituicao';
import { abrirLogin, abrirSigaa, aoEntrar, enderecoDoFavorito, extensao, ouvirFavorito, SigaaError, type Passo } from '../lib/sigaa/ponte';
import { conectar, faltamAnteriores, receber } from '../lib/sigaa/fonte';
import { compartilharLink } from '../lib/compartilhar';
import { SITE_URL } from '../lib/seo';
import { refreshAll } from '../lib/store';
import { navigate } from '../lib/router';
import { titulo } from '../lib/sigaa/leitura';
import { Button, cx, Icon } from '../components/ui';
import { AntesDepois, ArrastarBotao, EntrarEClicar, MateriasChegando, NOME } from '../components/SigaaDesenhos';
import SigaaEstrutura from '../components/SigaaEstrutura';
import { PublicFooter, PublicHeader, Wrap } from '../components/Public';

type Fase = 'guardar' | 'entrar' | 'esperando' | 'lendo';
/** No celular não dá para usar o favorito nem a extensão: a pessoa manda o link para o computador. */
const noCelular = matchMedia('(pointer: coarse)').matches && innerWidth < 900;
const TECLAS = [/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl', 'Shift', 'B'];
const ESCOLHA = 'supaco:universidade';
const CODIGO = 'https://github.com/kellyson71/supaco-react/tree/main/extensao';

export function Sigaa() {
  const [fonte, setFonte] = useState<SigaaId | null>(() => UNIVERSIDADES.find((u) => u.id === localStorage.getItem(ESCOLHA))?.id as SigaaId ?? null);
  const [comExtensao, setComExtensao] = useState(false);
  const [fase, setFase] = useState<Fase>('guardar');
  const [passo, setPasso] = useState<Passo | null>(null);
  const [lidas, setLidas] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [ilegivel, setIlegivel] = useState(false);
  const uni = fonte && instituicaoDe(fonte);
  const atual = useRef(fonte);
  useEffect(() => { atual.current = fonte; }, [fonte]);

  const escolher = (id: SigaaId) => { localStorage.setItem(ESCOLHA, id); setFonte(id); };
  const porcento = passo ? Math.round((passo.feito / passo.total) * 100) : 0;
  const andou = (p: Passo | null) => {
    setPasso(p);
    // O primeiro passo é o portal e o último não tem nome: só o meio são matérias
    setLidas((l) => (!p ? [] : p.feito > 1 && p.nome ? [...l, titulo(p.nome)] : l));
  };
  const pronto = () => { const volta = sessionStorage.getItem('supaco:volta') ?? '/'; sessionStorage.removeItem('supaco:volta'); void refreshAll(); navigate(volta, true); };
  const falhou = (e: unknown) => {
    setFase('entrar'); setPasso(null); setErro((e as Error).message); setIlegivel(e instanceof SigaaError && e.motivo === 'formato');
  };

  useEffect(() => {
    let vivo = true;
    const olhar = () => extensao().then((v) => { if (vivo) setComExtensao(v); });
    void olhar();
    window.addEventListener('focus', olhar);
    const parar = [
      aoEntrar((entrou) => { if (entrou) void lerPelaExtensao(); else setFase('entrar'); }),
      ouvirFavorito({
        comecou: (id) => { escolher(id); setErro(''); andou(null); setFase('lendo'); return { anteriores: faltamAnteriores() }; },
        passo: andou,
        paginas: (p, id) => { try { receber(p, id); pronto(); } catch (e) { falhou(e); } },
        falhou,
      }),
    ];
    return () => { vivo = false; window.removeEventListener('focus', olhar); parar.forEach((f) => f()); };
  }, []);

  const lerPelaExtensao = async () => {
    setErro(''); andou(null); setFase('lendo');
    try { await conectar(atual.current!, andou); pronto(); } catch (e) {
      // Sem sessão não é erro: é a hora de entrar no SIGAA
      if (!(e instanceof SigaaError) || e.motivo !== 'login') return falhou(e);
      setFase('esperando');
      try { await abrirLogin(atual.current!); } catch { falhou(new Error('A extensão não conseguiu abrir o SIGAA. Recarregue esta página e tente de novo.')); }
    }
  };
  const abrir = () => { setErro(''); setFase('esperando'); if (!abrirSigaa(fonte!)) falhou(new Error('O navegador bloqueou a aba do SIGAA. Permita pop-ups para o Supaco e tente de novo.')); };

  const etapa = !uni ? 1 : fase === 'lendo' ? 4 : comExtensao || fase !== 'guardar' ? 3 : 2;
  const voltar = (n: number) => { setErro(''); if (n === 1) setFonte(null); setFase('guardar'); };
  const passos = [{ n: 1, nome: uni?.sigla ?? 'Universidade' }, ...(comExtensao ? [] : [{ n: 2, nome: 'Favoritos' }]), { n: 3, nome: 'SIGAA' }];
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-surface">
      <PublicHeader current="/sigaa" />
      <main className="flex-1">
        <Wrap className="pt-4 pb-14 lg:pt-8">
          {!noCelular && <Trilho passos={passos} etapa={etapa} voltar={fase === 'lendo' ? undefined : voltar} />}
          <section aria-live="polite" className="mt-5 overflow-hidden rounded-[36px] bg-primary-container text-on-primary-container">
            <m.div key={noCelular ? 'celular' : etapa} initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
              className="flex min-h-[520px] flex-col items-center gap-10 p-6 sm:p-10 lg:flex-row lg:justify-between lg:gap-8 lg:p-14">
              {noCelular ? <><Lado titulo="Seu SIGAA, no Supaco."><NoComputador /></Lado><AntesDepois /></>
                : etapa === 1 ? <>
                  <Lado titulo="Onde você estuda?">
                    <div className="grid grid-cols-2 gap-3">
                      {UNIVERSIDADES.map((u) => <button key={u.id} type="button" onClick={() => escolher(u.id as SigaaId)} className="state h-28 rounded-[28px] bg-primary text-[28px] font-bold tracking-tight text-on-primary transition-[border-radius] duration-200 active:rounded-[48px] sm:text-[34px]">{u.sigla}</button>)}
                    </div>
                  </Lado><AntesDepois /></>
                : etapa === 2 ? <><Lado titulo="Arraste o botão para os favoritos"><Guardar onGuardou={() => setFase('entrar')} /></Lado><ArrastarBotao /></>
                : etapa === 3 ? <>
                  <Lado titulo={comExtensao ? `Entre no SIGAA da ${uni!.sigla}` : 'Entre e clique no botão'}>
                    {comExtensao ? <Button size="lg" icon="login" onClick={lerPelaExtensao}>{fase === 'esperando' ? 'Já entrei' : 'Conectar o SIGAA'}</Button>
                      : <Button size="lg" icon="open_in_new" onClick={abrir}>{fase === 'esperando' ? 'Abrir de novo' : `Abrir o SIGAA da ${uni!.sigla}`}</Button>}
                    {fase === 'esperando' && <p className="flex items-center gap-3 font-medium"><Spinner />{comExtensao ? 'Esperando você entrar na outra aba' : 'Esperando você clicar no botão'}</p>}
                    {erro && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-error-container px-4 py-3 font-medium text-on-error-container"><Icon name="error" size={22} fill />{erro}</p>}
                    {ilegivel && <div className="text-on-surface"><SigaaEstrutura /></div>}
                  </Lado><EntrarEClicar sigla={uni!.sigla} site={uni!.site.slice(8)} semFavorito={comExtensao} /></>
                : <>
                  <Lado titulo="Lendo suas matérias">
                    <p className="num text-[120px] xl:text-[160px]" role="progressbar" aria-label="Leitura do SIGAA" aria-valuenow={porcento}>{porcento}<span className="text-[0.45em]">%</span></p>
                    <p className="font-medium">Deixe as duas abas abertas.</p>
                  </Lado><MateriasChegando lidas={lidas} faltam={passo ? passo.total - 2 - lidas.length : 6} /></>}
            </m.div>
          </section>

          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            <Garantia icon="lock">Sua senha fica só com a {uni?.sigla ?? 'universidade'}</Garantia>
            <Garantia icon="visibility">Só lê, nunca muda nada no SIGAA</Garantia>
            <Garantia icon="computer">Suas notas ficam {noCelular ? 'no seu' : 'neste'} computador</Garantia>
          </ul>
          <div className="mt-6 grid items-start gap-x-6 sm:grid-cols-2">
            <Mais titulo="O que o Supaco lê?">
              <ul className="list-disc space-y-1 pl-5">
                <li>Portal do aluno: nome, matrícula, curso e turmas</li>
                <li>Boletim e turmas dos semestres anteriores</li>
                <li>Em cada turma: notas, frequência, avaliações, tarefas, assuntos das aulas e professores</li>
              </ul>
              <p className="mt-3">Nada disso passa pelo nosso servidor, e tudo é apagado quando você sai da conta. <a href={CODIGO} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">O código é aberto</a> para quem quiser conferir.</p>
            </Mais>
            {!noCelular && !comExtensao && <Extensao />}
          </div>
        </Wrap>
      </main>
      <PublicFooter />
    </div>
  );
}

function Trilho({ passos, etapa, voltar }: { passos: { n: number; nome: string }[]; etapa: number; voltar?: (n: number) => void }) {
  return (
    <ol className="flex items-center gap-2">
      {passos.map(({ n, nome }, i) => {
        const feito = n < etapa, aqui = n === etapa;
        const dentro = <>{feito ? <Icon name="check_circle" size={26} fill className="text-primary" /> : <span className={cx('grid size-[26px] place-items-center rounded-full text-sm font-bold', aqui ? 'bg-primary text-on-primary' : 'bg-surface-container-highest')}>{i + 1}</span>}<span className={cx(!aqui && 'max-sm:sr-only')}>{nome}</span></>;
        const cls = cx('flex h-11 items-center gap-2.5 rounded-full pr-4 pl-2.5 font-medium', aqui ? 'text-on-surface' : 'text-on-surface-variant');
        return <li key={n} aria-current={aqui ? 'step' : undefined} className="flex items-center gap-2 not-last:flex-1 sm:not-last:flex-none">{feito && voltar ? <button type="button" onClick={() => voltar(n)} aria-label={`Voltar para ${nome}`} className={cx('state', cls)}>{dentro}</button> : <span className={cls}>{dentro}</span>}{i < passos.length - 1 && <i aria-hidden className={cx('h-1 flex-1 rounded-full sm:w-16 sm:flex-none', feito ? 'bg-primary' : 'bg-surface-container-highest')} />}</li>;
      })}
    </ol>
  );
}

const Lado = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="flex w-full max-w-[460px] flex-col gap-7 lg:min-w-0 lg:flex-1">
    <h1 className="text-[40px] leading-[1.04] font-semibold tracking-[-0.03em] text-balance sm:text-[52px] xl:text-[60px]">{titulo}</h1>
    {children}
  </div>
);

/** O favorito em si: um link com o código dentro. O React recusa href="javascript:", por isso ele entra pela ref. */
function Guardar({ onGuardou }: { onGuardou: () => void }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [dica, setDica] = useState('');
  useEffect(() => { link.current?.setAttribute('href', enderecoDoFavorito()); }, []);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(enderecoDoFavorito()); setDica(`Copiado. Crie um favorito com o nome “${NOME}” e cole no lugar do endereço.`); } catch { setDica('O navegador não deixou copiar. Tente arrastar o botão.'); }
  };
  return <>
    <div className="flex items-center gap-4">
      <a ref={link} draggable onDragEnd={(e) => { if (e.dataTransfer.dropEffect !== 'none') onGuardou(); }} onClick={(e) => { e.preventDefault(); setDica('Aqui ele não faz nada: arraste até o topo do navegador.'); }}
        className="inline-flex h-16 cursor-grab items-center gap-2.5 rounded-full bg-primary px-7 text-xl font-semibold whitespace-nowrap text-on-primary shadow-[0_10px_28px_rgb(0_0_0/0.35)] active:cursor-grabbing"><Icon name="bookmark_add" size={26} fill />{NOME}</a>
      <Icon name="arrow_upward" size={36} className="animate-bounce" />
    </div>
    <p className="flex flex-wrap items-center gap-1.5 text-[15px]">Não vê a barra? Aperte {TECLAS.map((t) => <kbd key={t} className="grid h-9 min-w-9 place-items-center rounded-lg border-b-[3px] border-outline bg-surface-container-highest px-2.5 font-sans text-sm font-semibold text-on-surface">{t}</kbd>)}</p>
    <p role="status" className="font-medium empty:hidden">{dica}</p>
    <div className="flex flex-wrap gap-2"><Button variant="tonal" icon="check" onClick={onGuardou}>Já está lá</Button><Button variant="text" onClick={() => void copiar()}>Não consigo arrastar</Button></div>
  </>;
}

const Mais = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <details className="group rounded-2xl px-2 py-3 text-[15px] leading-6 text-on-surface-variant">
    <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">{titulo}<Icon name="expand_more" size={22} className="transition-transform group-open:rotate-180" /></summary>
    <div className="mt-3">{children}</div>
  </details>
);

/** Para quem prefere que os dados se atualizem sozinhos. */
const Extensao = () => (
  <Mais titulo="Prefiro uma extensão que atualiza sozinha">
    <p>Ela ainda não está na loja. No Chrome, Edge, Brave ou Opera:</p>
    <ol className="mt-2 list-decimal space-y-1 pl-5">
      <li>Baixe o arquivo e extraia a pasta.</li>
      <li>Abra <b className="font-semibold">chrome://extensions</b> e ligue o “Modo do desenvolvedor”.</li>
      <li>Clique em “Carregar sem compactação” e escolha a pasta.</li>
      <li>Volte aqui e recarregue a página.</li>
    </ol>
    <div className="mt-4"><Button size="sm" variant="tonal" href="/extensao/supaco-sigaa.zip" icon="download">Baixar a extensão</Button></div>
  </Mais>
);

function NoComputador() {
  const [copiado, setCopiado] = useState(false);
  const mandar = async () => { if (await compartilharLink(`${SITE_URL}/sigaa`, 'Abrir no computador:') === 'copiado') setCopiado(true); };
  return <>
    <p className="flex items-center gap-3 text-lg font-medium"><Icon name="computer" size={30} />Por enquanto, só conecta pelo computador.</p>
    <Button size="lg" icon={copiado ? 'check' : 'link'} onClick={() => void mandar()}>{copiado ? 'Link copiado' : 'Mandar o link para mim'}</Button>
  </>;
}

/** Bolinha girando, enquanto espera a outra aba. */
const Spinner = () => <i aria-hidden className="size-5 animate-spin rounded-full border-[3px] border-current border-t-transparent" />;

const Garantia = ({ icon, children }: { icon: string; children: ReactNode }) => (
  <li className="flex items-center gap-4 rounded-2xl bg-surface-container px-5 py-4 text-[17px] leading-6 font-medium"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name={icon} size={24} fill /></span><p>{children}</p></li>
);
