// Empacota extensao/ em public/extensao/supaco-sigaa.zip, que a página /sigaa oferece para baixar.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const zip = 'public/extensao/supaco-sigaa.zip';
mkdirSync('public/extensao', { recursive: true });
rmSync(zip, { force: true });
// -X tira data e dono dos arquivos; a pasta vai junto para a pessoa só extrair e escolher
execFileSync('zip', ['-Xqr', zip, 'extensao'], { stdio: 'inherit' });
console.log(zip);
