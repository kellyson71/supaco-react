// A página inicial de quem não entrou. O topo é uma pergunta de aluno, respondida na hora: cada uma troca a cor da página.
// As telas e as imagens da retrospectiva em public/vitrine são do app de verdade, com um aluno inventado.
import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { PAGES } from '../lib/seo';
import { Button, cx, Icon, Shape, type ShapeName } from './ui';
import { GradeCalculator } from './Calculators';
import { FaqList, PublicHeader, Wrap } from './Public';

type Pergunta = { rotulo: string; icon: string; linhas: [string, string]; resposta: string; detalhe: string; cor: string; tinta: string; forma: ShapeName; simbolo: string };
const PERGUNTAS: Pergunta[] = [
  { rotulo: 'Faltas', icon: 'event_busy', linhas: ['Posso faltar', 'hoje?'], resposta: 'Pode.', detalhe: 'Sobram 6 faltas em Matemática', cor: '#b7f397', tinta: '#0b2a12', forma: 'flower', simbolo: 'check' },
  { rotulo: 'Notas', icon: 'target', linhas: ['Vou', 'passar?'], resposta: 'Com 52.', detalhe: 'É só o que falta tirar em Física', cor: '#ffb59c', tinta: '#3a0b00', forma: 'sunny', simbolo: 'trending_up' },
  { rotulo: 'Sala', icon: 'location_on', linhas: ['Qual é', 'a sala?'], resposta: 'Lab. 03', detalhe: 'Química, começa em 10 minutos', cor: '#cfc3ff', tinta: '#1d1148', forma: 'cookie', simbolo: 'location_on' },
  { rotulo: 'Provas', icon: 'edit_note', linhas: ['Tem prova', 'amanhã?'], resposta: 'Tem.', detalhe: 'História, às 13:00', cor: '#8fe3da', tinta: '#00302b', forma: 'clover', simbolo: 'priority_high' },
];
/** Troca os tons do tema por uma cor cheia e a tinta dela, para as peças de sempre caberem em cima. */
const sobre = (cor: string, tinta: string) => ({ color: tinta, '--md-on-surface': tinta, '--md-on-surface-variant': tinta, '--md-primary': tinta, '--md-on-primary': cor, '--md-secondary-container': tinta, '--md-on-secondary-container': cor }) as CSSProperties;

export function Hero({ children }: { children: ReactNode }) {
  const [i, setI] = useState(0);
  const [solto, setSolto] = useState(true);
  const parado = useReducedMotion();
  // Dá uma volta pelas quatro perguntas e descansa na primeira; escolher uma para tudo
  useEffect(() => {
    if (!solto || parado) return;
    const t = setInterval(() => setI((x) => { const n = (x + 1) % PERGUNTAS.length; if (!n) setSolto(false); return n; }), 3800);
    return () => clearInterval(t);
  }, [solto, parado]);
  const p = PERGUNTAS[i], ease = [0.2, 0, 0, 1] as const;
  return (
    <section className="relative overflow-hidden rounded-b-[40px] transition-colors duration-700 lg:rounded-b-[72px]" style={{ backgroundColor: p.cor }}>
      <span aria-hidden className="absolute -top-40 -right-56 transition-colors duration-700 max-lg:hidden" style={{ color: `color-mix(in srgb, ${p.tinta} 9%, ${p.cor})` }}><Shape shape="sunny" size={980} spin /></span>
      <div className="relative transition-colors duration-700" style={sobre(p.cor, p.tinta)}><PublicHeader current="/" /></div>
      <Wrap className="relative grid items-center gap-10 pt-6 pb-10 lg:min-h-[calc(100dvh-72px)] lg:grid-cols-[1fr_minmax(380px,430px)] lg:gap-14 lg:pt-4 lg:pb-16">
        <div className="min-w-0" style={{ color: p.tinta }}>
          <h1 className="text-[min(14.4vw,104px)] leading-[0.94] font-bold tracking-[-0.05em] [word-spacing:0.05em] lg:text-[min(7.5vw,108px)]">
            {p.linhas.map((l, n) => (
              <span key={n} className="block overflow-hidden pb-[0.14em] [&:not(:first-child)]:-mt-[0.08em]">
                <AnimatePresence mode="wait" initial={false}>
                  <m.span key={l} className="block" initial={{ y: '105%' }} animate={{ y: 0 }} exit={{ y: '-115%' }} transition={{ duration: 0.38, ease, delay: n * 0.05 }}>{l}</m.span>
                </AnimatePresence>
              </span>
            ))}
          </h1>
          <div className="mt-5 flex items-center gap-4 sm:gap-6 lg:mt-8">
            <m.span key={i} initial={false} animate={{ rotate: [-70, 0], scale: [0.5, 1] }} transition={{ type: 'spring', stiffness: 190, damping: 14 }} className="shrink-0">
              <Shape shape={p.forma} size={116} className="max-sm:hidden"><span style={{ color: p.cor }}><Icon name={p.simbolo} size={60} weight={700} /></span></Shape>
              <Shape shape={p.forma} size={76} className="sm:hidden"><span style={{ color: p.cor }}><Icon name={p.simbolo} size={40} weight={700} /></span></Shape>
            </m.span>
            <m.div key={p.rotulo} initial={false} animate={{ opacity: [0, 1], x: [24, 0] }} transition={{ duration: 0.4, ease }} className="min-w-0">
              <p className="text-[40px] leading-none font-bold tracking-[-0.04em] sm:text-[64px]">{p.resposta}</p>
              <p className="mt-2 text-base leading-6 font-medium sm:text-xl">{p.detalhe}</p>
            </m.div>
          </div>
          <div role="group" aria-label="Perguntas" className="mt-7 flex gap-1.5 sm:gap-2 lg:mt-10">
            {PERGUNTAS.map((q, n) => (
              <button key={q.rotulo} type="button" aria-pressed={n === i} onClick={() => { setSolto(false); setI(n); }}
                className="state flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition-colors duration-300 max-[380px]:px-3.5 sm:px-5" style={n === i ? { backgroundColor: p.tinta, color: p.cor } : { backgroundColor: `color-mix(in srgb, ${p.tinta} 12%, transparent)` }}>
                <span className="max-sm:hidden"><Icon name={q.icon} size={20} /></span>{q.rotulo}
              </button>
            ))}
          </div>
          <p className="mt-6 text-base leading-6 font-medium sm:text-lg">Notas, faltas e horários do seu SUAP ou SIGAA. Grátis.</p>
        </div>
        {children}
      </Wrap>
    </section>
  );
}

