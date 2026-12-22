import { useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { Button, Card, cx, EMPHASIZED, Icon, SectionHeader, Segmented, TopTitle } from '../components/ui';

// Como ligar o servidor MCP do Supaco (api/mcp.ts) em cada app. O endereço é o mesmo para todos.
const MCP_URL = 'https://supaco.vercel.app/mcp';

type App = 'claude' | 'chatgpt' | 'cursor' | 'vscode';

const CURSOR_JSON = JSON.stringify({ mcpServers: { supaco: { url: MCP_URL } } }, null, 2);
const VSCODE_JSON = JSON.stringify({ servers: { supaco: { type: 'http', url: MCP_URL } } }, null, 2);
// Links que abrem o app já com o servidor preenchido
const CURSOR_INSTALL = `cursor://anysphere.cursor-deeplink/mcp/install?name=supaco&config=${btoa(JSON.stringify({ url: MCP_URL }))}`;
const VSCODE_INSTALL = `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: 'supaco', type: 'http', url: MCP_URL }))}`;

const TOOLS: { icon: string; label: string; ask: string }[] = [
  { icon: 'today', label: 'Aulas do dia', ask: 'Que aulas tenho hoje?' },
  { icon: 'calendar_view_week', label: 'Horário da semana', ask: 'Em que dias tenho Física?' },
  { icon: 'school', label: 'Notas e médias', ask: 'Quanto preciso tirar em Matemática para passar?' },
  { icon: 'event_busy', label: 'Faltas', ask: 'Posso faltar amanhã?' },
  { icon: 'assignment', label: 'Próximas avaliações', ask: 'Que provas tenho essa semana?' },
  { icon: 'event', label: 'Calendário acadêmico', ask: 'Quando acaba o semestre?' },
  { icon: 'workspace_premium', label: 'Curso', ask: 'Quanto falta para eu me formar?' },
  { icon: 'mail', label: 'Mensagens do SUAP', ask: 'Chegou algum aviso novo no SUAP?' },
  { icon: 'badge', label: 'Servidores', ask: 'Qual o e-mail do professor de Redes?' },
];

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    }).catch(() => { /* sem permissão: o texto continua na tela para copiar à mão */ });
  };
  return { copied, copy };
}

