// Entrada de quem usa o SIGAA. Dois jeitos: o favorito, um botão que a pessoa guarda no navegador e clica dentro do SIGAA,
// e a extensão (extensao/), que dá mais trabalho uma vez e depois atualiza os dados sozinha.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { instituicaoDe, UNIVERSIDADES, type SigaaId } from '../lib/instituicao';
import { abrirLogin, abrirSigaa, aoEntrar, enderecoDoFavorito, extensao, ouvirFavorito, SigaaError, type Passo } from '../lib/sigaa/ponte';
import { conectar, pedidoDoFavorito, receber } from '../lib/sigaa/fonte';
import { aceitaExtensao, navegador, noAppInstalado, NOMES, paginaDeExtensoes, useBarra } from '../lib/navegador';
import { MODO } from '../lib/sigaa/modo';
import { compartilharLink } from '../lib/compartilhar';
import { SITE_URL } from '../lib/seo';
import { refreshAll } from '../lib/store';
import { navigate } from '../lib/router';
import { titulo } from '../lib/sigaa/leitura';
import { Button, cx, Icon } from '../components/ui';
import { AntesDepois, BaixarArquivo, Cursor, MateriasChegando } from '../components/SigaaDesenhos';
import { Abas, ArrastarBotao, GESTO, NOME, OndeFicaABarra, Tela, TelaDeEntrar, TelaDeExtensoes, TelaDoPortal } from '../components/SigaaCapturas';
import SigaaEstrutura from '../components/SigaaEstrutura';
import { PublicFooter, PublicHeader, Wrap } from '../components/Public';

