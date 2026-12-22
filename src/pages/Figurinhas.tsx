import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { amar, banir, useAlbum } from '../lib/figurinhas';
import { MEMES } from '../lib/memes';
import { memesOn, setVibe, useVibe } from '../lib/vibe';
import { Fill } from '../components/Fill';
import { Figurinha } from '../components/Figurinha';
import { Button, Card, CountUp, cx, Empty, Icon, spring, TopTitle } from '../components/ui';

const TODAS = Object.keys(MEMES);

/** Dica de onde cada figurinha costuma aparecer, para quem quer completar o álbum. */
const DICAS: Record<string, string> = {
  'falte-aula-filho': 'tenha falta sobrando', 'falte-meu-filho': 'tenha muita falta sobrando', 'falte-amanha': 'pergunte sobre amanhã', caralho: 'gaste falta rápido demais',
  'senhor-cinema': 'queira faltar perto de prova', 'fim-nao-esta-proximo': 'comece o semestre', 'fim-esta-proximo': 'chegue à reta final', reflita: 'fique no quase',
  'alem-do-infinito': 'passe do limite (não faça isso)', arrogante: 'tire notas altas', 'nao-sobrou-nada': 'zere as faltas', 'baixo-em-disposicao': 'espere as férias',
  'to-cansado-pai': 'tenha aula cedo', 'como-vamos-contar-pra-ele': 'complique sua vida', 'como-vou-me-adaptar': 'tenha um dia cheio', 'calma-meu-patrao': 'falte duas seguidas',
  tragico: 'vá mal numa matéria', 'e-os-guri': 'precise de muita nota', 'probabilidade-fe': 'dependa de um milagre', 'bom-argumento': 'peça de novo depois do não',
  'vai-se-atrever': 'ameace a sequência de presença', 'homem-de-fe': 'vá para a prova final', 'evento-canonico': 'deixe tarefa vencer', 'chega-acabou-a-graca': 'abuse da sorte',
  'quem-nao-arrisca': 'arrisque', 'nao-ha-razoes-pra-sorrir': 'tenha uma semana ruim', 'eu-faria-esse-acordo': 'receba uma boa proposta',
};

/** Tortinhas, cada uma do seu jeito, como coladas à mão. */
const giro = (i: number) => [-4, 3, -2, 5, -5, 2][i % 6];

export function Figurinhas() {
  const vibe = useVibe();
  const { vistas, amei, nao } = useAlbum();
  const [aberta, setAberta] = useState<string | null>(null);
  const tenho = vistas.filter((id) => TODAS.includes(id)).length;

  if (!memesOn(vibe)) {
    return (
      <>
        <TopTitle sub="Você" title="Álbum de figurinhas" />
        <Card className="rounded-2xl">
          <Empty icon="style" title="O álbum faz parte do modo zueira" action={<Button icon="celebration" onClick={() => setVibe({ tone: 'zueira', memes: true, asked: true })}>Ligar a zueira</Button>}>
            Os memes que aparecem pelo app vão sendo colados aqui.
          </Empty>
        </Card>
      </>
    );
  }

  return (
    <>
      <TopTitle sub="Você" title="Álbum de figurinhas" />
      <div className="relative mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 overflow-hidden rounded-2xl bg-tertiary-container p-6 text-on-tertiary-container md:p-8">
        <Fill value={tenho / TODAS.length} />
        <p className="relative flex items-baseline gap-2.5"><span className="num text-[clamp(4.5rem,10vw,8rem)]"><CountUp value={tenho} /></span><span className="num text-2xl md:text-4xl">de {TODAS.length}</span></p>
        <p className="relative max-w-sm text-[17px] leading-6 font-medium text-pretty">
          {tenho === TODAS.length ? 'álbum completo. põe no currículo' : tenho === 0 ? 'álbum vazio. pergunta se dá pra faltar que a primeira vem' : 'aparecem conforme sua vida acadêmica melhora. ou piora'}
        </p>
      </div>

      <ul className="grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 md:gap-x-7 lg:grid-cols-6">
        {TODAS.map((id, i) => {
          const tem = vistas.includes(id);
          return (
            <li key={id}>
              {tem ? (
                <m.button onClick={() => setAberta(aberta === id ? null : id)} aria-expanded={aberta === id} aria-label={MEMES[id]} whileHover={{ rotate: 0, scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  initial={false} animate={{ rotate: giro(i) }} transition={spring} className="relative block aspect-square w-full">
                  <Figurinha id={id} alt="" className={cx('size-full', nao.includes(id) && 'opacity-40 grayscale')} />
                  {amei.includes(id) && <span className="absolute -top-2 -right-2 flex size-9 items-center justify-center rounded-full bg-error text-on-error"><Icon name="favorite" size={20} fill /></span>}
                </m.button>
              ) : (
                <div className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-outline-variant p-2.5 text-center text-on-surface-variant">
                  <Icon name="lock" size={20} className="opacity-70" />
                  <span className="text-[13px] leading-[1.2] text-balance">{DICAS[id]}</span>
                </div>
              )}
              <AnimatePresence initial={false}>
                {tem && aberta === id && (
                  <m.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                    <div className="flex justify-center gap-1 pt-3">
                      <button onClick={() => banir(id)} aria-pressed={nao.includes(id)} aria-label="Sem graça: não mostrar mais" title="Sem graça: não mostrar mais" className={cx('state flex size-11 items-center justify-center rounded-full', nao.includes(id) && 'bg-surface-container-highest')}><Icon name="thumb_down" size={22} fill={nao.includes(id)} /></button>
                      <button onClick={() => amar(id)} aria-pressed={amei.includes(id)} aria-label="Amei: mostrar mais" title="Amei: mostrar mais" className={cx('state flex size-11 items-center justify-center rounded-full', amei.includes(id) && 'bg-error-container text-on-error-container')}><Icon name="favorite" size={22} fill={amei.includes(id)} /></button>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </>
  );
}
