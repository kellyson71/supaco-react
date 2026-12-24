// Service worker: registro, troca automática de versão e pedido de armazenamento persistente.
const MIN = 60_000;
const abertoEm = Date.now();

/**
 * Versão nova baixada: assume sem perguntar. Logo depois de abrir o app ainda não há nada em andamento, então troca na hora;
 * depois disso, espera a pessoa sair do app (aba escondida) para recarregar sem interromper nada.
 */
function assumir(worker: ServiceWorker) {
  const trocar = () => worker.postMessage('SKIP_WAITING');
  if (document.visibilityState === 'hidden' || Date.now() - abertoEm < 10_000) return trocar();
  const aoSair = () => { if (document.visibilityState === 'hidden') { document.removeEventListener('visibilitychange', aoSair); trocar(); } };
  document.addEventListener('visibilitychange', aoSair);
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const sw = navigator.serviceWorker;

  // Na primeira instalação o worker assume a página sem trocar nada; só recarrega quando uma versão substitui outra
  const hadController = !!sw.controller;
  let reloading = false;
  sw.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await sw.register('/sw.js');
      const track = (worker: ServiceWorker | null) => {
        if (!worker) return;
        const check = () => { if (worker.state === 'installed' && sw.controller) assumir(worker); };
        check();
        worker.addEventListener('statechange', check);
      };
      track(reg.waiting);
      reg.addEventListener('updatefound', () => track(reg.installing));

      // App instalado fica aberto por dias: procura versão nova quando a pessoa volta para ele
      let checkedAt = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - checkedAt < 15 * MIN) return;
        checkedAt = Date.now();
        reg.update().catch(() => { /* offline */ });
      });
    } catch { /* sem service worker o app segue funcionando online */ }
  });
}

/** Pede ao navegador para não apagar os dados do app (login e cache) quando faltar espaço. */
export async function persistStorage() {
  try {
    if (!navigator.storage?.persist || await navigator.storage.persisted()) return;
    await navigator.storage.persist();
  } catch { /* navegador sem suporte */ }
}