type Fase = 'guardar' | 'entrar' | 'esperando' | 'lendo';
/** No celular não dá para usar o favorito nem a extensão: a pessoa manda o link para o computador. */
const noCelular = matchMedia('(pointer: coarse)').matches && innerWidth < 900;
const TECLAS = [/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl', 'Shift', 'B'];
const ESCOLHA = 'supaco:universidade';
type Modo = 'favorito' | 'extensao';
const CODIGO = 'https://github.com/kellyson71/supaco-react/tree/main/extensao';

export function Sigaa() {
  const [fonte, setFonte] = useState<SigaaId | null>(() => UNIVERSIDADES.find((u) => u.id === localStorage.getItem(ESCOLHA))?.id as SigaaId ?? null);
  const [comExtensao, setComExtensao] = useState(false);
  const [fase, setFase] = useState<Fase>('guardar');
  const [modo, setModo] = useState<Modo>(() => (aceitaExtensao && localStorage.getItem(MODO) === 'extensao' ? 'extensao' : 'favorito'));
  const [instalado] = useState(noAppInstalado);
  const [instalar, setInstalar] = useState(0);
  const [passo, setPasso] = useState<Passo | null>(null);
  const [lidas, setLidas] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [ilegivel, setIlegivel] = useState(false);
  const uni = fonte && instituicaoDe(fonte);
  const atual = useRef(fonte);
  useEffect(() => { atual.current = fonte; }, [fonte]);

  const escolher = (id: SigaaId) => { localStorage.setItem(ESCOLHA, id); setFonte(id); };
  const usar = (x: Modo) => { localStorage.setItem(MODO, x); setModo(x); setInstalar(0); setFase('guardar'); };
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
        comecou: (id) => { escolher(id); setErro(''); andou(null); setFase('lendo'); return pedidoDoFavorito(id); },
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

  // Enquanto a pessoa está na outra aba, o título desta diz o que falta
  useEffect(() => {
    if (fase !== 'esperando' && fase !== 'lendo') return;
    const antes = document.title;
    document.title = fase === 'lendo' ? 'Lendo o SIGAA…' : 'Esperando o SIGAA…';
    return () => { document.title = antes; };
  }, [fase]);

  const parado = noCelular || instalado;
  const etapa = !uni ? 1 : fase === 'lendo' ? 4 : comExtensao || fase !== 'guardar' ? 3 : 2;
  const voltar = (n: number) => { setErro(''); if (n === 1) setFonte(null); setFase('guardar'); };
  const passos = [{ n: 1, nome: uni?.sigla ?? 'Universidade' }, ...(comExtensao ? [] : [{ n: 2, nome: modo === 'extensao' ? 'Extensão' : 'Botão' }]), { n: 3, nome: 'SIGAA' }];
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-surface">
      <PublicHeader current="/sigaa" />
      <main className="flex-1">
        <Wrap className="pt-4 pb-14 lg:pt-8">
          {!parado && <Trilho passos={passos} etapa={etapa} voltar={fase === 'lendo' ? undefined : voltar} />}
          <section aria-live="polite" className="mt-5 overflow-hidden rounded-[36px] bg-primary-container text-on-primary-container">
            <m.div key={parado ? 'parado' : etapa === 2 ? `2${modo}${instalar}` : etapa} initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
              className="flex min-h-[520px] flex-col items-center gap-10 p-6 sm:p-10 lg:flex-row lg:justify-between lg:gap-12 lg:p-14">
              {noCelular ? <><Lado titulo="Seu SIGAA, no Supaco."><NoComputador /></Lado><AntesDepois /></>
                : instalado ? <><Lado titulo="Abra no navegador"><NoNavegador /></Lado><AntesDepois /></>
                : etapa === 1 ? <>
                  <Lado titulo="Onde você estuda?">
                    <div className="grid grid-cols-2 gap-3">
                      {UNIVERSIDADES.map((u) => <button key={u.id} type="button" onClick={() => escolher(u.id as SigaaId)} className="state h-28 rounded-[28px] bg-primary text-[28px] font-bold tracking-tight text-on-primary transition-[border-radius] duration-200 active:rounded-[48px] sm:text-[34px]">{u.sigla}</button>)}
                    </div>
                  </Lado><AntesDepois /></>
                : etapa === 2 && modo === 'extensao' ? <>
                  <Lado antes={<Abas abas={['Supaco', 'Extensões']} alvo={instalar ? 1 : 0} />} titulo={['Baixe e extraia a pasta', 'Ligue o modo do desenvolvedor', 'Escolha a pasta'][instalar]}><Instalar passo={instalar} ir={setInstalar} /></Lado>
                  <Direita>{instalar === 0 ? <BaixarArquivo /> : <TelaDeExtensoes passo={instalar === 1 ? 0 : 1} />}</Direita></>
                : etapa === 2 ? <Guardar onGuardou={() => setFase('entrar')} />
                : etapa === 3 ? <>
                  <Lado antes={<Abas abas={['Supaco', `SIGAA da ${uni!.sigla}`]} alvo={fase === 'esperando' ? 1 : 0} />} titulo={fase === 'esperando' ? (comExtensao ? 'Entre na aba do SIGAA' : 'Agora, na aba do SIGAA') : comExtensao ? `Entre no SIGAA da ${uni!.sigla}` : 'Abra o SIGAA'}>
                    {fase === 'esperando' && <p className="flex items-center gap-3 text-lg font-medium"><Spinner />{comExtensao ? 'Esperando você entrar' : 'Esperando você clicar no botão'}</p>}
                    {comExtensao ? <Button size="lg" icon="login" onClick={lerPelaExtensao}>{fase === 'esperando' ? 'Já entrei' : 'Conectar o SIGAA'}</Button>
                      : <Button size="lg" icon="open_in_new" onClick={abrir}>{fase === 'esperando' ? 'Abrir de novo' : `Abrir o SIGAA da ${uni!.sigla}`}</Button>}
                    {comExtensao && <p className="text-[17px] leading-6">Quando você entrar, a extensão traz você de volta sozinha.</p>}
                    {erro && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-error-container px-4 py-3 font-medium text-on-error-container"><Icon name="error" size={22} fill />{erro}</p>}
                    {ilegivel && <div className="text-on-surface"><SigaaEstrutura /></div>}
                  </Lado>
                  <Direita>
                    <Tela n={comExtensao ? undefined : 1} titulo="Entre com a sua senha"><TelaDeEntrar fonte={fonte!} sigla={uni!.sigla} /></Tela>
                    {!comExtensao && <Tela n={2} titulo="Clique no botão"><TelaDoPortal fonte={fonte!} sigla={uni!.sigla} /></Tela>}
                  </Direita></>
                : <>
                  <Lado titulo="Lendo suas matérias">
                    <p className="num text-[120px] xl:text-[160px]" role="progressbar" aria-label="Leitura do SIGAA" aria-valuenow={porcento}>{porcento}<span className="text-[0.45em]">%</span></p>
                    <p className="font-medium">Deixe as duas abas abertas.</p>
                  </Lado><MateriasChegando lidas={lidas} faltam={passo ? passo.total - 2 - lidas.length : 6} /></>}
            </m.div>
          </section>

          {/* A troca de jeito fica fora do caminho: quem não quer decidir segue com o favorito */}
          {!parado && aceitaExtensao && etapa === 2 && (
            <button type="button" onClick={() => usar(modo === 'extensao' ? 'favorito' : 'extensao')} className="state mt-3 flex w-full items-center gap-4 rounded-[28px] bg-[#2c2350] p-4 text-left text-[#e6deff] sm:px-7">
              <span aria-hidden className="relative grid size-14 shrink-0 place-items-center rounded-[18px] bg-[#b7f397] text-[#0b2a12]"><Icon name={modo === 'extensao' ? 'bookmark_add' : 'extension'} size={30} fill />
                {modo !== 'extensao' && <span className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-[#0b2a12] text-[#b7f397]"><Icon name="sync" size={18} weight={700} className="animate-spin [animation-direction:reverse] [animation-duration:2.4s]" /></span>}</span>
              <span className="min-w-0 flex-1 text-lg leading-6 font-semibold sm:text-xl">{modo === 'extensao' ? 'Prefiro só o botão' : 'O botão não atualiza sozinho. A extensão, sim'}</span>
              <Icon name="arrow_forward" size={26} />
            </button>
          )}
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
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

const Lado = ({ titulo, antes, children }: { titulo: string; antes?: ReactNode; children: ReactNode }) => (
  <div className="flex w-full max-w-[460px] flex-col gap-7 lg:min-w-0 lg:flex-1">
    {antes}
    <h1 className="text-[40px] leading-[1.04] font-semibold tracking-[-0.03em] text-balance sm:text-[52px] xl:text-[60px]">{titulo}</h1>
    {children}
  </div>
);

/** O lado das imagens. */
const Direita = ({ children }: { children: ReactNode }) => <div className="flex w-full max-w-[600px] flex-col items-center gap-9 lg:min-w-0 lg:flex-[1.15]">{children}</div>;

const Tecla = ({ children, grande }: { children: string; grande?: boolean }) => <kbd className={cx('grid place-items-center border-outline bg-surface-container-highest font-sans font-semibold text-on-surface', grande ? 'h-16 min-w-16 rounded-2xl border-b-[5px] px-4 text-xl' : 'h-9 min-w-9 rounded-lg border-b-[3px] px-2.5 text-sm')}>{children}</kbd>;

/** Mostra o gesto na própria página: uma cópia do botão sai dele e sobe até sumir na barra do navegador. */
function Fantasma({ de }: { de: RefObject<HTMLElement | null> }) {
  const [r, setR] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const medir = () => { const b = de.current?.getBoundingClientRect(); if (b) setR({ x: b.left, y: b.top }); };
    // Espera o painel terminar de entrar
    const t = setTimeout(medir, 500);
    window.addEventListener('resize', medir); window.addEventListener('scroll', medir, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir); };
  }, [de]);
  if (!r) return null;
  const dx = 130 - r.x, dy = -r.y - 90, t = GESTO;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden">
      <m.span className="absolute inset-x-0 top-0 h-2 bg-[#b7f397]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0, 0, 0] }} transition={t} />
      <m.span key={`${r.x},${r.y}`} className="absolute" style={{ left: r.x, top: r.y }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: [0, 0, 0, dx, dx, 0, 0], y: [0, 0, -8, dy, dy, 0, 0], opacity: [0, 0, 1, 1, 0, 0, 0] }} transition={t}>
        <span className="inline-flex h-16 rotate-[-4deg] items-center gap-2.5 rounded-full bg-[#1b6b3a] px-7 text-xl font-semibold whitespace-nowrap text-white shadow-[0_18px_40px_rgb(0_0_0/0.5)]"><Icon name="bookmark_add" size={26} fill />{NOME}</span>
        <span className="absolute top-9 left-[150px]"><Cursor /></span>
      </m.span>
    </div>, document.body);
}

