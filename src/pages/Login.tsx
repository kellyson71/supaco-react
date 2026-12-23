// Página inicial de quem não entrou: as seções estão em components/Landing.tsx, e aqui fica a entrada.
import { navigate } from '../lib/router';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { m } from 'motion/react';
import { entrarPeloSuap, login, session, temEntradaPeloSuap } from '../lib/api';
import { tocouEmEntrar } from '../lib/chegada';
import { useEntrada } from '../lib/entrada';
import { shareSite, SITE_URL, useInstall } from '../lib/hooks';
import { Button, cx, Icon, IconButton, Switch, TextField } from '../components/ui';
import { Conta, Duvidas, Fecho, Hero, Privacidade, Telas, Zoeira } from '../components/Landing';
import { PublicFooter } from '../components/Public';

export function Login() {
  const { entrando } = useEntrada();
  if (entrando) return <Entrando />;
  return (
    <div className="min-h-dvh bg-surface">
      <main>
        <Hero><LoginCard /></Hero>
        <Telas />
        <Conta />
        <Zoeira />
        <Privacidade />
        <Duvidas />
        <Fecho />
      </main>
      <PublicFooter />
    </div>
  );
}

// ---------- A entrada ----------

/** Quem chegou por um link (o da retrospectiva, por exemplo) volta para ele depois de conectar o SIGAA. */
const irParaSigaa = () => { tocouEmEntrar('sigaa'); if (location.pathname !== '/') sessionStorage.setItem('supaco:volta', location.pathname + location.hash); navigate('/sigaa'); };

/** Um jeito de entrar: a sigla de quem usa, o que o botão faz e para onde ele leva. */
function Porta({ siglas, titulo, sub, icon, cheia, onClick, disabled }: { siglas: string; titulo: string; sub: string; icon: ReactNode; cheia?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={cx('state group flex w-full items-center gap-3 rounded-[28px] p-5 text-left transition-[border-radius] duration-200 active:rounded-2xl disabled:opacity-70', cheia ? 'bg-primary text-on-primary' : 'bg-secondary-container text-on-secondary-container')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold tracking-wide opacity-85">{siglas}</span>
        <span className="mt-0.5 block text-lg leading-6 font-semibold tracking-tight min-[400px]:text-[22px] min-[400px]:leading-7">{titulo}</span>
        <span className="mt-1 block text-sm leading-5 opacity-85">{sub}</span>
      </span>
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-full min-[400px]:size-12', cheia ? 'bg-on-primary text-primary' : 'bg-on-secondary-container text-secondary-container')}>{icon}</span>
    </button>
  );
}

function LoginCard() {
  const { erro: daVolta } = useEntrada();
  const [manual, setManual] = useState(/a matrícula e a senha/.test(daVolta));
  const [indo, setIndo] = useState(false);
  const [falha, setFalha] = useState('');
  const { canInstall, install, iosHint } = useInstall();
  const [copied, setCopied] = useState(false);
  const erro = falha || daVolta;
  // Voltar do SUAP pelo botão do navegador traz a página como estava: o botão não pode ficar girando
  useEffect(() => { const f = () => setIndo(false); window.addEventListener('pageshow', f); return () => window.removeEventListener('pageshow', f); }, []);

  const suap = () => {
    if (!temEntradaPeloSuap()) return setManual(true);
    setIndo(true); setFalha(''); tocouEmEntrar('suap');
    entrarPeloSuap().catch(() => { setIndo(false); setManual(true); setFalha('O navegador não deixou abrir o SUAP. Entre com a matrícula e a senha.'); });
  };
  const share = async () => {
    if ((await shareSite()) === 'copied') { setCopied(true); setTimeout(() => setCopied(false), 2500); }
  };

  return (
    <div id="entrar" className="flex scroll-mt-6 flex-col items-center">
      <div className="w-full max-w-md rounded-[40px] bg-surface p-5 text-on-surface shadow-[0_24px_60px_rgb(0_0_0/0.22)] sm:p-6">
        <h2 className="px-1 text-[28px] leading-9 font-semibold tracking-tight">Onde você estuda?</h2>
        {erro && !manual && <Erro>{erro}</Erro>}
        <div className="mt-5 grid gap-2.5">
          <Porta cheia siglas="IFRN" titulo="Entrar com o SUAP" sub="Você digita a senha no site do SUAP" onClick={suap} disabled={indo} icon={indo ? <Spinner /> : <Icon name="arrow_forward" size={24} />} />
          <Porta siglas="UFRN e UFERSA" titulo="Entrar com o SIGAA" sub="Leva 1 minuto, no computador" onClick={irParaSigaa} icon={<Icon name="arrow_forward" size={24} />} />
        </div>

        <button type="button" aria-expanded={manual} aria-controls="manual" onClick={() => { if (!manual) tocouEmEntrar('senha'); setManual(!manual); }} className="state mt-3 flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-sm font-medium text-on-surface-variant">
          Sou do IFRN e prefiro digitar a matrícula aqui<Icon name="expand_more" size={20} className={cx('transition-transform', manual && 'rotate-180')} />
        </button>
        {manual && <Manual aviso={erro} />}
        {!manual && <p className="mt-2 flex items-start justify-center gap-2 px-1 text-xs leading-relaxed text-on-surface-variant"><Icon name="lock" size={16} className="mt-px shrink-0" />Sua senha não passa pelo Supaco.</p>}
      </div>

      <div className="mt-5 flex w-full max-w-md flex-col items-center gap-3 text-center">
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={share} className="state inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-medium text-on-surface">
            <Icon name={copied ? 'check' : 'link'} size={18} />{copied ? 'Link copiado' : SITE_URL.replace('https://', '')}
          </button>
          {canInstall && <Button variant="tonal" icon="install_mobile" onClick={install}>Instalar app</Button>}
        </div>
        {iosHint && (
          <p className="flex max-w-sm items-start gap-2 rounded-2xl bg-surface px-4 py-3 text-left text-sm text-on-surface-variant">
            <Icon name="ios_share" size={20} className="mt-px shrink-0 text-primary" />
            <span>Para instalar no iPhone, abra no Safari, toque em <b className="font-medium text-on-surface">Compartilhar</b> e depois em <b className="font-medium text-on-surface">Adicionar à Tela de Início</b>.</span>
          </p>
        )}
      </div>
    </div>
  );
}

const Erro = ({ children }: { children: ReactNode }) => (
  <m.p role="alert" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [8, -5, 3, 0] }} transition={{ duration: 0.35 }}
    className="mt-4 flex items-center gap-2 rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">
    <Icon name="error" size={20} fill />{children}
  </m.p>
);

