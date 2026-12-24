import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { ApiError } from '../lib/api';
import { mandarSugestao } from '../lib/uso';
import { TIPOS_SUGESTAO, type TipoSugestao } from '../lib/painel';
import { telaDe } from '../lib/telas';
import { Button, Card, cx, EMPHASIZED, Icon, TopTitle } from '../components/ui';

const TIPOS: { id: TipoSugestao; icon: string; dica: string }[] = [
  { id: 'bug', icon: 'bug_report', dica: 'Algo quebrou, sumiu ou está errado' },
  { id: 'ideia', icon: 'lightbulb', dica: 'Uma ideia para o app ficar melhor' },
  { id: 'outro', icon: 'chat', dica: 'Elogio, dúvida ou qualquer outra coisa' },
];
const MAX = 2000;

/** Uma caixa para mandar sugestões e problemas direto para quem faz o app. Chega no painel de administração. */
export function Sugestao() {
  const [tipo, setTipo] = useState<TipoSugestao>('bug');
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'feito'>('livre');
  const [erro, setErro] = useState('');
  // Quem chega por um atalho de outra tela traz o endereço dela em ?de=
  const de = new URLSearchParams(window.location.search).get('de') ?? '';

  const enviar = async () => {
    if (texto.trim().length < 3) { setErro('Escreva um pouco mais.'); return; }
    setEstado('enviando'); setErro('');
    try {
      await mandarSugestao({ tipo, texto, tela: telaDe(de) ?? '' });
      setEstado('feito');
    } catch (e) {
      setErro(e instanceof ApiError && e.status === 429 ? 'Você já mandou muitas hoje. Tente de novo amanhã.' : navigator.onLine ? 'Não deu para enviar. Tente de novo.' : 'Sem internet agora. Tente quando voltar.');
      setEstado('livre');
    }
  };

  return (
    <>
      <TopTitle sub="Você" title="Sugestões e problemas" />
      <AnimatePresence mode="wait" initial={false}>
        {estado === 'feito' ? (
          <m.div key="feito" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EMPHASIZED }}>
            <Card className="flex max-w-xl flex-col items-start gap-4 rounded-3xl p-8">
              <span className="grid size-14 place-items-center rounded-full bg-success-container text-on-success-container"><Icon name="check" size={30} /></span>
              <div>
                <h2 className="text-2xl font-semibold">Recebido, valeu!</h2>
                <p className="mt-1 text-on-surface-variant">Cada mensagem é lida. Se for um problema, a correção chega sozinha numa próxima versão.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="tonal" icon="edit" onClick={() => { setTexto(''); setEstado('livre'); }}>Mandar outra</Button>
                <Button variant="text" to="/voce">Voltar</Button>
              </div>
            </Card>
          </m.div>
        ) : (
          <m.form key="form" className="flex max-w-xl flex-col gap-6" onSubmit={(e) => { e.preventDefault(); void enviar(); }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <fieldset>
              <legend className="mb-3 text-on-surface-variant">Sobre o que é?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {TIPOS.map((t) => {
                  const on = tipo === t.id;
                  return (
                    <label key={t.id} className={cx('flex cursor-pointer flex-col gap-3 rounded-2xl p-4 outline-offset-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                      on ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-low hover:bg-surface-container')}>
                      <input type="radio" name="tipo" value={t.id} checked={on} onChange={() => setTipo(t.id)} className="sr-only" />
                      <Icon name={t.icon} size={28} fill={on} />
                      <span><span className="block font-semibold">{TIPOS_SUGESTAO[t.id]}</span><span className={cx('mt-0.5 block text-sm', on ? 'opacity-80' : 'text-on-surface-variant')}>{t.dica}</span></span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div>
              <label htmlFor="texto-sugestao" className="mb-2 block text-on-surface-variant">{tipo === 'bug' ? 'O que aconteceu? Se puder, diga em que tela e o que você tocou antes.' : 'Conta pra gente'}</label>
              <textarea id="texto-sugestao" value={texto} maxLength={MAX} rows={6} onChange={(e) => { setTexto(e.target.value); setErro(''); }}
                className={cx('w-full resize-y rounded-2xl border bg-transparent p-4 text-base outline-none', erro ? 'border-error' : 'border-outline focus:border-2 focus:border-primary')} />
              <p className="mt-1 flex justify-between gap-4 px-1 text-xs text-on-surface-variant" aria-live="polite">
                <span className={erro ? 'text-error' : undefined}>{erro || 'Vai junto a sua matrícula, para dar para entender o caso. Nada de nota ou falta.'}</span>
                <span className="tabular">{texto.length}/{MAX}</span>
              </p>
            </div>
            <Button type="submit" icon="send" disabled={estado === 'enviando'} className="self-start">{estado === 'enviando' ? 'Enviando…' : 'Enviar'}</Button>
          </m.form>
        )}
      </AnimatePresence>
    </>
  );
}