/** O favorito em si: um link com o código dentro. O React recusa href="javascript:", por isso ele entra pela ref. */
function Guardar({ onGuardou }: { onGuardou: () => void }) {
  const barra = useBarra();
  const [vejo, setVejo] = useState(false);
  const [dica, setDica] = useState('');
  const [arrastando, setArrastando] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const mostrar = barra === 'escondida' && !vejo;
  useEffect(() => { link.current?.setAttribute('href', enderecoDoFavorito()); }, [mostrar]);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(enderecoDoFavorito()); setDica(`Copiado. Crie um favorito com o nome “${NOME}” e cole no lugar do endereço.`); } catch { setDica('O navegador não deixou copiar. Tente arrastar o botão.'); }
  };
  const abas = <Abas abas={['Supaco', 'SIGAA']} alvo={0} />;
  if (mostrar) return <>
    <Lado antes={abas} titulo="Mostre a barra de favoritos">
      <p className="text-lg leading-7">Ela parece estar escondida no seu {NOMES[navegador]}. Aperte juntas:</p>
      <p className="flex flex-wrap items-center gap-2.5">{TECLAS.map((t) => <Tecla key={t} grande>{t}</Tecla>)}</p>
      <p className="flex items-center gap-3 font-medium"><Spinner />Quando ela aparecer, esta página avança</p>
      <div><Button variant="tonal" icon="visibility" onClick={() => setVejo(true)}>Já estou vendo a barra</Button></div>
    </Lado>
    <Direita><OndeFicaABarra /></Direita>
  </>;
  return <>
    <Lado antes={abas} titulo="Arraste o botão lá para cima">
      <div className="flex items-center gap-4">
        <a ref={link} draggable onDragStart={() => setArrastando(true)} onDragEnd={(e) => { setArrastando(false); if (e.dataTransfer.dropEffect !== 'none') onGuardou(); }} onClick={(e) => { e.preventDefault(); setDica('Aqui ele não faz nada: segure e arraste até a barra, embaixo do endereço.'); }}
          className="inline-flex h-16 cursor-grab items-center gap-2.5 rounded-full bg-primary px-7 text-xl font-semibold whitespace-nowrap text-on-primary shadow-[0_10px_28px_rgb(0_0_0/0.35)] active:cursor-grabbing"><Icon name="bookmark_add" size={26} fill />{NOME}</a>
        <Icon name="arrow_upward" size={36} className="animate-bounce" />
        {!arrastando && <Fantasma de={link} />}
      </div>
      {barra === 'visivel'
        ? <p className="flex items-center gap-2 text-[17px] leading-6 font-medium"><Icon name="check_circle" size={24} fill />Sua barra de favoritos já está aparecendo</p>
        : <p className="flex flex-wrap items-center gap-1.5 text-[15px]">Não vê a barra? Aperte {TECLAS.map((t) => <Tecla key={t}>{t}</Tecla>)}</p>}
      <p role="status" className="font-medium empty:hidden">{dica}</p>
      <div className="flex flex-wrap gap-2"><Button variant="tonal" icon="check" onClick={onGuardou}>Já está lá</Button><Button variant="text" onClick={() => void copiar()}>Não consigo arrastar</Button></div>
    </Lado>
    <Direita><ArrastarBotao /></Direita>
  </>;
}