// ---------- As telas do app ----------

const Celular = ({ src, alt }: { src: string; alt: string }) => (
  <img src={src} alt={alt} width={780} height={1688} loading="lazy" decoding="async" className="w-[270px] rounded-[44px] border-[9px] border-[#0c0f0b] bg-[#0c0f0b] shadow-[0_30px_70px_rgb(0_0_0/0.35)] sm:w-[340px] lg:w-[370px]" />
);
const TELAS = [
  { t: 'A aula de agora, a sala e quanto falta para acabar.', src: 'hoje', alt: 'Tela Hoje: aula de agora, laboratório, professor e 1h10 para acabar', cor: '#cfc3ff', tinta: '#1d1148' },
  { t: 'A semana inteira numa olhada.', src: 'horario', alt: 'Tela Horário: as aulas da semana em blocos coloridos', cor: '#ffb59c', tinta: '#3a0b00' },
  { t: 'Quanto tirar em cada matéria.', src: 'materias', alt: 'Tela Matérias: a média de cada matéria em colunas e a linha dos 60', cor: '#8fe3da', tinta: '#00302b' },
];
/** No computador, cada painel para no alto e o seguinte sobe por cima dele. */
export function Telas() {
  return (
    <section aria-label="Telas do Supaco" className="mx-auto max-w-[1360px] space-y-4 px-3 pt-4 lg:space-y-6 lg:px-6 lg:pt-6">
      {TELAS.map((x, i) => (
        <article key={x.src} className="flex flex-col gap-10 overflow-hidden rounded-[40px] px-6 pt-10 sm:px-10 lg:sticky lg:top-6 lg:h-[min(680px,calc(100dvh-48px))] lg:flex-row lg:items-start lg:justify-between lg:rounded-[56px] lg:px-20 lg:pt-20" style={{ backgroundColor: x.cor, color: x.tinta }}>
          <h2 className="max-w-[720px] text-[42px] leading-[1] font-bold tracking-[-0.045em] [word-spacing:0.05em] text-balance sm:text-[60px] lg:text-[min(6.4vw,92px)]">{x.t}</h2>
          <div className={cx('max-h-[430px] shrink-0 self-center lg:max-h-none lg:self-start', i % 2 === 1 && 'lg:order-first')}><Celular src={`/vitrine/${x.src}.webp`} alt={x.alt} /></div>
        </article>
      ))}
    </section>
  );
}

// ---------- A conta de nota, funcionando ----------

export function Conta() {
  return (
    <section className="py-20 lg:py-32">
      <Wrap>
        <h2 className="text-[42px] leading-none font-bold tracking-[-0.045em] sm:text-[60px] lg:text-[76px]">Quanto eu preciso tirar?</h2>
        <div className="mt-8 rounded-[36px] bg-surface-container-low p-4 sm:p-6 lg:mt-12 lg:rounded-[48px] lg:p-10"><GradeCalculator /></div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="tonal" to="/calculadora" icon="target">Calculadora de notas</Button>
          <Button variant="outlined" to="/faltas" icon="event_busy">Calculadora de faltas</Button>
        </div>
      </Wrap>
    </section>
  );
}

