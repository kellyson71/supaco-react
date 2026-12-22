import { m } from 'motion/react';
import { daysBetween } from '../lib/dates';
import { subjectTone, type Subject } from '../lib/suap';
import { TONES } from '../lib/tones';
import { useVoz } from '../lib/vibe';
import { cx, Icon, Tap } from './ui';

/** O aviso na tela Hoje de que o semestre novo já tem matérias. */
export function Chegou({ subjects, inicio, now, label }: { subjects: Subject[]; inicio: Date | null; now: Date; label: string }) {
  const v = useVoz();
  const n = inicio ? daysBetween(now, inicio) : null;
  return (
    <Tap to="/semestre" className="isolate flex min-h-44 items-end justify-between gap-6 rounded-2xl bg-primary p-6 text-on-primary md:p-8">
      <span aria-hidden className="absolute inset-y-0 right-0 -z-10 flex w-3/5 md:right-20 items-end justify-end gap-1.5 p-3 opacity-90 max-md:opacity-30">
        {subjects.slice(0, 7).map((s, i) => <m.span key={s.code} initial={{ height: '0%' }} animate={{ height: `${36 + ((i * 37) % 60)}%` }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.15 + i * 0.07 }} className={cx('w-1/6 max-w-24 rounded-xl', TONES[subjectTone(s)].container)} />)}
      </span>
      <span>
        <span className="num block text-[clamp(3rem,8vw,6rem)]">{label}</span>
        <span className="mt-3 block max-w-[22rem] text-lg leading-6 font-semibold text-balance">{v(`Suas ${subjects.length} matérias já saíram${n !== null && n > 0 ? ` e as aulas começam em ${n} ${n === 1 ? 'dia' : 'dias'}` : ''}.`, `suas ${subjects.length} matérias saíram. respira e abre`)}</span>
      </span>
      <Icon name="arrow_forward" size={30} className="shrink-0 rounded-full bg-on-primary p-1 text-primary" />
    </Tap>
  );
}