/** Matrícula e senha direto na API do SUAP. Fica escondido porque quem é do SIGAA digitava aqui. */
function Manual({ aviso }: { aviso: string }) {
  const [user, setUser] = useState(() => session.lastUser);
  const [pass, setPass] = useState('');
  const [keep, setKeep] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(aviso);
  // As matrículas da UFRN e da UFERSA têm 10 ou 11 números; as de aluno do IFRN têm 14
  const doSigaa = /^\d{10,11}$/.test(user.trim());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim() || !pass) return setError('Preencha matrícula e senha.');
    setBusy(true);
    setError('');
    try {
      await login(user, pass, keep);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form id="manual" onSubmit={submit} className="mt-3 rounded-[28px] bg-surface-container-low p-4">
      <p className="px-1 text-sm font-medium">Matrícula e senha do SUAP, só do IFRN</p>
      <div className="mt-4 flex flex-col gap-4">
        <TextField id="user" label="Matrícula do IFRN" value={user} onChange={setUser} inputMode="numeric" autoComplete="username" autoFocus={!user} error={!!error && !user} />
        {doSigaa && (
          <div role="status" className="rounded-2xl bg-tertiary-container p-4 text-on-tertiary-container">
            <p className="font-medium">Essa matrícula parece ser da UFRN ou da UFERSA.</p>
            <Button size="sm" icon="arrow_forward" onClick={irParaSigaa} className="mt-3">Entrar com o SIGAA</Button>
          </div>
        )}
        <TextField id="pass" label="Senha do SUAP" value={pass} onChange={setPass} type={show ? 'text' : 'password'} autoComplete="current-password" autoFocus={!!user} error={!!error && !pass}
          trailing={<IconButton icon={show ? 'visibility_off' : 'visibility'} label={show ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setShow(!show)} />} />
      </div>
      <div className="mt-4 flex items-center gap-3 px-1">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Manter conectado</p>
          <p className="text-xs text-on-surface-variant">Não pede a senha de novo neste aparelho</p>
        </div>
        <Switch on={keep} onChange={setKeep} label="Manter conectado" />
      </div>
      {error && <Erro>{error}</Erro>}
      <Button type="submit" size="lg" disabled={busy} icon={busy ? undefined : 'login'} className="mt-5 w-full">
        {busy ? <span className="flex items-center gap-2"><Spinner />Entrando…</span> : 'Entrar'}
      </Button>
      <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-on-surface-variant">
        <Icon name="lock" size={16} className="mt-px shrink-0" />
        {keep
          ? 'A senha vai direto para o SUAP. Uma cópia cifrada fica só neste aparelho e some quando você sai da conta.'
          : 'A senha vai direto para o SUAP e não fica salva. O SUAP pode pedir a senha de novo de tempos em tempos.'}
      </p>
    </form>
  );
}

/** A volta do site do SUAP: dura o tempo de confirmar a entrada. */
const Entrando = () => (
  <main className="grid min-h-dvh place-items-center bg-primary-container p-8 text-on-primary-container">
    <p role="status" className="flex flex-col items-center gap-6 text-center text-[32px] leading-10 font-semibold tracking-tight"><Spinner className="size-14" />Entrando com o SUAP</p>
  </main>
);

function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx('size-5 animate-spin', className)} aria-hidden>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="40 60" />
    </svg>
  );
}