export function Connector() {
  const [app, setApp] = useState<App>('claude');
  const { copied, copy } = useCopy();

  return (
    <>
      <TopTitle sub="Você" title="Conector" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <p className="max-w-2xl text-base text-on-surface-variant">
            Ligue o Supaco no Claude, no ChatGPT, no Cursor ou no VS Code e pergunte sobre aulas, notas e faltas direto no chat.
            O login é com a sua conta do SUAP, e o conector só lê: nada é enviado nem alterado no SUAP.
          </p>

          <Card variant="primary" className="rounded-2xl p-5">
            <p className="mb-2 text-sm font-medium">Endereço do servidor</p>
            <div className="flex flex-wrap items-center gap-3">
              <code className="min-w-0 flex-1 rounded-lg bg-surface px-4 py-3 font-mono text-[15px] break-all text-on-surface select-all">{MCP_URL}</code>
              <Button variant="filled" icon={copied === 'url' ? 'check' : 'content_copy'} onClick={() => copy('url', MCP_URL)}>
                {copied === 'url' ? 'Copiado' : 'Copiar'}
              </Button>
            </div>
          </Card>

          <section>
            <Segmented<App> value={app} onChange={setApp} className="mb-4 w-full"
              options={[
                { value: 'claude', label: 'Claude' },
                { value: 'chatgpt', label: 'ChatGPT' },
                { value: 'cursor', label: 'Cursor' },
                { value: 'vscode', label: 'VS Code' },
              ]} />
            <m.div key={app} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EMPHASIZED }}>
              {app === 'claude' && (
                <Guide where="claude.ai, app do computador ou do celular">
                  <Step>Abra <B>Configurações</B> › <B>Conectores</B>.</Step>
                  <Step>Toque em <B>Adicionar conector personalizado</B>.</Step>
                  <Step>No nome, escreva <B>Supaco</B>. Na URL, cole o endereço lá de cima e toque em <B>Adicionar</B>.</Step>
                  <Step>Toque em <B>Conectar</B> e entre com a matrícula e a senha do SUAP.</Step>
                  <Step>Numa conversa, abra o <B>+</B> › <B>Conectores</B>, deixe o Supaco ligado e pergunte.</Step>
                </Guide>
              )}
              {app === 'chatgpt' && (
                <Guide where="chatgpt.com, no computador" note="O modo desenvolvedor só aparece em contas pagas do ChatGPT.">
                  <Step>Abra <B>Configurações</B> › <B>Apps e conectores</B> › <B>Configurações avançadas</B> e ligue o <B>Modo desenvolvedor</B>.</Step>
                  <Step>Volte em <B>Apps e conectores</B> e toque em <B>Criar</B>.</Step>
                  <Step>Nome: <B>Supaco</B>. URL do servidor MCP: o endereço lá de cima. Autenticação: <B>OAuth</B>.</Step>
                  <Step>Marque que confia no app, toque em <B>Criar</B> e entre com a conta do SUAP.</Step>
                  <Step>Numa conversa, abra o <B>+</B> › <B>Mais</B> › <B>Modo desenvolvedor</B> e escolha o Supaco.</Step>
                </Guide>
              )}
              {app === 'cursor' && (
                <Guide where="Cursor, no computador" action={<Button variant="tonal" icon="download" href={CURSOR_INSTALL}>Adicionar ao Cursor</Button>}>
                  <Step>Toque em <B>Adicionar ao Cursor</B> e confirme. Se preferir à mão: <B>Cursor Settings</B> › <B>Tools & MCP</B> › <B>New MCP Server</B> e cole isto no <code className="font-mono text-sm">mcp.json</code>:
                    <Code id="cursor" text={CURSOR_JSON} copied={copied} copy={copy} />
                  </Step>
                  <Step>Em <B>Tools & MCP</B>, o supaco aparece pedindo login. Toque em <B>Connect</B>.</Step>
                  <Step>O navegador abre a tela do Supaco: entre com a matrícula e a senha do SUAP.</Step>
                  <Step>No chat do Cursor, no modo <B>Agent</B>, pergunte normalmente.</Step>
                </Guide>
              )}
              {app === 'vscode' && (
                <Guide where="VS Code com o GitHub Copilot" action={<Button variant="tonal" icon="download" href={VSCODE_INSTALL}>Adicionar ao VS Code</Button>}>
                  <Step>Toque em <B>Adicionar ao VS Code</B> e depois em <B>Install</B>. Se preferir à mão: <B>Ctrl+Shift+P</B> (no Mac, <B>Cmd+Shift+P</B>) › <B>MCP: Add Server</B> › <B>HTTP</B>, cole o endereço e dê o nome <B>supaco</B>. Ou crie o <code className="font-mono text-sm">.vscode/mcp.json</code>:
                    <Code id="vscode" text={VSCODE_JSON} copied={copied} copy={copy} />
                  </Step>
                  <Step>Quando o VS Code perguntar se o supaco pode fazer login, toque em <B>Permitir</B>.</Step>
                  <Step>O navegador abre a tela do Supaco: entre com a matrícula e a senha do SUAP.</Step>
                  <Step>No chat do Copilot, escolha o modo <B>Agent</B>, confira o supaco no botão de ferramentas e pergunte.</Step>
                </Guide>
              )}
            </m.div>
          </section>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <section>
            <SectionHeader title="O que dá para perguntar" icon="forum" />
            <div className="flex flex-col gap-1 overflow-hidden rounded-2xl">
              {TOOLS.map((t) => (
                <div key={t.label} className="flex items-center gap-4 rounded-sm bg-surface-container px-4 py-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name={t.icon} size={22} /></span>
                  <div className="min-w-0">
                    <p className="text-base">{t.label}</p>
                    <p className="text-sm text-on-surface-variant">“{t.ask}”</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <Card className="rounded-2xl p-5">
            <p className="mb-2 flex items-center gap-2 text-base font-medium"><Icon name="lock" size={20} className="text-primary" />Sua senha</p>
            <p className="text-sm text-on-surface-variant">
              A senha vai direto para o SUAP. O conector não guarda nada em banco de dados: a sessão fica cifrada no app onde você conectou.
              Se marcar <B>Manter conectado</B>, a senha vai junto, cifrada, para entrar de novo quando a sessão do SUAP vencer.
              Para desconectar, remova o conector no app.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

const B = ({ children }: { children: ReactNode }) => <strong className="font-medium text-on-surface">{children}</strong>;

function Guide({ where, note, action, children }: { where: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-on-surface-variant">{where}</p>
        {action}
      </div>
      <ol className="flex flex-col gap-4 [counter-reset:step]">{children}</ol>
      {note && <p className="mt-4 flex items-start gap-2 text-sm text-on-surface-variant"><Icon name="info" size={18} className="mt-px" />{note}</p>}
    </Card>
  );
}

function Step({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3 [counter-increment:step]">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary-container text-sm font-medium text-on-secondary-container before:content-[counter(step)]" />
      <div className="min-w-0 flex-1 pt-0.5 text-[15px] leading-6 text-on-surface-variant">{children}</div>
    </li>
  );
}

function Code({ id, text, copied, copy }: { id: string; text: string; copied: string | null; copy: (id: string, text: string) => void }) {
  return (
    <div className="relative mt-3">
      <pre className="overflow-x-auto rounded-lg bg-surface-container-highest p-4 pr-14 font-mono text-[13px] leading-5 text-on-surface">{text}</pre>
      <button type="button" onClick={() => copy(id, text)} aria-label="Copiar"
        className={cx('state absolute top-2 right-2 flex size-9 items-center justify-center rounded-full', copied === id ? 'text-primary' : 'text-on-surface-variant')}>
        <Icon name={copied === id ? 'check' : 'content_copy'} size={18} />
      </button>
    </div>
  );
}
