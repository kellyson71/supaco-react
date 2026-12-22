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
