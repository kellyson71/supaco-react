// O SIGAA em Você: de quando são os dados, o botão de atualizar e a extensão, sempre à mão.
import { useEffect, useRef, useState } from 'react';
import { inst, type SigaaId } from '../lib/instituicao';
import { session } from '../lib/api';
import { conectar, ultimaLeitura } from '../lib/sigaa/fonte';
import { abrirLogin, abrirSigaa, aoEntrar, extensao, SigaaError, type Passo } from '../lib/sigaa/ponte';
import { refreshAll } from '../lib/store';
import { aceitaExtensao } from '../lib/navegador';
import { paraExtensao } from '../lib/sigaa/modo';
import { SigaaJeitos } from './SigaaJeitos';
import { Button, Icon } from './ui';

const NO_CELULAR = matchMedia('(pointer: coarse)').matches && innerWidth < 900;
const quando = (t: number) => {
  const min = Math.round((Date.now() - t) / 60_000), h = Math.round(min / 60), f = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  return min < 2 ? 'agora mesmo' : min < 60 ? f.format(-min, 'minute') : h < 24 ? f.format(-h, 'hour') : f.format(-Math.round(h / 24), 'day');
};

export default function SigaaCartao() {
  const [com, setCom] = useState<boolean | null>(null);
  const [passo, setPasso] = useState<Passo | null>(null);
  const [lendo, setLendo] = useState(false);
  const [recado, setRecado] = useState('');
  const pediu = useRef(false), fonte = session.fonte as SigaaId, em = ultimaLeitura();
  const ler = async () => {
    setLendo(true); setRecado(''); setPasso(null);
    try { await conectar(fonte, setPasso); await refreshAll(); } catch (e) {
      if (e instanceof SigaaError && e.motivo === 'login' && !pediu.current) {
        pediu.current = true; setRecado('Entre no SIGAA na aba que abriu.');
        await abrirLogin(fonte).catch(() => setRecado('A extensão não conseguiu abrir o SIGAA.'));
      } else setRecado((e as Error).message);
    }
    setLendo(false);
  };
  useEffect(() => {
    void extensao().then(setCom);
    return aoEntrar((entrou) => { if (!pediu.current) return; if (entrou) void ler().finally(() => { pediu.current = false; }); else { pediu.current = false; setRecado(''); } });
  }, []);
  const atualizar = () => { if (com) return void ler(); setRecado(abrirSigaa(fonte) ? 'No SIGAA, clique no favorito “Levar ao Supaco”.' : 'O navegador bloqueou a aba do SIGAA. Permita pop-ups para o Supaco.'); };
  const p = passo ? passo.feito / passo.total : 0;
  return (
    <section aria-label="Seu SIGAA" className="relative overflow-hidden rounded-2xl bg-tertiary-container p-5 text-on-tertiary-container">
      {lendo && <i aria-hidden className="absolute inset-0 origin-left bg-current opacity-10 transition-transform duration-500" style={{ transform: `scaleX(${p})` }} />}
      <div className="relative">
        <p className="flex items-center gap-2 font-medium"><Icon name="school" size={22} fill />SIGAA da {inst.sigla}</p>
        <p className="mt-3 text-[28px] leading-8 font-semibold tracking-tight">{lendo ? passo ? `Lendo ${passo.feito} de ${passo.total}` : 'Abrindo o SIGAA' : em ? `Lido ${quando(em)}` : 'Ainda não lido'}</p>
        {com && !lendo && <p className="mt-1.5 flex items-center gap-1.5 text-[15px] font-medium"><Icon name="extension" size={18} fill />A extensão atualiza sozinha</p>}
        <p role="status" className="mt-2 text-[15px] empty:hidden">{recado}</p>
        {NO_CELULAR ? <p className="mt-2 text-[15px]">Para atualizar, abra o Supaco no computador.</p> : (
          <div className="mt-4 flex flex-wrap gap-2">
            {com === false ? <div className="w-full max-w-[680px]"><SigaaJeitos clicar={atualizar} sozinho={aceitaExtensao ? paraExtensao : undefined} /></div>
              : <Button icon="sync" disabled={lendo || com === null} onClick={atualizar}>Atualizar agora</Button>}
          </div>
        )}
      </div>
    </section>
  );
}
