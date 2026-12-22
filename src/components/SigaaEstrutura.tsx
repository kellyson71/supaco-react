import { useState } from 'react';
import { baixarEstrutura } from '../lib/sigaa/fonte';
import { Button } from './ui';

/** Baixa o esqueleto das páginas do SIGAA. O arquivo só sai do computador se a pessoa mandar para alguém. */
export default function SigaaEstrutura() {
  const [estado, setEstado] = useState('');
  const [indo, setIndo] = useState(false);
  const baixar = async () => {
    setIndo(true); setEstado('Lendo o SIGAA…');
    try { await baixarEstrutura((p) => setEstado(`Lendo ${p.feito} de ${p.total}`)); setEstado('Arquivo baixado. Mande para quem cuida do Supaco.'); } catch (e) { setEstado((e as Error).message); }
    setIndo(false);
  };
  return (
    <div className="rounded-sm bg-surface-container p-4">
      <p>Algum dado veio errado?</p>
      <p className="mt-0.5 text-sm text-on-surface-variant">Baixe a estrutura das páginas para consertarmos a leitura. O arquivo vai sem nomes, notas ou matrícula.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3"><Button size="sm" variant="tonal" icon="download" disabled={indo} onClick={baixar}>Baixar a estrutura</Button><span role="status" className="text-sm">{estado}</span></div>
    </div>
  );
}
