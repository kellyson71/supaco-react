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
import SigaaEstrutura from '../components/SigaaEstrutura';
import { PublicFooter, PublicHeader, Wrap } from '../components/Public';

type Fase = 'guardar' | 'entrar' | 'esperando' | 'lendo';
/** No celular não dá para usar o favorito nem a extensão: a pessoa manda o link para o computador. */
const noCelular = matchMedia('(pointer: coarse)').matches && innerWidth < 900;
const ATALHO = /Mac/.test(navigator.platform) ? '⌘ + Shift + B' : 'Ctrl + Shift + B';
const NOME = 'Levar ao Supaco';
const ESCOLHA = 'supaco:universidade';
const CODIGO = 'https://github.com/kellyson71/supaco-react/tree/main/extensao';

export function Sigaa() {
  const [fonte, setFonte] = useState<SigaaId | null>(() => UNIVERSIDADES.find((u) => u.id === localStorage.getItem(ESCOLHA))?.id as SigaaId ?? null);
  const [comExtensao, setComExtensao] = useState(false);
  const [fase, setFase] = useState<Fase>('guardar');
  const [passo, setPasso] = useState<Passo | null>(null);
  const [erro, setErro] = useState('');
  const [ilegivel, setIlegivel] = useState(false);
  const uni = fonte && instituicaoDe(fonte);
  const atual = useRef(fonte);
  useEffect(() => { atual.current = fonte; }, [fonte]);

  const escolher = (id: SigaaId) => { localStorage.setItem(ESCOLHA, id); setFonte(id); };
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
        comecou: (id) => { escolher(id); setErro(''); setPasso(null); setFase('lendo'); return { anteriores: faltamAnteriores() }; },
        passo: setPasso,
        paginas: (p, id) => { try { receber(p, id); pronto(); } catch (e) { falhou(e); } },
        falhou,
      }),
    ];
    return () => { vivo = false; window.removeEventListener('focus', olhar); parar.forEach((f) => f()); };
  }, []);

  const lerPelaExtensao = async () => {
    setErro(''); setPasso(null); setFase('lendo');
    try { await conectar(atual.current!, setPasso); pronto(); } catch (e) {
      // Sem sessão não é erro: é a hora de entrar no SIGAA
      if (!(e instanceof SigaaError) || e.motivo !== 'login') return falhou(e);
      setFase('esperando');
      try { await abrirLogin(atual.current!); } catch { falhou(new Error('A extensão não conseguiu abrir o SIGAA. Recarregue esta página e tente de novo.')); }
    }
  };
  const abrir = () => { setErro(''); setFase('esperando'); if (!abrirSigaa(fonte!)) falhou(new Error('O navegador bloqueou a aba do SIGAA. Permita pop-ups para o Supaco e tente de novo.')); };

  const etapa = !uni ? 1 : fase === 'lendo' ? 4 : comExtensao || fase !== 'guardar' ? 3 : 2;
  return (
    <div className="relative min-h-dvh overflow-hidden bg-surface">
      <PublicHeader current="/sigaa" />
      <main>
        <Wrap className="grid gap-12 pt-8 pb-16 lg:grid-cols-[1fr_minmax(400px,500px)] lg:gap-20 lg:pt-16">
          <div>
            <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-[56px] lg:text-[68px]">Seu SIGAA, <span className="text-primary">no Supaco</span>.</h1>
            <p className="mt-5 max-w-xl text-lg text-on-surface-variant lg:text-xl lg:leading-8">Notas, faltas e horários numa tela só, com quanto falta para passar em cada matéria. Sem cadastro e sem instalar nada.</p>
            {noCelular && <div className="mt-7 rounded-2xl bg-primary-container p-6 text-on-primary-container"><NoComputador /></div>}
            <ul className="mt-9 grid max-w-xl gap-5">
              <Garantia icon="lock" titulo={`Sua senha fica com a ${uni?.sigla ?? 'universidade'}`}>Você entra no site da própria universidade. O Supaco não pede nem recebe a sua senha.</Garantia>
              <Garantia icon="visibility" titulo="Só leitura">O Supaco lê as páginas e mais nada. Não envia tarefa, não faz matrícula e não muda nada no SIGAA.</Garantia>
              <Garantia icon="computer" titulo={noCelular ? 'Seus dados ficam no seu computador' : 'Seus dados ficam neste computador'}>Notas e faltas não passam pelo nosso servidor. Ao sair da conta, elas são apagadas.</Garantia>
            </ul>
            <details className="group mt-8 max-w-xl rounded-2xl bg-surface-container px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center gap-3 font-medium [&::-webkit-details-marker]:hidden">O que exatamente o Supaco lê?<Icon name="expand_more" size={24} className="ml-auto transition-transform group-open:rotate-180" /></summary>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-on-surface-variant">
                <li>Portal do aluno: nome, matrícula, curso e turmas</li>
                <li>Boletim e lista de turmas dos semestres anteriores</li>
                <li>Em cada turma: notas, frequência, avaliações, tarefas, assuntos das aulas e nome dos professores</li>
              </ul>
              <p className="mt-3 text-on-surface-variant">A página de participantes também mostra os colegas, mas o Supaco guarda só os professores. <a href={CODIGO} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">O código é aberto</a>, e qualquer pessoa pode conferir.</p>
            </details>
          </div>

          {!noCelular && (
            <div>
              <ol className="grid content-start gap-2">
                <Etapa n={1} titulo={uni ? `Estudo na ${uni.sigla}` : 'Onde você estuda?'} feita={!!uni} atual={etapa === 1} acao={uni && fase !== 'lendo' ? <Button size="sm" variant="text" onClick={() => { setFonte(null); setFase('guardar'); }}>Trocar</Button> : null}>
                  <div className="grid grid-cols-2 gap-2">
                    {UNIVERSIDADES.map((u) => <button key={u.id} type="button" onClick={() => escolher(u.id as SigaaId)} className="state h-20 rounded-xl bg-primary text-2xl font-semibold tracking-tight text-on-primary transition-[border-radius] active:rounded-3xl">{u.sigla}</button>)}
                  </div>
                </Etapa>
                {!comExtensao && (
                  <Etapa n={2} titulo="Guarde o botão nos favoritos" feita={etapa > 2} atual={etapa === 2} acao={etapa === 3 ? <Button size="sm" variant="text" onClick={() => setFase('guardar')}>Ver de novo</Button> : null}>
                    <Guardar onGuardou={() => setFase('entrar')} />
                  </Etapa>
                )}
                <Etapa n={comExtensao ? 2 : 3} titulo={comExtensao ? 'Entre no SIGAA' : 'Entre no SIGAA e clique no botão'} feita={etapa === 4} atual={etapa === 3}>
                  {comExtensao
                    ? <p className="text-[15px] leading-6">{fase === 'esperando' ? 'O SIGAA abriu em outra aba. Entre lá e o Supaco continua sozinho.' : 'Se você já estiver com o SIGAA aberto, a leitura começa direto.'}</p>
                    : <><p className="text-[15px] leading-6">O site da {uni?.sigla} abre em outra aba. Entre como sempre e, quando aparecer o portal, clique em <b className="font-semibold">{NOME}</b> lá em cima.</p><Navegador site={uni?.site.slice(8) ?? ''} /></>}
                  {erro && <p role="alert" className="mt-4 flex items-start gap-2 font-medium text-error"><Icon name="error" size={20} fill className="mt-0.5" />{erro}</p>}
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    {comExtensao ? <Button size="lg" icon="login" onClick={lerPelaExtensao}>{fase === 'esperando' ? 'Já entrei' : 'Conectar o SIGAA'}</Button>
                      : <Button size="lg" icon="open_in_new" variant={fase === 'esperando' ? 'tonal' : 'filled'} onClick={abrir}>{fase === 'esperando' ? 'Abrir de novo' : `Abrir o SIGAA da ${uni?.sigla}`}</Button>}
                  </div>
                  {ilegivel && <div className="mt-5 text-on-surface"><SigaaEstrutura /></div>}
                </Etapa>
                <Etapa n={comExtensao ? 3 : 4} titulo={fase === 'lendo' ? 'Lendo suas matérias' : 'Pronto, é só esperar'} feita={false} atual={etapa === 4}>
                  <p role="status" className="min-h-6 truncate text-[15px] leading-6">{passo?.nome ? titulo(passo.nome) : passo ? 'Montando suas telas' : 'Abrindo o portal'}</p>
                  <div className="mt-4 h-3 overflow-hidden rounded-full bg-on-primary-container/15" role="progressbar" aria-label="Leitura do SIGAA" aria-valuenow={passo ? Math.round((passo.feito / passo.total) * 100) : 0}>
                    <m.div className="h-full origin-left rounded-full bg-primary" initial={{ scaleX: 0 }} animate={{ scaleX: passo ? passo.feito / passo.total : 0.04 }} transition={{ duration: 0.5 }} />
                  </div>
                  <p className="mt-3 text-sm">Na primeira vez demora mais, porque lê o ano todo. Deixe as duas abas abertas.</p>
                </Etapa>
              </ol>
              {!comExtensao && <Extensao />}
            </div>
          )}
        </Wrap>
      </main>
      <PublicFooter />
    </div>
  );
}

