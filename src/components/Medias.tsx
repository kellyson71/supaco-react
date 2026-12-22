// O topo da aba Matérias: cada matéria é uma coluna até a média, com a linha da aprovação passando por trás de todas.
// Quem está acima da linha está passando, e isso se vê sem ler nada. Os filtros apagam as colunas que ficam de fora.
import { m } from 'motion/react';
import { absenceLevel, currentAverage, PASS } from '../lib/grades';
import { subjectTone, type Subject } from '../lib/suap';
import { siglaDaMateria } from '../lib/sigla';
import { TONES } from '../lib/tones';
import { Link } from './Link';
import { cx, EMPHASIZED, Icon, spring } from './ui';

export function Medias({ list, dentro }: { list: Subject[]; dentro: (s: Subject) => boolean }) {
  return (
    <div className="relative">
      <ul className="flex h-52 gap-1.5 pr-10 sm:gap-2.5 sm:pr-13 lg:h-64">
        {list.map((s) => {
          const media = currentAverage(s), t = TONES[subjectTone(s)], nivel = absenceLevel(s), aceso = dentro(s);
          const falta = nivel === 'critical' || nivel === 'over';
          return (
            <m.li key={s.code} layout transition={spring} className="h-full min-w-0 flex-1">
              <Link to={`/disciplinas/${s.code}`} label={`${s.name}: ${media === null ? 'sem nota' : `média ${Math.round(media)}`}${falta ? ', faltas no limite' : ''}`}
                className={cx('group flex h-full flex-col rounded-2xl transition-opacity duration-300', !aceso && 'opacity-25')}>
                <span className="relative flex min-h-0 flex-1 items-end rounded-2xl bg-surface-container-high">
                  <span aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-on-surface/60" style={{ bottom: `${PASS}%` }} />
                  <m.span className={cx('relative flex w-full items-end justify-center overflow-hidden rounded-2xl pb-3 lg:pb-4 transition-[filter] group-hover:brightness-110', media === null ? 'text-on-surface-variant' : cx(t.color, t.on))}
                    initial={{ height: '0%' }} animate={{ height: `${Math.max(18, media ?? 18)}%` }} transition={{ duration: 0.8, ease: EMPHASIZED }}>
                    <span className="num text-xl sm:text-2xl lg:text-4xl">{media === null ? '–' : Math.round(media)}</span>
                  </m.span>
                  {falta && <span className="absolute -top-1.5 -right-1 grid size-6 place-items-center rounded-full bg-error text-on-error"><Icon name="event_busy" size={15} fill /></span>}
                </span>
                <span className="mt-2 block truncate text-center text-xs leading-4 font-semibold sm:text-sm sm:leading-5"><span className="lg:hidden">{siglaDaMateria(s.name)}</span><span className="max-lg:hidden">{s.name}</span></span>
              </Link>
            </m.li>
          );
        })}
      </ul>
      {/* A nota da linha, na ponta dela */}
      <div aria-hidden className="pointer-events-none absolute top-0 right-0 bottom-6 w-9 sm:bottom-7 sm:w-11">
        <div className="absolute inset-x-0 border-t-2 border-dashed border-on-surface/60" style={{ bottom: `${PASS}%` }}>
          <span className="num absolute top-0 right-0 -translate-y-1/2 rounded-full bg-on-surface px-2 py-1.5 text-[13px] text-surface sm:text-[15px]">{PASS}</span>
        </div>
      </div>
    </div>
  );
}