const Mais = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <details className="group rounded-2xl px-2 py-3 text-[15px] leading-6 text-on-surface-variant">
    <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">{titulo}<Icon name="expand_more" size={22} className="transition-transform group-open:rotate-180" /></summary>
    <div className="mt-3">{children}</div>
  </details>
);

/** A extensão ainda não está na loja: são três passos, uma vez só. Quando ela entra, a própria extensão recarrega esta página. */
function Instalar({ passo, ir }: { passo: number; ir: (n: number) => void }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => { try { await navigator.clipboard.writeText(paginaDeExtensoes); setCopiado(true); } catch { /* o endereço está escrito no botão */ } };
  return <>
    {passo === 0 && <>
      <Button size="lg" icon="download" href="/extensao/supaco-sigaa.zip">Baixar a extensão</Button>
      <p className="text-[17px] leading-6">Depois, extraia o arquivo e guarde a pasta: o navegador usa ela sempre.</p>
    </>}
    {passo === 1 && <>
      <p className="text-[17px] leading-6">Copie, abra uma aba nova e cole no endereço. {navegador === 'edge' ? 'No Edge, a chave fica na coluna da esquerda.' : 'A chave fica no canto de cima, à direita.'}</p>
      <Button size="lg" icon={copiado ? 'check' : 'content_copy'} onClick={() => void copiar()}>{copiado ? 'Copiado' : `Copiar ${paginaDeExtensoes}`}</Button>
    </>}
    {passo === 2 && <>
      <p className="text-[17px] leading-6">Clique em <b className="font-semibold">Carregar sem compactação</b> e escolha a pasta <b className="font-semibold">supaco-sigaa</b>.</p>
      <p className="flex items-center gap-3 font-medium"><Spinner />Esta página avança sozinha</p>
    </>}
    <div className="flex items-center gap-3">
      {passo > 0 && <Button variant="text" onClick={() => ir(passo - 1)}>Voltar</Button>}
      {passo < 2 ? <Button variant="tonal" icon="arrow_forward" onClick={() => ir(passo + 1)}>{passo ? 'Já liguei' : 'Já extraí'}</Button> : <Button variant="tonal" icon="refresh" onClick={() => location.reload()}>Já escolhi</Button>}
      <span className="ml-auto flex gap-1.5" role="img" aria-label={`Parte ${passo + 1} de 3`}>{[0, 1, 2].map((i) => <i key={i} className={cx('h-2.5 rounded-full bg-current transition-all', i === passo ? 'w-7' : 'w-2.5 opacity-30')} />)}</span>
    </div>
  </>;
}

/** O app instalado não tem barra de favoritos nem abas. */
function NoNavegador() {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => { try { await navigator.clipboard.writeText(`${SITE_URL}/sigaa`); setCopiado(true); } catch { /* o endereço está escrito */ } };
  return <>
    <p className="text-lg leading-7">Você está no app instalado. Para conectar o SIGAA, abra <b className="font-semibold">{SITE_URL.replace('https://', '')}/sigaa</b> numa aba do {NOMES[navegador]}.</p>
    <Button size="lg" icon={copiado ? 'check' : 'content_copy'} onClick={() => void copiar()}>{copiado ? 'Endereço copiado' : 'Copiar o endereço'}</Button>
  </>;
}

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
