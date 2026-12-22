// O ano em 365 dias, para tocar: cada dia conta o que aconteceu nele.
import { useEffect, useState, type CSSProperties } from 'react';
import { m } from 'motion/react';
import { inst } from '../lib/instituicao';
import { parseDay } from '../lib/dates';
import type { DiaDoAno, EstadoDoDia } from '../lib/trofeus';
import type { Aula } from '../lib/suap';
import { useVoz } from '../lib/vibe';
import { AnoInteiro, COR_DO_DIA } from './AnoInteiro';
import { cx } from './ui';

const NOMES: [EstadoDoDia, string, string][] = [['aula', 'dia com aula', 'dias com aula'], ['falta', 'dia com falta', 'dias com falta'], ['feriado', 'feriado', 'feriados'], ['livre', 'dia livre', 'dias livres']];

export function MapaDoAno({ ano, dias, aulas, feriados }: { ano: number; dias: DiaDoAno[]; aulas: Aula[]; feriados: { date: string; name: string }[] }) {
  const v = useVoz();
  const [dia, setDia] = useState<DiaDoAno | null>(null), [foco, setFoco] = useState<EstadoDoDia | null>(null);
  const [deitado, setDeitado] = useState(() => matchMedia('(min-width: 900px)').matches);
  useEffect(() => { const q = matchMedia('(min-width: 900px)'), f = () => setDeitado(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
  const doDia = dia ? aulas.filter((a) => a.data === dia.data) : [];
  return (
    <section className="@container mt-4 rounded-2xl bg-[#0f3d3e] p-5 text-[#f6ecd2] md:p-10">
      <h2 className="text-[clamp(2rem,6vw,4rem)] leading-none font-semibold tracking-[-0.04em]">{v(`${ano} em ${dias.length} dias`, `${dias.length} dias. e você usou assim`)}</h2>
      <div className={cx('mt-6 flex gap-5', deitado && 'flex-col gap-7')}>
        <AnoInteiro dias={dias} foco={foco ? [foco] : undefined} escolhido={dia?.data} aoEscolher={(d) => setDia(d.data === dia?.data ? null : d)} className={cx('shrink-0', deitado && 'ano-deitado')} style={{ '--p': deitado ? 'calc((100cqw - 5rem) / 32)' : 'calc(60cqw / 12)' } as CSSProperties} />
        <div className={cx('flex min-w-0 flex-1 flex-col gap-2', deitado && 'flex-row flex-wrap gap-3')}>
          {NOMES.map(([e, um, varios]) => {
            const n = dias.filter((d) => d.estado === e).length;
            return (
              <button key={e} type="button" aria-pressed={foco === e} onClick={() => setFoco(foco === e ? null : e)} className={cx('state rounded-xl px-3 py-2.5 text-left', foco === e ? 'bg-[#f6ecd2] text-[#0f3d3e]' : 'bg-white/8')}>
                <span className="flex items-center gap-2"><i aria-hidden className="size-3.5 rounded-[34%]" style={{ background: foco === e && (e === 'aula' || e === 'livre') ? '#0f3d3e' : COR_DO_DIA[e] }} /><b className="num text-3xl">{n}</b></span>
                <span className="mt-1 block text-sm leading-4 font-semibold">{n === 1 ? um : varios}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div aria-live="polite" className="mt-6 min-h-24">
        {dia ? (
          <m.div key={dia.data} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25 }}>
            <p className="text-xl font-semibold tracking-tight first-letter:uppercase">{parseDay(dia.data)!.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            {doDia.length ? (
              <ul className="mt-2 grid gap-1.5">{doDia.map((a) => <li key={a.id} className="flex items-baseline gap-2.5 text-base leading-6"><i aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: COR_DO_DIA[a.faltas ? 'falta' : 'aula'] }} /><span className="min-w-0">{a.conteudo || 'Aula sem conteúdo registrado'}{a.faltas ? <b className="font-semibold">, {a.faltas} {a.faltas === 1 ? 'falta' : 'faltas'}</b> : null}</span></li>)}</ul>
            ) : <p className="mt-1 text-base">{feriados.find((f) => f.date === dia.data)?.name ?? (dia.estado === 'depois' ? 'Ainda não chegou.' : `Nenhuma aula registrada no ${inst.sistema}.`)}</p>}
          </m.div>
        ) : <p className="text-base font-medium">Toque num dia para ver o que teve nele.</p>}
      </div>
    </section>
  );
}
