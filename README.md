# Supaco

Cliente web do SUAP (IFRN) focado no que o aluno precisa ver rápido: aula de agora, notas, faltas que ainda restam e próximos prazos.

## Telas

- **Hoje** — aula atual/próxima, aulas do dia, disciplinas em risco, próximos prazos e resumo do período.
- **Disciplinas** — notas por etapa, média, quanto falta para passar e faltas livres (marcas de chamada). O detalhe traz simulador de notas, nota necessária na prova final e quantos dias ainda dá para faltar.
- **Horário** — semana em grade (desktop) ou por dia (mobile).
- **Agenda** — avaliações do SUAP + tarefas pendentes do Google Classroom.
- **Servidores** — quem trabalha no IFRN, com página de detalhes de cada professor ou técnico.
- **Você** — curso, IRA, conclusão do curso, mensagens do SUAP, tema e conexão com o Classroom.
- **Férias** (na Hoje, quando o semestre acaba) — quanto falta para voltar, como terminou cada matéria e a retrospectiva.
- **Semestre novo** (`/semestre`) — as matérias que chegaram, a prévia da grade (dia livre, dia pesado, janelas) e quem você reencontra.
- **Linha do tempo do curso** (`/curso`) — uma escada com um degrau por semestre, das matérias já feitas até a formatura prevista.
- **Conquistas** (`/conquistas`) — medalhas calculadas do boletim e das aulas, com entrega animada quando sai uma nova.
- **Retrospectiva** (`/retrospectiva`) — o ano em cenas montadas com os dados da pessoa.
- **Administração** (`/admin`) — só para a matrícula de `SUPACO_PESSOAL_MATRICULA`: quem usa, por campus, curso e turma, e o que mais abre.

Abertas, sem login:

- **Página inicial** (`/` para quem não entrou) — apresenta o app, deixa testar a conta de nota e tem o login no topo.
- **Calculadora de notas** (`/calculadora`) e **calculadora de faltas** (`/faltas`) — as mesmas contas do app com números digitados à mão, mais a explicação das regras do IFRN.

## Desenvolvimento

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

Opcional em `.env.local`:

```
VITE_GOOGLE_CLIENT_ID=<client id OAuth do Google>
PORTAL_TRANSPARENCIA_KEY=<chave da API do Portal da Transparência>
```

O Classroom usa o fluxo de token do Google Identity Services (sem client secret). A origem do app (ex.: `https://supaco.vercel.app` e `http://localhost:5173`) precisa estar em **Authorized JavaScript origins** no Google Cloud Console.

## Como os dados funcionam

- Login direto na API do SUAP (`/api/token/pair`); os tokens ficam no aparelho.
- **Manter conectado** (ligado por padrão no login): a senha fica cifrada no IndexedDB do aparelho (`src/lib/vault.ts`, AES-GCM com chave não exportável). Quando o refresh token do SUAP vence, `src/lib/api.ts` entra de novo sozinho; a sessão só cai se a senha for trocada no SUAP ou a pessoa sair da conta. Desligado, nada da senha é guardado.
- Cada consulta é salva localmente e exibida na hora; a atualização acontece em segundo plano (ao abrir, ao voltar para a aba e no botão "Atualizar").
- Regras do IFRN em `src/lib/grades.ts`: média 60, pesos 2/3 (2 etapas) e 2/2/3/3 (4 etapas), prova final e limite de 25% de faltas.
- **Servidores** (`/servidores`): diretório de docentes, técnicos e estagiários a partir de `rh/servidores` do SUAP (o token de aluno tem acesso), com busca e filtro por campus e categoria. Cada pessoa tem uma página (`/servidores/<matrícula>`) com setor, função, matérias que dá para você, projetos que coordena e os dados públicos do Portal da Transparência: tempo de casa, folha mais recente detalhada, evolução da remuneração em 12 meses e o histórico de viagens a serviço.
- **Dados do Portal da Transparência são arquivos, não chamadas.** O app nunca consulta o Portal: lê os arquivos de `public/dados`, gerados por scripts. `npm run portal` baixa o cadastro (cargo, função, datas de ingresso) e a folha mês a mês (12 meses) de todos os servidores do IFRN, mais o orçamento do órgão; `npm run viagens` baixa o histórico de viagens a serviço. Os dois continuam de onde pararam, aceitam Ctrl+C e têm limite de chamadas por execução (`--lote`), então o download inicial (umas 40 mil chamadas, algumas horas) pode ser feito em várias rodadas. Com tudo em dia, uma execução só confere se saiu folha nova.
- A chave gratuita sai em https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email e vai em `PORTAL_TRANSPARENCIA_KEY` (ambiente ou `.env.local`). Ela **não** precisa estar no Vercel: só os scripts a usam.
- **Cuidado com o limite da chave:** o Portal aceita 400 requisições por minuto e, em vez de responder 429, **bloqueia a chave** de quem passa disso (o desbloqueio é por e-mail). Os scripts fazem perto de 85 por minuto e param na primeira recusa.
- Atualização: `.github/workflows/dados.yml` roda toda semana (e sob demanda), baixa o que falta e faz commit dos arquivos; precisa do segredo `PORTAL_TRANSPARENCIA_KEY` no GitHub. Enquanto os arquivos não existirem, os blocos de remuneração, viagens e orçamento não aparecem. Os arquivos guardam as pessoas pelo hash do nome, não pelo nome.
- Horários vêm de `minhas-turmas-virtuais` (código `3V1234`), convertidos em `src/lib/schedule.ts`.
- **Métricas de uso** (`src/lib/metrics.ts`): o Vercel Web Analytics conta visitantes e acessos por tela, sem cookies e só no site publicado. Páginas de detalhe entram como `/servidores/[id]` e `/disciplinas/[id]`, sem a matrícula nem o código. Precisa estar ligado em **Analytics** no painel do projeto no Vercel; desligado, o app só deixa de contar.

