-- Notificações do Supaco (Postgres no Neon). Rodar com: node --env-file=.env.local scripts/migrar.mjs
-- Pode rodar de novo sem estragar nada: só cria o que ainda não existe.

create table if not exists notificacoes (
  id         bigserial primary key,
  matricula  text not null,
  tipo       text not null,            -- nota | final | falta | limite | situacao | mensagem
  titulo     text not null,
  corpo      text not null default '',
  link       text,
  chave      text not null,            -- a mesma novidade vista no app e no servidor tem a mesma chave
  criada_em  timestamptz not null default now(),
  lida_em    timestamptz,
  unique (matricula, chave)
);
create index if not exists notificacoes_lista on notificacoes (matricula, id desc);
create index if not exists notificacoes_nao_lidas on notificacoes (matricula) where lida_em is null;

create table if not exists push_inscricoes (
  endpoint   text primary key,
  matricula  text not null,
  p256dh     text not null,
  auth       text not null,
  falhas     int not null default 0,
  criada_em  timestamptz not null default now()
);
create index if not exists push_inscricoes_matricula on push_inscricoes (matricula);

-- Quem ligou "conferir o SUAP com o app fechado". `sessao` é a sessão própria do servidor no SUAP,
-- lacrada com a MCP_SECRET (AES-256-GCM): sem a chave da Vercel, o banco sozinho não abre nada.
create table if not exists contas (
  matricula    text primary key,
  sessao       text not null,
  retrato      jsonb,
  conferida_em timestamptz,
  erro         text,
  criada_em    timestamptz not null default now()
);

-- Preferências de cada pessoa (tema, humor, figurinhas, tipos de aviso, correções de horário): uma linha por matrícula,
-- só com o que difere do padrão. `versao` sobe a cada gravação, para o app baixar a linha só quando ela mudou.
create table if not exists preferencias (
  matricula     text primary key,
  dados         jsonb not null default '{}'::jsonb,
  versao        int not null default 1,
  atualizada_em timestamptz not null default now()
);

-- Quem usa o Supaco: o mínimo para saber de que campus, curso e turma vem o uso. Sem nome, sem nota e sem falta.
-- Quem desliga "Contar meu uso" sai daqui, e "Apagar meus dados" limpa todas as tabelas da matrícula.
create table if not exists pessoas (
  matricula  text primary key,
  campus     text not null default '',
  curso      text not null default '',
  ingresso   text not null default '',   -- "2025.1", tirado da matrícula: com o curso e o turno, diz a turma
  periodo    smallint,
  turno      text not null default '',   -- Matutino | Vespertino | Noturno
  aparelho   text not null default '',   -- celular | computador, o último usado
  instalado  boolean not null default false,
  criada_em  timestamptz not null default now(),
  vista_em   timestamptz not null default now()
);
create table if not exists visitas (
  matricula  text not null,
  dia        date not null,
  primary key (matricula, dia)
);
create index if not exists visitas_dia on visitas (dia);

-- Quantas vezes cada tela ou recurso foi usado, por dia e campus. Não guarda quem usou.
create table if not exists uso (
  dia     date not null,
  campus  text not null default '',
  nome    text not null,
  vezes   int not null default 0,
  primary key (dia, campus, nome)
);

-- De onde a pessoa veio na primeira vez (src/lib/funil.ts), para saber se quem vem de cada lugar volta.
alter table pessoas add column if not exists origem text not null default '';

-- Quantos aparelhos chegaram, tocaram em entrar, entraram e assistiram à retrospectiva, por dia. Não guarda quais.
create table if not exists funil (
  dia     date not null,
  origem  text not null,
  porta   text not null,
  passo   text not null,
  vezes   int not null default 0,
  primary key (dia, origem, porta, passo)
);

-- A foto do SUAP de quem usa, só o endereço, para o painel mostrar quem é cada matrícula.
alter table pessoas add column if not exists foto text not null default '';

-- Sugestões e problemas que as pessoas mandam pelo app (/sugestao). "Apagar meus dados" também limpa estas.
create table if not exists sugestoes (
  id         bigint generated always as identity primary key,
  matricula  text not null,
  tipo       text not null,              -- bug | ideia | outro
  texto      text not null,
  tela       text not null default '',   -- de onde a pessoa veio, se veio de alguma tela conhecida
  aparelho   text not null default '',
  criada_em  timestamptz not null default now()
);
create index if not exists sugestoes_criada on sugestoes (criada_em desc);
