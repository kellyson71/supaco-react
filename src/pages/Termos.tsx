import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { onSessionChange, session } from '../lib/api';
import { apagarDados, setContaUso, useContaUso } from '../lib/uso';
import { ehSigaa, inst } from '../lib/instituicao';
import { sairDaConta } from '../lib/sair';
import { SectionHeader, Switch, TopTitle } from '../components/ui';
import { InfoRow, List, Row } from '../components/Linhas';

const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="max-w-prose">
    <h2 className="text-lg font-semibold">{titulo}</h2>
    <div className="mt-1.5 flex flex-col gap-2 text-[15px] leading-6 text-on-surface-variant text-pretty">{children}</div>
  </section>
);

/** Os termos de uso por extenso e, logo abaixo, as escolhas da pessoa sobre a conta e os dados. */
export function Termos() {
  const sigaa = ehSigaa();
  return (
    <>
      <TopTitle sub="Você" title="Termos de uso e privacidade" />
      <div className="grid gap-10 lg:grid-cols-[1fr_minmax(0,28rem)] lg:gap-16">
        <div className="flex flex-col gap-7">
          <Bloco titulo="O que é o Supaco">
            <p>Um projeto independente, feito por estudante. Não é o aplicativo oficial do IFRN nem de nenhuma instituição: ele usa a própria API do {inst.sistema} para mostrar os seus dados de um jeito mais rápido.</p>
            <p>É de graça, sem plano pago, sem anúncio e sem cadastro: você entra com a conta que já tem.</p>
          </Bloco>
          <Bloco titulo="Sua senha">
            <p>Ela fica entre você e o {inst.sistema}. Se você marcar “Manter conectado”, ela é guardada cifrada neste aparelho, para o app entrar de novo sozinho quando o {inst.sistema} encerrar a sessão.</p>
          </Bloco>
          <Bloco titulo="O que fica no seu aparelho">
            <p>Suas notas, faltas, horários e o resto do que vem do {inst.sistema} ficam salvos no aparelho, para o app abrir rápido e até sem internet. Sair da conta apaga esses dados daqui.</p>
          </Bloco>
          {!sigaa && <Bloco titulo="O que fica no servidor">
            <p>Suas notificações, suas preferências, suas figurinhas e, se você ligou os avisos com o app fechado, a sessão que ele usa para conferir o {inst.sistema} por você.</p>
            <p>Se “Contar meu uso” estiver ligado, também seu campus, curso, turma, o endereço da sua foto no {inst.sistema}, por onde você chegou (Instagram, por exemplo), os dias em que abriu o app e quantas vezes cada tela é aberta. Notas e faltas ficam de fora dessa conta.</p>
            <p>As sugestões e os problemas que você mandar pelo app ficam guardados com a sua matrícula, para dar para entender cada caso.</p>
            <p>Você pode apagar tudo isso quando quiser, aqui mesmo. No {inst.sistema} nada muda.</p>
          </Bloco>}
        </div>
        {!sigaa && (
          <div>
            <SectionHeader title="Suas escolhas" />
            <List>
              <KeepLoginRow />
              <UsoRow />
              <ApagarRow />
            </List>
          </div>
        )}
      </div>
    </>
  );
}

function KeepLoginRow() {
  const keeps = useSyncExternalStore(onSessionChange, () => session.keepsLogin);
  // Religar exige a senha, e ela só passa pelo app na tela de login
  if (!keeps) return <InfoRow icon="key" label="Manter conectado" sub="Desligado · para ligar, saia e entre de novo com a opção marcada" />;
  return (
    <InfoRow icon="key" label="Manter conectado" sub="Senha cifrada neste aparelho · o app entra de novo sozinho quando o SUAP encerra a sessão"
      right={<Switch on onChange={() => session.forgetPassword()} label="Manter conectado" />} />
  );
}

/** O que o servidor sabe sobre o uso, dito por extenso, e a chave para sair da conta. */
function UsoRow() {
  const on = useContaUso();
  return (
    <InfoRow icon="query_stats" label="Contar meu uso" sub={on ? 'Ligado · campus, curso, turma, foto, dias de uso e telas abertas, sem notas nem faltas' : 'Desligado · você não entra na contagem de uso'}
      right={<Switch on={on} onChange={setContaUso} label="Contar meu uso" />} />
  );
}

/** Pede confirmação na própria linha, apaga no servidor e só então sai da conta. */
function ApagarRow() {
  const [estado, setEstado] = useState<'' | 'confirma' | 'indo' | 'erro'>('');
  const apagar = async () => {
    setEstado('indo');
    try { await apagarDados(); sairDaConta(); } catch { setEstado('erro'); }
  };
  if (!estado) return <Row onClick={() => setEstado('confirma')} icon="delete_forever" label="Apagar meus dados" sub="Tudo que o Supaco guarda no servidor sobre você" danger />;
  return (
    <div role="group" aria-label="Apagar meus dados" className="rounded-sm bg-error-container p-5 text-on-error-container">
      <p className="text-lg font-semibold">Apagar tudo do servidor?</p>
      <p className="mt-1.5 text-sm leading-5 text-pretty">Somem suas notificações, preferências, figurinhas, a sessão de conferência e o registro de uso. Você também sai da conta neste aparelho. No SUAP nada muda. Se entrar de novo, começa do zero.</p>
      {estado === 'erro' && <p role="alert" className="mt-2 text-sm font-semibold">O servidor não respondeu, e nada foi apagado. Tente de novo.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={estado === 'indo'} onClick={apagar} className="state inline-flex h-11 items-center gap-2 rounded-full bg-error px-5 font-semibold text-on-error disabled:opacity-60">{estado === 'indo' ? 'Apagando' : 'Apagar'}</button>
        <button type="button" disabled={estado === 'indo'} onClick={() => setEstado('')} className="state inline-flex h-11 items-center rounded-full px-5 font-semibold">Cancelar</button>
      </div>
    </div>
  );
}
