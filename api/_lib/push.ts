// Web Push: manda as novidades importantes para os navegadores que a pessoa autorizou.
// As chaves VAPID ficam no Vercel (VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY); sem elas, nada é enviado.
import * as webpush from 'web-push';
import type { Aviso } from '../../src/lib/novidades.js';
import { inscricoes, removerInscricao, tiposPush } from './db.js';

let configured: boolean | null = null;
function ready(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  configured = !!(pub && priv);
  if (configured) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://supaco.vercel.app', pub!, priv!);
  return configured;
}

export const chavePublica = () => process.env.VAPID_PUBLIC_KEY ?? null;

/** Junta as novidades num aviso só quando são várias, para o celular não vibrar cinco vezes seguidas. */
export function payload(avisos: Aviso[]) {
  if (avisos.length === 1) {
    const [a] = avisos;
    return { title: a.titulo, body: a.corpo, url: a.link, tag: a.chave };
  }
  return {
    title: `${avisos.length} novidades no SUAP`,
    body: avisos.slice(0, 3).map((a) => a.titulo).join('\n') + (avisos.length > 3 ? '\n…' : ''),
    url: '/notificacoes',
    tag: 'supaco-varias',
  };
}

/** Envia para todos os navegadores da matrícula. Devolve quantos receberam. */
export async function enviar(matricula: string, avisos: Aviso[], exceto?: string | null): Promise<number> {
  if (!avisos.length || !ready()) return 0;
  const [todas, tipos] = await Promise.all([inscricoes(matricula), tiposPush(matricula)]);
  const subs = todas.filter((s) => s.endpoint !== exceto);
  // Quem escolheu os tipos recebe só esses; sem escolha, vale o padrão (`push`)
  const importantes = avisos.filter((a) => (tipos ? tipos.includes(a.tipo) : a.push));
  if (!importantes.length || !subs.length) return 0;
  const body = JSON.stringify(payload(importantes));
  const results = await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 24 * 3600, urgency: 'high' });
      return 1;
    } catch (e) {
      // 404/410: a inscrição morreu (app desinstalado, dados apagados, permissão tirada)
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await removerInscricao(s.endpoint).catch(() => {});
      return 0;
    }
  }));
  return results.reduce<number>((a, b) => a + b, 0);
}
