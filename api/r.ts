// Função serverless (Vercel): o link compartilhado da retrospectiva (/r/2026-fantasma5-Marina).
// Devolve o próprio app, com o título e a imagem do tipo nas tags que o WhatsApp e as redes leem para montar a prévia.
import { lerConvite, paginaDoConvite } from '../src/lib/perfis.js';
import { headTags } from '../src/lib/seo.js';

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const c = lerConvite(`/r/${url.searchParams.get('d') ?? ''}`);
  const sair = () => new Response(null, { status: 302, headers: { Location: '/retrospectiva', 'Cache-Control': 'no-store' } });
  if (!c) return sair();
  const app = await fetch(new URL('/app.html', url.origin)).catch(() => null);
  if (!app?.ok) return sair();
  const html = (await app.text()).replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => headTags(paginaDoConvite(c)));
  // O HTML só muda a cada deploy, que já limpa o cache da Vercel
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=86400' } });
}