- **Contagem de uso** (`src/lib/uso.ts`, `api/uso.ts`): diferente das métricas da Vercel, esta fica no nosso banco e alimenta a tela de administração. Por matrícula ficam campus, curso, semestre de ingresso, período, turno, tipo de aparelho e os dias em que abriu o app (até 400 dias); as telas abertas são somadas por campus, sem dizer de quem. Nome, notas e faltas não vão. Em Você dá para desligar a contagem e apagar tudo que o servidor guarda.
- **Chegadas e retenção** (`src/lib/chegada.ts`, `src/lib/funil.ts`, tabela `funil`): soma por dia quantos aparelhos abriram o app sem estar na conta, tocaram em entrar, entraram e assistiram à retrospectiva, por origem e página de chegada. O navegador interno do Instagram é reconhecido pelo nome, porque quase nunca manda o site de origem; `?utm_source=instagram` no link também vale. Cada aparelho conta uma vez por dia e nada diz de quem é. Quem entra pela primeira vez leva a origem para `pessoas`, e o painel mostra se quem veio de cada lugar voltou (`retencao`, em `src/lib/painel.ts`).
- **Conquistas** (`src/lib/conquistas.ts`): nada é guardado além de quais medalhas já foram entregues (`src/lib/medalhas.ts`). Conquista nova precisa de um desenho em `src/components/Medalha.tsx`.
- **Retrospectiva** (`src/lib/retro.ts` escolhe as cenas, `src/components/Stories.tsx` mostra): cada tela dura o tempo de ler o texto dela, com um pouco mais onde há desenho (`tempos`, em `src/components/retro/Cenas.tsx`; a velocidade de leitura e o passo das animações ficam em `src/lib/ritmo.ts`). As cenas ficam em `src/components/retro/`, as comparações em `src/lib/comparacoes.ts` (cenários em `retro/Cartazes.tsx`) e os 12 tipos de estudante em `src/lib/perfis.ts` (desenhos em `src/components/Personagem.tsx`).
- **Link da retrospectiva** (`/r/2026-fantasma5-Marina`): leva só ano, tipo e primeiro nome. A `api/r.ts` devolve o app com a prévia do tipo (imagens em `public/tipos/`), e `src/pages/Convite.tsx` é a página.

## Para ser encontrado (busca, prévias de link e assistentes)