/** O favorito em si: um link com o código dentro. O React recusa href="javascript:", por isso ele entra pela ref. */
function Guardar({ onGuardou }: { onGuardou: () => void }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [dica, setDica] = useState('');
  useEffect(() => { link.current?.setAttribute('href', enderecoDoFavorito()); }, []);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(enderecoDoFavorito()); setDica(`Copiado. Crie um favorito novo no navegador, dê o nome “${NOME}” e cole no lugar do endereço.`); } catch { setDica('O navegador não deixou copiar. Tente arrastar o botão.'); }
  };
  return <>
    <p className="text-[15px] leading-6">Arraste este botão para a barra de favoritos, no topo do navegador. Se ela não aparecer, aperte <kbd className="rounded-md bg-surface px-1.5 py-0.5 font-sans text-[13px] font-semibold whitespace-nowrap text-on-surface">{ATALHO}</kbd>.</p>
    <div className="mt-5 flex justify-center rounded-xl border-2 border-dashed border-on-primary-container/30 px-4 py-6">
      <a ref={link} draggable onDragEnd={(e) => { if (e.dataTransfer.dropEffect !== 'none') onGuardou(); }} onClick={(e) => { e.preventDefault(); setDica('Aqui ele não faz nada: arraste até a barra de favoritos.'); }}
        className="inline-flex h-12 cursor-grab items-center gap-2 rounded-full bg-primary px-6 font-semibold text-on-primary shadow-[0_6px_18px_rgb(0_0_0/0.25)] active:cursor-grabbing"><Icon name="bookmark_add" size={22} fill />{NOME}</a>
    </div>
    <p role="status" className="mt-3 text-sm font-medium empty:hidden">{dica}</p>
    <div className="mt-4 flex flex-wrap gap-2"><Button onClick={onGuardou}>Já está na barra</Button><Button variant="text" onClick={() => void copiar()}>Não consigo arrastar</Button></div>
  </>;
}

