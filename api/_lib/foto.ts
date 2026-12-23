// A foto de um professor em texto, para entrar na imagem compartilhada da retrospectiva.
// O SUAP mostra a foto, mas não deixa o navegador copiá-la. Só responde a quem está logado, e nada fica guardado aqui.
// É atendida por api/campus.ts (?foto=): o plano da Vercel aceita 12 funções, e já são 12.
import { autenticar } from './quem.js';
import { SUAP } from './suap.js';

const VINCULO = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const CDN = 'cdn.suap.ifrn.edu.br';
const LIMITE = 200_000;
const naoTem = () => Response.json({ detail: 'Foto não encontrada' }, { status: 404 });

export async function fotoDoVinculo(request: Request, vinculo: string): Promise<Response> {
  if (!VINCULO.test(vinculo)) return Response.json({ detail: 'Foto inválida' }, { status: 400 });
  const quem = await autenticar(request);
  if (quem instanceof Response) return quem;
  try {
    // O SUAP responde com o endereço do arquivo; seguir só se for o servidor de arquivos dele
    const ida = await fetch(`${SUAP}/djtools/arquivo/comum/vinculo/${vinculo}/foto/75x100/`, { redirect: 'manual', signal: AbortSignal.timeout(8_000) });
    const destino = ida.headers.get('location');
    const url = destino ? new URL(destino, SUAP) : null;
    if (!url || url.protocol !== 'https:' || url.hostname !== CDN) return naoTem();
    const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8_000) });
    const tipo = r.headers.get('content-type')?.split(';')[0] ?? '';
    if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(tipo)) return naoTem();
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length > LIMITE) return naoTem();
    return Response.json({ foto: `data:${tipo};base64,${bytes.toString('base64')}` }, { headers: { 'Cache-Control': 'private, max-age=86400' } });
  } catch {
    return Response.json({ detail: 'Não foi possível buscar a foto no SUAP.' }, { status: 502 });
  }
}