// ---------- Retrospectiva ----------

const CARTAS = ['28 das minhas 50 faltas foram na sexta', 'Fiz um feriado virar 5 dias', 'Meu 2026 foi sobre Django', 'Alguém demorou 94 dias para lançar uma aula', 'Passei raspando, com 61', 'Minha nota disparou de 40 para 85'];
export function Zoeira() {
  return (
    <section className="overflow-hidden bg-[#17130f] py-20 text-[#f3e9d8] lg:py-28">
      <Wrap className="lg:text-center">
        <h2 className="text-[52px] leading-[0.95] font-bold tracking-[-0.05em] [word-spacing:0.05em] sm:text-[84px] lg:text-[min(8.2vw,120px)]">Dezembro vira meme.</h2>
        <p className="mt-5 text-lg leading-7 sm:text-xl lg:mt-6">A retrospectiva do seu ano, pronta para mandar no grupo.</p>
      </Wrap>
      <ul className="leque mt-12 lg:mt-20">
        {CARTAS.map((alt, i) => <li key={alt} style={{ '--i': i - 2.5 } as CSSProperties}><img src={`/vitrine/retro-${i}.webp`} alt={alt} width={640} height={801} loading="lazy" decoding="async" className="w-full rounded-[28px] shadow-[0_24px_60px_rgb(0_0_0/0.55)]" /></li>)}
      </ul>
    </section>
  );
}

// ---------- Privacidade, dúvidas e chamada final ----------

const Certeza = ({ icon, forma, children }: { icon: string; forma: ShapeName; children: ReactNode }) => (
  <li className="flex items-center gap-5 text-xl leading-7 font-semibold tracking-tight sm:text-2xl sm:leading-8">
    <Shape shape={forma} size={76} className="text-primary"><Icon name={icon} size={36} fill className="text-on-primary" /></Shape>{children}
  </li>
);
export function Privacidade() {
  return (
    <section className="py-20 lg:py-32">
      <Wrap className="grid gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <h2 className="text-[42px] leading-none font-bold tracking-[-0.045em] text-balance sm:text-[60px] lg:text-[76px]">Sua senha não passa por aqui.</h2>
        <div>
          <ul className="grid gap-7">
            <Certeza icon="lock" forma="cookie">Fica entre você e o SUAP ou o SIGAA</Certeza>
            <Certeza icon="computer" forma="flower">Suas notas ficam no seu aparelho</Certeza>
            <Certeza icon="delete_forever" forma="clover">Dá para apagar tudo na tela Você</Certeza>
          </ul>
          <p className="mt-9 text-[15px] leading-6 text-on-surface-variant">Nosso servidor guarda só suas notificações, suas preferências e, para entender o uso, seu campus, curso, turma, o endereço da sua foto no SUAP, por onde você chegou e os dias em que abriu o app. Também soma quantas visitas a página recebe, sem saber de quem. A contagem pode ser desligada.</p>
        </div>
      </Wrap>
    </section>
  );
}

export function Duvidas() {
  return (
    <section className="pb-20 lg:pb-32">
      <Wrap className="grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
        <h2 className="text-[42px] leading-none font-bold tracking-[-0.045em] lg:text-[60px]">Dúvidas</h2>
        <FaqList items={PAGES['/'].faq} />
      </Wrap>
    </section>
  );
}

export function Fecho() {
  const subir = (e: MouseEvent) => { e.preventDefault(); document.getElementById('entrar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  return (
    <section className="mx-auto max-w-[1360px] px-3 lg:px-6">
      <div className="relative overflow-hidden rounded-[40px] bg-[#b7f397] px-6 py-16 text-[#0b2a12] sm:px-10 lg:rounded-[56px] lg:px-20 lg:py-24">
        <Shape shape="flower" size={520} spin className="pointer-events-none absolute -right-32 -bottom-52 text-[#9fdd80] max-sm:hidden" />
        <h2 className="relative text-[52px] leading-[0.95] font-bold tracking-[-0.05em] sm:text-[84px] lg:text-[124px]">E aí, posso<br />faltar?</h2>
        <a href="#entrar" onClick={subir} className="state relative mt-10 inline-flex h-16 items-center gap-3 rounded-full bg-[#0b2a12] px-8 text-xl font-semibold text-[#b7f397] transition-[border-radius] duration-200 active:rounded-2xl">Descobrir<Icon name="arrow_upward" size={26} weight={600} /></a>
      </div>
    </section>
  );
}