/** Desenho do navegador, para a pessoa reconhecer onde clicar. */
function Navegador({ site }: { site: string }) {
  return (
    <div aria-hidden className="mt-4 overflow-hidden rounded-xl bg-surface text-on-surface">
      <div className="flex items-center gap-2 px-3 pt-3"><Icon name="arrow_back" size={18} className="text-on-surface-variant" /><span className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-surface-container-high px-3 text-[13px]"><Icon name="lock" size={14} />{site}</span></div>
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[13px] font-semibold text-on-primary"><Icon name="bookmark_add" size={15} fill />{NOME}</span>
        <Icon name="arrow_back" size={18} className="text-primary" /><span className="text-[13px] font-medium text-primary">clique aqui</span>
      </div>
    </div>
  );
}

/** Para quem prefere que os dados se atualizem sozinhos. */
function Extensao() {
  return (
    <details className="group mt-2 rounded-2xl px-6 py-4 text-on-surface-variant">
      <summary className="flex cursor-pointer list-none items-center gap-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden">Prefiro uma extensão que atualiza sozinha<Icon name="expand_more" size={22} className="ml-auto transition-transform group-open:rotate-180" /></summary>
      <p className="mt-3 text-[15px] leading-6">Ela ainda não está na loja, então a instalação é manual, no Chrome, Edge, Brave ou Opera:</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-6">
        <li>Baixe o arquivo e extraia a pasta.</li>
        <li>Abra <b className="font-semibold">chrome://extensions</b> e ligue o “Modo do desenvolvedor”.</li>
        <li>Clique em “Carregar sem compactação” e escolha a pasta.</li>
        <li>Volte aqui e recarregue a página.</li>
      </ol>
      <div className="mt-4"><Button size="sm" variant="tonal" href="/extensao/supaco-sigaa.zip" icon="download">Baixar a extensão</Button></div>
    </details>
  );
}

function NoComputador() {
  const [copiado, setCopiado] = useState(false);
  const mandar = async () => { if (await compartilharLink(`${SITE_URL}/sigaa`, 'Abrir no computador:') === 'copiado') setCopiado(true); };
  return <>
    <h2 className="text-xl font-semibold">Continue no computador</h2>
    <p className="mt-2 text-[15px] leading-6">Por enquanto, o SIGAA só conecta pelo navegador do computador. Mande o link para você e abra por lá.</p>
    <div className="mt-5"><Button icon={copiado ? 'check' : 'link'} onClick={() => void mandar()}>{copiado ? 'Link copiado' : 'Mandar o link'}</Button></div>
  </>;
}

function Garantia({ icon, titulo, children }: { icon: string; titulo: string; children: ReactNode }) {
  return <li className="flex gap-4"><Icon name={icon} size={26} className="mt-0.5 shrink-0 text-primary" /><div><p className="text-lg font-semibold">{titulo}</p><p className="mt-0.5 text-on-surface-variant">{children}</p></div></li>;
}

function Etapa({ n, titulo, feita, atual, acao, children }: { n: number; titulo: string; feita: boolean; atual: boolean; acao?: ReactNode; children: ReactNode }) {
  return (
    <li className={cx('rounded-2xl p-6 transition-colors', atual ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container text-on-surface-variant')} aria-current={atual ? 'step' : undefined}>
      <div className="flex min-h-8 items-center gap-4">
        {feita ? <Icon name="check_circle" size={32} fill className="text-success" /> : <span className="num w-8 text-center text-[32px] leading-none" aria-hidden>{n}</span>}
        <h2 className="text-xl font-semibold">{titulo}{feita && <span className="sr-only"> (feito)</span>}</h2>
        {acao && <div className="-my-2 -mr-2 ml-auto">{acao}</div>}
      </div>
      {atual && <div className="mt-4">{children}</div>}
    </li>
  );
}
