import { m } from 'motion/react';
import { CORES, Personagem } from '../components/Personagem';
import { Letras, tamanho } from '../components/Cinetico';
import { Icon } from '../components/ui';
import { nomeDoPerfil, PERFIS, TIPOS, type Convite as Dados } from '../lib/perfis';
import { navigate } from '../lib/router';

/** Onde cai quem recebe o link da retrospectiva de alguém: o tipo da pessoa e o convite para ver o próprio. Não pede login. */
export function Convite({ c }: { c: Dados }) {
  const p = PERFIS[c.perfil], titulo = nomeDoPerfil(c.perfil, c.dia), { fundo, tinta } = CORES[c.perfil];
  const botao = (
    <button type="button" onClick={() => navigate('/retrospectiva#assistir')} style={{ background: tinta, color: fundo }} className="state inline-flex h-16 items-center gap-3 rounded-full pr-8 pl-6 text-lg font-semibold">
      <Icon name="play_arrow" size={30} fill />Ver a minha
    </button>
  );
  return (
    <main className="min-h-dvh" style={{ background: fundo, color: tinta }}>
      <section className="flex min-h-dvh flex-col justify-center gap-6 px-6 py-10 md:flex-row-reverse md:items-center md:gap-14 md:px-16">
        <m.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 12 }} className="mx-auto w-[min(74vw,42dvh)] md:w-[min(42vw,70dvh)]"><Personagem tipo={c.perfil} className="w-full" /></m.div>
        <div className="md:flex-1">
          <p className="text-lg font-semibold text-balance md:text-2xl">{c.nome ? `A retrospectiva ${c.ano} de ${c.nome}` : `Retrospectiva ${c.ano}`}</p>
          <h1 aria-label={titulo}><Letras s={titulo} className="mt-2 leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(titulo, 13, 7.5)} /></h1>
          <p className="mt-4 max-w-[34rem] text-lg leading-7 font-medium text-pretty md:text-2xl md:leading-9">{p.zueira[0][0].toUpperCase() + p.zueira[0].slice(1)}.</p>
          <div className="mt-8">{botao}</div>
          <p className="mt-4 text-sm font-medium">Entre com a conta do IFRN, da UFRN ou da UFERSA. É de graça.</p>
        </div>
      </section>
      <section className="bg-surface px-6 py-14 text-on-surface md:px-16 md:py-20">
        <h2 className="text-3xl leading-none font-semibold tracking-[-0.035em] text-balance md:text-6xl">Qual desses é você?</h2>
        <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {TIPOS.map((k) => (
            <li key={k} style={{ background: CORES[k].fundo, color: CORES[k].tinta }} className="flex flex-col items-center rounded-3xl p-4 pb-5 text-center md:p-6">
              <Personagem tipo={k} className="w-full max-w-52" /><span className="mt-2 text-lg leading-tight font-semibold tracking-tight text-balance md:text-2xl">{PERFIS[k].nome}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
