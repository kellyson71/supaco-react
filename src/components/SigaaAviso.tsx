// Quando a leitura do SIGAA falha, os dados guardados continuam na tela e esta linha diz o que fazer.
import { useEffect, useSyncExternalStore } from 'react';
import { problemaDoSigaa, vencer } from '../lib/sigaa/fonte';
import { abrirLogin, aoEntrar } from '../lib/sigaa/ponte';
import { refreshAll } from '../lib/store';
import { Button, Icon } from './ui';

const deNovo = () => { vencer(); void refreshAll(); };

export default function SigaaAviso() {
  const p = useSyncExternalStore(problemaDoSigaa.ouvir, problemaDoSigaa.ler);
  useEffect(() => aoEntrar((entrou) => { if (entrou) deNovo(); }), []);
  if (!p) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-warning-container px-4 py-3 text-on-warning-container">
      <Icon name="cloud_off" size={22} />
      <p className="min-w-0 flex-1 basis-60 text-[15px]">{p.message} {p.motivo !== 'formato' && 'Você está vendo a última leitura.'}</p>
      {p.motivo === 'extensao' ? <Button size="sm" to="/sigaa">Instalar</Button> : <Button size="sm" onClick={() => (p.motivo === 'login' ? void abrirLogin().catch(() => {}) : deNovo())}>{p.motivo === 'login' ? 'Entrar no SIGAA' : 'Tentar de novo'}</Button>}
    </div>
  );
}