- **Páginas abertas já vêm prontas no HTML.** O plugin `prerender` do `vite.config.ts` monta, no build, a página inicial e as duas calculadoras com os mesmos componentes do app (`src/prerender.tsx`) e grava `dist/index.html`, `dist/calculadora/index.html` e `dist/faltas/index.html`. Quem não roda JavaScript (prévias de link, vários robôs de busca e de IA) lê o conteúdo inteiro; para as pessoas, a página aparece antes de o app carregar. O `main.tsx` espera o código da página e o React assume o lugar sem piscar. Com alguém logado, a inicial pronta fica escondida e o app entra direto.
- **Título, descrição e dados estruturados** de cada página ficam em `src/lib/seo.ts`, com as perguntas do `FAQPage`: na inicial são as da lista de dúvidas; nas calculadoras, os títulos das seções de `src/pages/Tools.tsx` (mudou o texto lá, muda aqui). O build troca o bloco `<!--seo-->` do `index.html` pelo de cada página e gera o `sitemap.xml`. Página pública nova: entra em `PAGES` (`seo.ts`), em `VIEWS` (`prerender.tsx`), em `TOOLS` (`App.tsx`) e nos `rewrites` do `vercel.json`.
- `public/robots.txt`, `public/llms.txt` (resumo do site para modelos de linguagem) e `public/og.png` (imagem da prévia de link, 1200×630) são arquivos estáticos.
- As contas das calculadoras estão em `src/lib/calc.ts`, sobre as regras de `src/lib/grades.ts`.
- **WebMCP** (`src/lib/webmcp.ts`): em navegador com a API (`document.modelContext`), o site registra ferramentas que o assistente do navegador chama direto, sem ler a tela. Abertas: `calcular_nota_ifrn`, `calcular_faltas_ifrn` e `abrir_tela`. Com alguém logado: `minhas_materias`, `posso_faltar`, `aulas_do_dia`, `proximos_prazos` e `buscar_servidor`, que só leem e respondem com os dados da própria pessoa (as mesmas matérias que a tela mostra, via `src/lib/agent.ts`). O código só é baixado onde a API existe.

## Conector do Claude (MCP)

`https://supaco.vercel.app/mcp` é um servidor MCP remoto: no Claude, em **Configurações > Conectores > Adicionar conector personalizado**, cole esse endereço e entre com a conta do SUAP. Depois dá para perguntar no chat coisas como "que aulas tenho hoje?" ou "quanto preciso em Física?".

- Ferramentas (todas só leem): `aulas_do_dia`, `horario_da_semana`, `minhas_notas`, `posso_faltar`, `proximas_avaliacoes`, `calendario_academico`, `meu_curso`, `mensagens_do_suap` e `buscar_servidor`. As contas de nota e horário são as de `src/lib/grades.ts` e `src/lib/schedule.ts`.
- Arquivos: `api/mcp.ts` (JSON-RPC sem sessão), `api/oauth/*` (descoberta, cadastro dinâmico do cliente, tela de login e tokens) e `api/_lib/*`.
- **Sem banco.** O código de login e os tokens são o próprio conteúdo lacrado (AES-256-GCM com a `MCP_SECRET` do Vercel): o access token carrega o access do SUAP e vence junto com ele; o refresh token carrega o refresh do SUAP. Trocar a `MCP_SECRET` desconecta todo mundo.
- **Login.** Por padrão, matrícula e senha numa página do Supaco, que vão direto para `/api/token/pair`. "Manter conectado" põe a senha, lacrada, dentro do refresh token, para entrar de novo quando a sessão do SUAP vencer; sem marcar, nada da senha fica. Com `SUAP_CLIENT_ID` e `SUAP_CLIENT_SECRET` (app OAuth do SUAP com retorno `https://supaco.vercel.app/api/oauth/suap-callback`), a página também oferece "Entrar pelo site do SUAP"; `SUAP_SCOPE` é opcional.
- O código só volta para o Claude (`claude.ai`, `claude.com`), o ChatGPT (`chatgpt.com`), o VS Code (`vscode.dev` ou `127.0.0.1`), o Cursor (`cursor://anysphere…`) ou para `localhost` (Claude Code). Outros destinos entram em `MCP_REDIRECT_HOSTS`, separados por vírgula.
- A tela `/conector` (`src/pages/Connector.tsx`, em Você › Atalhos e no trilho lateral) mostra o endereço e o passo a passo para Claude, ChatGPT, Cursor e VS Code.
- As datas usam o fuso de Pau dos Ferros (`America/Fortaleza`).

## Notificações

