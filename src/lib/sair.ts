import { classroom } from './classroom';
import { clearCache } from './store';
import { session } from './api';

/** Sai da conta neste aparelho: desliga o Classroom e apaga o que estava salvo daqui. */
export function sairDaConta() {
  classroom.unlink();
  clearCache();
  Object.keys(localStorage).filter((k) => k.startsWith('supaco:sigaa:')).forEach((k) => localStorage.removeItem(k));
  session.clear();
  navigator.clearAppBadge?.().catch(() => { /* sem permissão */ });
}
