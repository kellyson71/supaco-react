import type { Cena } from '../../lib/retro';
import { tom } from './tempo';

/** O fundo e o texto de cada cena, na tela e na imagem compartilhada. */
export const COR: Record<Cena['tipo'], string> = {
  abertura: 'bg-primary text-on-primary', horas: 'bg-tertiary-container text-on-tertiary-container', top: 'bg-inverse-surface text-inverse-on-surface', reprise: tom('lilac'),
  semana: 'bg-inverse-surface text-inverse-on-surface', sequencia: 'bg-[#1d1a22] text-[#ffd15c]', emenda: tom('yellow'), faltas: 'bg-surface-container-high text-on-surface', duelo: 'bg-surface-container-high text-on-surface',
  virada: 'bg-[#1d1a22] text-white', raspando: 'bg-error-container text-on-error-container', mapa: 'bg-[#0f3d3e] text-[#f6ecd2]', premios: 'bg-[#3b0d1b] text-[#fff1dc]', professor: tom('teal'), professores: 'bg-[#f3e9d8] text-[#2b1d16]', assunto: 'bg-surface-container text-on-surface', placar: 'bg-inverse-surface text-inverse-on-surface',
  perfil: 'bg-[#1d1a22] text-white', fim: 'bg-primary text-on-primary',
};
