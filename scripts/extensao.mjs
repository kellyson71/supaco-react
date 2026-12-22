// Empacota extensao/ em public/extensao/supaco-sigaa.zip e gera o código do favorito, que usa o mesmo leitor.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
const raiz = new URL('..', import.meta.url), ler = (p) => readFileSync(new URL(p, raiz), 'utf8');

/** O SIGAA carrega uma versão antiga do Prototype.js, que troca métodos de Array: a leitura roda num iframe vazio, com os originais. */
export function gerarFavorito() {
  const { code } = transformSync(`(() => {
    if (window.__supaco) return;
    window.__supaco = true;
    const corpo = function (w, casa) { ${ler('extensao/busca.js')} ${ler('extensao/leitor.js')} ${ler('scripts/favorito.js')} return favorito(w, casa); };
    const f = document.createElement('iframe');
    f.style.display = 'none';
    document.body.appendChild(f);
    f.contentWindow.eval('(' + corpo + ')')(window, '__CASA__');
  })()`, { minify: true, target: 'es2022', charset: 'ascii' });
  return `// Gerado por npm run extensao a partir de extensao/ e scripts/favorito.js. Não edite aqui.\nexport const FAVORITO = ${JSON.stringify(`javascript:void ${encodeURIComponent(code.trim().replace(/;$/, ''))}`)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const zip = 'public/extensao/supaco-sigaa.zip';
  mkdirSync('public/extensao', { recursive: true });
  rmSync(zip, { force: true });
  // -X tira data e dono dos arquivos. O manifesto fica na raiz: ao extrair, a pasta criada já é a que o navegador pede
  execFileSync('zip', ['-Xqr', fileURLToPath(new URL(zip, raiz)), '.'], { stdio: 'inherit', cwd: new URL('extensao/', raiz) });
  writeFileSync(new URL('src/lib/sigaa/favorito.gen.ts', raiz), gerarFavorito());
  console.log(zip, 'e src/lib/sigaa/favorito.gen.ts');
}
