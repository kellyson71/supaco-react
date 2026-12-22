// Entrada de quem usa o SIGAA: instala a extensão, entra no site da própria universidade e o Supaco lê o resto.
// Ainda em teste, por isso nenhuma página aponta para cá.
import { useEffect, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { abrirLogin, aoEntrar, extensao, SigaaError, type Passo } from '../lib/sigaa/ponte';
import { conectar } from '../lib/sigaa/fonte';
import { navigate } from '../lib/router';
import { titulo } from '../lib/sigaa/leitura';
import { Button, cx, Icon } from '../components/ui';
import SigaaEstrutura from '../components/SigaaEstrutura';
import { PublicFooter, PublicHeader, Wrap } from '../components/Public';

type Fase = 'olhando' | 'instalar' | 'entrar' | 'esperando' | 'lendo';
const PACOTE = '/extensao/supaco-sigaa.zip';

export function Sigaa() {
  const [fase, setFase] = useState<Fase>('olhando');
  const [passo, setPasso] = useState<Passo | null>(null);
  const [erro, setErro] = useState('');
  const [ilegivel, setIlegivel] = useState(false);

  useEffect(() => {
    let vivo = true;
    const olhar = () => extensao().then((v) => { if (vivo) setFase((f) => (f === 'olhando' || f === 'instalar' ? (v ? 'entrar' : 'instalar') : f)); });
    void olhar();
    // Quem volta da página de extensões não precisa procurar o que fazer
    window.addEventListener('focus', olhar);
    const parar = aoEntrar((entrou) => { if (entrou) void ler(); else setFase('entrar'); });
    return () => { vivo = false; window.removeEventListener('focus', olhar); parar(); };
  }, []);

  const ler = async () => {
    setErro(''); setPasso(null); setFase('lendo');
    try { await conectar('ufersa', setPasso); navigate('/', true); } catch (e) {
      const motivo = e instanceof SigaaError ? e.motivo : 'rede';
      setFase(motivo === 'extensao' ? 'instalar' : 'entrar');
      // Sem sessão não é erro: é a hora de entrar no SIGAA
      if (motivo === 'login') return void entrar();
      setErro((e as Error).message); setIlegivel(motivo === 'formato');
    }
  };
  const entrar = async () => {
    setErro(''); setFase('esperando');
    try { await abrirLogin(); } catch { setFase('entrar'); setErro('A extensão não conseguiu abrir o SIGAA. Recarregue esta página e tente de novo.'); }
  };

  const temExtensao = fase !== 'olhando' && fase !== 'instalar';
  return (
    <div className="relative min-h-dvh overflow-hidden bg-surface">
      <PublicHeader current="/sigaa" />
      <main>
        <Wrap className="grid gap-12 pt-8 pb-16 lg:grid-cols-[1fr_minmax(380px,460px)] lg:gap-20 lg:pt-16">
          <div>
            <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-[56px] lg:text-[68px]">Seu SIGAA da UFERSA, <span className="text-primary">no Supaco</span>.</h1>
            <p className="mt-5 max-w-xl text-lg text-on-surface-variant lg:text-xl lg:leading-8">Notas, faltas e horários numa tela só, com quanto falta para fechar 7,0 em cada matéria. Funciona no computador, pelo Chrome, Edge, Brave ou Opera.</p>
            <ul className="mt-9 grid max-w-xl gap-5">
              <Garantia icon="lock" titulo="Sua senha fica com a UFERSA">Você entra na página da própria universidade. A extensão não tem acesso a ela.</Garantia>
              <Garantia icon="visibility" titulo="Só leitura">Ela abre suas turmas, notas, faltas e avaliações. Não envia tarefa nem muda nada.</Garantia>
              <Garantia icon="computer" titulo="Tudo neste navegador">O que foi lido fica guardado aqui e some quando você sai da conta. Nada vai para o servidor do Supaco.</Garantia>
            </ul>
          </div>

          <ol className="grid content-start gap-2" aria-live="polite">
            <Etapa n={1} titulo="Instale a extensão" feita={temExtensao} atual={fase === 'instalar'}>
              <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-6">
                <li>Baixe o arquivo e extraia a pasta.</li>
                <li>Abra <b className="font-semibold">chrome://extensions</b> e ligue o “Modo do desenvolvedor”.</li>
                <li>Clique em “Carregar sem compactação” e escolha a pasta.</li>
                <li>Volte aqui e recarregue a página.</li>
              </ol>
              <div className="mt-5 flex flex-wrap gap-2"><Button href={PACOTE} icon="download">Baixar a extensão</Button><Button variant="text" onClick={() => location.reload()}>Já instalei</Button></div>
            </Etapa>
            <Etapa n={2} titulo="Entre no SIGAA" feita={fase === 'lendo'} atual={fase === 'entrar' || fase === 'esperando'}>
              <p className="text-[15px] leading-6">{fase === 'esperando' ? 'O SIGAA abriu em outra aba. Entre lá e o Supaco continua sozinho.' : 'Se você já estiver com o SIGAA aberto, a leitura começa direto.'}</p>
              {erro && <p role="alert" className="mt-3 flex items-start gap-2 font-medium text-error"><Icon name="error" size={20} fill className="mt-0.5" />{erro}</p>}
              <div className="mt-5 flex flex-wrap gap-2">{fase === 'esperando' ? <Button variant="tonal" onClick={ler}>Já entrei</Button> : <Button icon="login" onClick={ler}>Conectar o SIGAA</Button>}</div>
              {ilegivel && <div className="mt-5 text-on-surface"><SigaaEstrutura /></div>}
            </Etapa>
            <Etapa n={3} titulo="O Supaco lê suas matérias" feita={false} atual={fase === 'lendo'}>
              <p className="min-h-6 truncate text-[15px] leading-6">{passo?.nome ? titulo(passo.nome) : passo ? 'Montando suas telas' : 'Abrindo o portal'}</p>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-on-primary-container/15" role="progressbar" aria-label="Leitura do SIGAA" aria-valuenow={passo ? Math.round((passo.feito / passo.total) * 100) : 0}>
                <m.div className="h-full origin-left rounded-full bg-primary" initial={{ scaleX: 0 }} animate={{ scaleX: passo ? passo.feito / passo.total : 0.04 }} transition={{ duration: 0.5 }} />
              </div>
              <p className="mt-3 text-sm">Leva cerca de um minuto. Deixe esta aba aberta.</p>
            </Etapa>
          </ol>
        </Wrap>
      </main>
      <PublicFooter />
    </div>
  );
}

function Garantia({ icon, titulo, children }: { icon: string; titulo: string; children: ReactNode }) {
  return <li className="flex gap-4"><Icon name={icon} size={26} className="mt-0.5 shrink-0 text-primary" /><div><p className="text-lg font-semibold">{titulo}</p><p className="mt-0.5 text-on-surface-variant">{children}</p></div></li>;
}

function Etapa({ n, titulo, feita, atual, children }: { n: number; titulo: string; feita: boolean; atual: boolean; children: ReactNode }) {
  return (
    <li className={cx('rounded-2xl p-6 transition-colors', atual ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container text-on-surface-variant')} aria-current={atual ? 'step' : undefined}>
      <div className="flex items-center gap-4">
        {feita ? <Icon name="check_circle" size={32} fill className="text-success" /> : <span className="num w-8 text-center text-[32px] leading-none" aria-hidden>{n}</span>}
        <h2 className="text-xl font-semibold">{titulo}{feita && <span className="sr-only"> (feito)</span>}</h2>
      </div>
      {atual && <div className="mt-4">{children}</div>}
    </li>
  );
}
