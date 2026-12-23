// A volta do site do SUAP: enquanto o login termina, a tela mostra que está entrando; se falhar, a de login diz por quê.
import { useSyncExternalStore } from 'react';
import { passo } from './chegada';
import { concluirEntrada, type voltaDoSuap } from './api';
import { navigate } from './router';

type Estado = { entrando: boolean; erro: string };
let estado: Estado = { entrando: false, erro: '' };
const subs = new Set<() => void>();
const mudar = (e: Estado) => { estado = e; subs.forEach((f) => f()); };

export async function terminarEntrada(v: NonNullable<ReturnType<typeof voltaDoSuap>>) {
  mudar({ entrando: true, erro: '' });
  try {
    const para = await concluirEntrada(v);
    mudar({ entrando: false, erro: '' });
    if (para !== '/') navigate(para, true);
  } catch (e) { passo(v.error === 'access_denied' ? 'recusou' : 'falhou'); mudar({ entrando: false, erro: (e as Error).message }); }
}

export const useEntrada = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => estado, () => estado);
