// O curso como uma escada: cada semestre soma as horas aprovadas em cima do anterior, até a formatura.
import { graduationForecast, semIndex, semLabel } from './semester';
import type { Cursada, DadosAluno, Periodo, Requisitos } from './suap';

export const aprovada = (c: Pick<Cursada, 'situacao'>) => /aprovad|aproveit|dispens|certific/i.test(c.situacao) && !/reprovad/i.test(c.situacao);
export const reprovada = (c: Pick<Cursada, 'situacao'>) => /reprovad/i.test(c.situacao);
const cancelada = (c: Pick<Cursada, 'situacao'>) => /cancel|trancad|transferid/i.test(c.situacao);

export type Degrau = {
  label: string;
  estado: 'feito' | 'atual' | 'futuro';
  materias: Cursada[];
  /** Horas do curso já somadas antes e depois deste semestre. */
  base: number; topo: number;
  media: number | null;
  /** Presença do semestre, de 0 a 1. */
  presenca: number | null;
  faltas: number; aprovadas: number; reprovadas: number;
};
export type Escada = {
  degraus: Degrau[];
  total: number;
  cumprida: number;
  /** Horas que não vieram de matéria do boletim: seminários, extensão, aproveitamentos. */
  outras: number;
  formatura: string | null;
  /** Semestre de maior média, entre os que já têm nota. */
  melhor: string | null;
};

export function escada(cursadas: Cursada[], periodos: Periodo[], req: Requisitos, aluno: DadosAluno | undefined): Escada {
  const ordem = [...periodos].sort((a, b) => semIndex(a.ano, a.periodo) - semIndex(b.ano, b.periodo));
  const somadas = cursadas.filter(aprovada).reduce((a, c) => a + c.ch, 0);
  const cumprida = Math.max(req.totais.ch_cumprida, somadas), total = Math.max(req.totais.ch_esperada, cumprida);
  const outras = cumprida - somadas;

  let altura = outras;
  const degraus = ordem.map((p, i): Degrau => {
    const materias = cursadas.filter((c) => c.periodo === p.label && !cancelada(c));
    const base = altura;
    altura += materias.filter(aprovada).reduce((a, c) => a + c.ch, 0);
    const notas = materias.filter((c) => c.media !== null);
    const peso = notas.reduce((a, c) => a + (c.ch || 1), 0);
    const dadas = materias.reduce((a, c) => a + c.dadas, 0), faltas = materias.reduce((a, c) => a + c.faltas, 0);
    return {
      label: p.label, estado: i === ordem.length - 1 ? 'atual' : 'feito', materias, base, topo: altura,
      media: peso ? notas.reduce((a, c) => a + c.media! * (c.ch || 1), 0) / peso : null,
      presenca: dadas ? Math.max(0, 1 - faltas / dadas) : null, faltas,
      aprovadas: materias.filter(aprovada).length, reprovadas: materias.filter(reprovada).length,
    };
  });

  // Os degraus que faltam, no ritmo de até agora
  const f = graduationForecast(req, periodos, aluno);
  const agora = ordem.length ? semIndex(ordem[ordem.length - 1].ano, ordem[ordem.length - 1].periodo) : 0;
  const faltam = f ? Math.max(0, f.remaining - 1) : 0;
  for (let i = 1; i <= faltam; i++) {
    const base = altura + ((total - altura) * (i - 1)) / faltam;
    degraus.push({ label: semLabel(agora + i), estado: 'futuro', materias: [], base, topo: altura + ((total - altura) * i) / faltam, media: null, presenca: null, faltas: 0, aprovadas: 0, reprovadas: 0 });
  }
  const comNota = degraus.filter((d) => d.media !== null).sort((a, b) => b.media! - a.media!);
  return { degraus, total, cumprida, outras, formatura: f?.forecast ?? null, melhor: comNota.length > 1 ? comNota[0].label : null };
}
