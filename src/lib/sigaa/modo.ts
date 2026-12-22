// Qual dos dois jeitos o guia de /sigaa mostra.
import { navigate } from '../router';
export const MODO = 'supaco:sigaa-modo';
/** Leva ao guia já no passo de instalar a extensão. */
export const paraExtensao = () => { localStorage.setItem(MODO, 'extensao'); navigate('/sigaa'); };
