// O favorito "Levar ao Supaco": roda na aba do SIGAA só quando a pessoa clica, lê as mesmas telas da extensão e entrega à aba do Supaco.
// scripts/extensao.mjs junta isto com extensao/busca.js e extensao/leitor.js e gera src/lib/sigaa/favorito.gen.ts.
/* global SITES, buscarNoSigaa, leitorDoSigaa */
async function favorito(w, CASA) {
  const d = w.document, fonte = Object.keys(SITES).find((k) => SITES[k] === w.location.origin);
  const caixa = d.createElement('div'), frase = d.createElement('p'), barra = d.createElement('div'), botao = d.createElement('button');
  caixa.setAttribute('role', 'status');
  caixa.style.cssText = 'all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;box-sizing:border-box;width:320px;max-width:calc(100vw - 40px);padding:20px;border-radius:20px;background:#fff;color:#191c19;box-shadow:0 8px 32px rgba(0,0,0,.35);font:500 16px/1.4 system-ui,sans-serif';
  frase.style.cssText = 'all:unset;display:block;font:inherit';
  barra.style.cssText = 'height:8px;margin-top:14px;border-radius:8px;background:linear-gradient(#1b6b3a,#1b6b3a) 0/0% 100% no-repeat #dfe6dd;transition:background-size .4s';
  botao.style.cssText = 'all:unset;display:none;margin-top:14px;padding:10px 18px;border-radius:20px;background:#1b6b3a;color:#fff;font:inherit;cursor:pointer';
  caixa.append(frase, barra, botao);
  d.body.append(caixa);
  const dizer = (t, parte, acao) => {
    frase.textContent = t; barra.style.display = parte === undefined ? 'none' : 'block'; barra.style.backgroundSize = `${(parte ?? 0) * 100}% 100%`;
    botao.style.display = acao ? 'inline-block' : 'none'; if (acao) { botao.textContent = acao[0]; botao.onclick = acao[1]; }
  };
  const acabou = (t, acao) => { dizer(t, undefined, acao ?? ['Fechar', () => caixa.remove()]); w.__supaco = false; };
  if (!fonte && /(^|\.)(ufrn|ufersa\.edu)\.br$/.test(w.location.hostname)) return acabou('Falta entrar. Digite seu usuário e sua senha aqui e, quando o SIGAA abrir, clique em “Levar ao Supaco” de novo.');
  if (!fonte) return acabou(w.location.origin === CASA ? 'Ele já está nos seus favoritos! Agora abra o SIGAA, entre e clique nele lá.' : 'Este botão funciona dentro do SIGAA. Abra o SIGAA da sua universidade, entre e clique nele de novo.');

  // O Supaco é a aba que abriu esta. Se ela não responder, abre uma nova.
  let casa = w.opener;
  const abriuDaqui = !!casa;
  const falar = (m) => { try { casa?.postMessage({ de: 'supaco-favorito', fonte, ...m }, CASA); } catch { /* a aba ainda está carregando */ } };
  const ouvir = (tipo, ms) => new Promise((ok) => {
    // A resposta volta para a janela que mandou: este iframe em uns navegadores, a página em outros
    const janelas = [w, window], sair = (v) => { janelas.forEach((j) => j.removeEventListener('message', h)); clearTimeout(t); ok(v); };
    const h = (e) => { if (e.origin === CASA && e.source === casa && e.data?.de === 'supaco' && e.data.tipo === tipo) sair(e.data); };
    const t = setTimeout(sair, ms, null);
    janelas.forEach((j) => j.addEventListener('message', h));
  });
  const chamar = async (ms) => { const r = ouvir('pode', ms), pulso = setInterval(falar, 300, { tipo: 'oi' }); falar({ tipo: 'oi' }); const v = await r; clearInterval(pulso); return v; };
  dizer('Chamando o Supaco…', 0);
  let pode = casa && await chamar(900);
  if (!pode) {
    const abrir = () => { casa = w.open(`${CASA}/sigaa#favorito`, '_blank'); return casa; };
    if (!abrir()) await new Promise((ok) => dizer('O navegador bloqueou a aba do Supaco.', undefined, ['Abrir o Supaco', () => abrir() && ok()]));
    pode = await chamar(25_000);
  }
  if (!pode) return acabou('O Supaco não respondeu. Confira sua internet e clique no favorito de novo.');

  try {
    const ler = leitorDoSigaa((caminho, corpo) => buscarNoSigaa(fonte, caminho, corpo));
    const paginas = await ler((passo) => { dizer(passo.nome ? `Lendo ${passo.feito} de ${passo.total}: ${passo.nome}` : 'Terminando…', passo.feito / passo.total); falar({ tipo: 'passo', passo }); }, Array.isArray(pode.jaLidas) ? pode.jaLidas : pode.anteriores === true);
    const recebido = ouvir('recebido', 20_000);
    falar({ tipo: 'paginas', paginas });
    if (!await recebido) return acabou('A aba do Supaco foi fechada antes de terminar. Clique no favorito de novo.');
    acabou('Pronto! Seus dados estão no Supaco.');
    // Só fecha a aba que o próprio Supaco abriu
    if (abriuDaqui && casa === w.opener) setTimeout(() => w.close(), 1200);
  } catch (e) {
    const erro = e.message === 'login' ? 'login' : 'rede';
    falar({ tipo: 'erro', erro });
    acabou(erro === 'login' ? 'Entre no SIGAA primeiro e depois clique no favorito de novo.' : 'O SIGAA não respondeu direito. Espere um pouco e clique no favorito de novo.');
  }
}