- **O que vira notificação** (`src/lib/novidades.ts`, a mesma regra no app e no servidor): nota nova, prova final, falta nova, "não pode mais faltar" (uma vez ao chegar no limite e outra se passar), situação final da matéria e mensagem nova do SUAP. Cada novidade tem uma chave (`nota:<diário>:<etapa>`, `limite:<diário>:zerou`…), e o banco guarda cada chave uma vez só por matrícula.
- **Lista**: `/notificacoes`, paginada, com lida ou não lida. A página inicial mostra só uma linha com quantas há.
- **Banco**: Postgres no Neon (plano grátis, ligado ao projeto pela integração da Vercel: `DATABASE_URL`). Tabelas em `sql/notificacoes.sql`; para criar: `vercel env pull .env.local` e `npm run migrar`.
- **Preferências**: a tabela `preferencias` tem uma linha por matrícula (tema, humor, figurinhas, tipos de aviso, correções de horário), só com o que difere do padrão. O app lê e grava primeiro no `localStorage` (`src/lib/sync.ts`); a cópia do banco vem de carona na lista de notificações, só quando a versão mudou, e as gravações são juntadas por 2 s.
- **API**: `api/notificacoes.ts` (a pessoa prova quem é com o próprio token do SUAP, como em `api/pessoal.ts`).
- **Push** (Web Push): `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` no Vercel; o service worker (`public/sw.js`) mostra o aviso e abre a tela certa. Só nota nova, prova final, situação final e falta no limite mandam push; o resto fica só na lista. No iPhone, só com o Supaco instalado na tela de início.
- **Com o app fechado**: quem liga "Conferir com o app fechado" informa a senha do SUAP uma vez e o servidor abre uma sessão própria (lacrada com a `MCP_SECRET` em `contas.sessao`; com "não pedir a senha de novo", a senha vai junto, lacrada). `api/cron.ts` confere o SUAP e manda o push. Roda pelo cron da Vercel (uma vez por dia, limite do plano grátis) e pelo GitHub Actions (`.github/workflows/conferir-suap.yml`, a cada 2 horas das 7h às 23h), os dois com a `CRON_SECRET`.
- **Testes**: `npm test` (com banco, SUAP e push falsos). Com `node --env-file=.env.local …` o `tests/db-integracao.test.mjs` também roda as consultas no Neon, com uma matrícula de teste que é apagada no fim.

## App instalável (PWA)

- `public/sw.js` guarda o app inteiro no aparelho (a lista de arquivos e a versão são preenchidas no build pelo plugin `sw-precache` do `vite.config.ts`), então ele abre na hora e sem internet em qualquer rota. As calculadoras saem do cache com o HTML delas; as outras rotas, com o da inicial.
- Deploy novo: o service worker baixa a versão em segundo plano e o app mostra "Tem versão nova do Supaco"; ela também assume sozinha na próxima vez que o app for aberto do zero.
- Ícones em `public/icons` (gerados a partir de `public/icon.svg`) e capturas da loja em `public/screenshots`, usadas na tela de instalação do Android/desktop.

## SIGAA (UFRN e UFERSA, em teste)

Quem estuda na UFRN ou na UFERSA conecta pela página `/sigaa`, no computador. A pessoa entra no site da própria universidade, e o Supaco lê as telas do aluno e interpreta tudo no navegador (`src/lib/sigaa/`). A senha não passa pelo Supaco, e as notas e faltas não passam pelo servidor. Há dois jeitos, com o mesmo leitor (`extensao/busca.js` e `extensao/leitor.js`):

- **Favorito "Levar ao Supaco"** (padrão): nada para instalar. É um link guardado na barra de favoritos (`scripts/favorito.js`) que só roda quando a pessoa clica nele dentro do SIGAA e entrega as páginas à aba do Supaco. Para atualizar os dados, ela clica de novo.
- **Extensão** (pasta `extensao/`): atualiza sozinha. Só tem acesso a `sigaa.ufrn.br` e `sigaa.ufersa.edu.br`; as páginas de login ficam em outros endereços.

Outros detalhes:

- `npm run extensao` gera `public/extensao/supaco-sigaa.zip` e `src/lib/sigaa/favorito.gen.ts`; rode depois de mudar algo em `extensao/` ou `scripts/favorito.js` (um teste confere). Quem já guardou o favorito continua com o código antigo até arrastar de novo.
- A primeira leitura inclui os semestres anteriores do mesmo ano, que a retrospectiva usa. Eles são lidos uma vez só.
- A estrutura das páginas segue o [sigaa-mcp](https://github.com/Pedromaia0/sigaa-mcp) (UFRN) e o [mcp-sigaa-ufersa](https://github.com/allefrodrigo/mcp-sigaa-ufersa) (UFERSA), ambos com licença MIT.
- `tests/sigaa-falso.mjs` é um SIGAA de mentira com a estrutura das páginas, usado nos testes da leitura.
- As regras de nota e os horários de cada instituição ficam em `src/lib/instituicao.ts` e `src/lib/schedule.ts`.
