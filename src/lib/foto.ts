import { useEffect, useState } from 'react';
import { get } from './api';

const VINCULO = /\/vinculo\/([0-9a-f-]{36})\/foto\//;
const prontas = new Map<string, string>();

/** As fotos que já podem ir numa imagem, pelo endereço delas no SUAP. A que não veio só fica de fora. */
export function useFotosParaImagem(enderecos: string[]): Record<string, string> {
  const chave = [...new Set(enderecos.filter(Boolean))].join(' ');
  const [fotos, setFotos] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    chave.split(' ').forEach(async (url) => {
      const v = url.match(VINCULO)?.[1];
      if (!v) return;
      try {
        if (!prontas.has(url)) prontas.set(url, (await get<{ foto: string }>(`${window.location.origin}/api/campus?foto=${v}`)).foto);
        if (vivo) setFotos((f) => ({ ...f, [url]: prontas.get(url)! }));
      } catch { /* a imagem sai sem a foto */ }
    });
    return () => { vivo = false; };
  }, [chave]);
  return fotos;
}
