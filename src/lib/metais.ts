export type Metal = 'bronze' | 'prata' | 'ouro' | 'prisma';
/** Claro, meio, escuro e a lateral (a espessura da peça). */
export const METAIS: Record<Metal, { nome: string; cor: [string, string, string, string] }> = {
  bronze: { nome: 'Bronze', cor: ['#f7c79d', '#c67c4b', '#8a4c28', '#5e3118'] },
  prata: { nome: 'Prata', cor: ['#ffffff', '#b9c4ce', '#7c8894', '#4d5761'] },
  ouro: { nome: 'Ouro', cor: ['#fff0b3', '#eebb3a', '#a96f10', '#734806'] },
  prisma: { nome: 'Lendária', cor: ['#e3fbff', '#9db8ff', '#7d5be0', '#43309a'] },
};
