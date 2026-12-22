// Diz o que fazer quando os dados do SIGAA precisam de uma leitura nova. Os guardados continuam na tela.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { SigaaId } from '../lib/instituicao';
import { session } from '../lib/api';
import { leitorAntigo, pedidoDoFavorito, problemaDoSigaa, receber, ultimaLeitura, vencer } from '../lib/sigaa/fonte';
import { abrirLogin, abrirSigaa, aoEntrar, ouvirFavorito, type Passo } from '../lib/sigaa/ponte';
import { refreshAll } from '../lib/store';
import { usePath } from '../lib/router';
import { aceitaExtensao } from '../lib/navegador';
import { paraExtensao } from '../lib/sigaa/modo';
import { SigaaJeitos } from './SigaaJeitos';
import { Button, Icon } from './ui';

const NO_CELULAR = matchMedia('(pointer: coarse)').matches && innerWidth < 900;
const deNovo = () => { vencer(); void refreshAll(); };

export default function SigaaAviso() {
  const p = useSyncExternalStore(problemaDoSigaa.ouvir, problemaDoSigaa.ler);
  const [passo, setPasso] = useState<Passo | null>(null);
  const [erro, setErro] = useState('');
  const path = usePath();
  useEffect(() => aoEntrar((entrou) => { if (entrou) deNovo(); }), []);
  useEffect(() => ouvirFavorito({
    comecou: (fonte) => { setErro(''); return pedidoDoFavorito(fonte); },
    passo: setPasso,
    paginas: (paginas, fonte) => { setPasso(null); try { receber(paginas, fonte); void refreshAll(); } catch (e) { setErro((e as Error).message); } },
    falhou: (e) => { setPasso(null); setErro(e.message); },
  }), []);
  if (!p && !passo && !erro) return leitorAntigo() && !NO_CELULAR ? (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-tertiary-container px-4 py-3 text-on-tertiary-container">
      <Icon name="event_repeat" size={22} />
      <p className="min-w-0 flex-1 basis-60 text-[15px]">Saiu uma versão nova do botão “Levar ao Supaco” e da extensão, que também lê o semestre que já fechou.</p>
      <Button size="sm" to="/sigaa">Trocar agora</Button>
    </div>
  ) : null;
  // Notas paradas: em Hoje, as duas saídas aparecem em cena; nas outras telas basta a faixa
  if (p?.motivo === 'favorito' && !passo && !erro && !NO_CELULAR && path === '/') return (
    <section aria-label="Atualizar o SIGAA" className="mb-6 max-w-[760px]">
      <h2 className="mb-3 text-[22px] leading-7 font-semibold tracking-tight">Suas notas estão paradas desde {new Date(ultimaLeitura() ?? Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</h2>
      <SigaaJeitos clicar={() => void abrirSigaa(session.fonte as SigaaId)} sozinho={aceitaExtensao ? paraExtensao : undefined} />
    </section>
  );
  const fonte = session.fonte as SigaaId, precisa = p?.motivo === 'favorito' || p?.motivo === 'extensao' || !p;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-warning-container px-4 py-3 text-on-warning-container">
      <Icon name={passo ? 'sync' : 'cloud_off'} size={22} />
      <p className="min-w-0 flex-1 basis-60 text-[15px]">{passo ? `Lendo o SIGAA: ${passo.feito} de ${passo.total}` : erro || <>{p!.message} {!/formato|favorito/.test(p!.motivo) && 'Você está vendo a última leitura.'}</>}</p>
      {passo ? null : p?.motivo === 'extensao' ? <Button size="sm" to="/sigaa">Conectar de novo</Button>
        : precisa ? <Button size="sm" icon="open_in_new" onClick={() => void abrirSigaa(fonte)}>Abrir o SIGAA</Button>
        : <Button size="sm" onClick={() => (p?.motivo === 'login' ? void abrirLogin(fonte).catch(() => {}) : deNovo())}>{p?.motivo === 'login' ? 'Entrar no SIGAA' : 'Tentar de novo'}</Button>}
    </div>
  );
}
