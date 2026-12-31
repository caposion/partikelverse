// Merkt sich, ob das Intro schon lief und ob die Splitterkrone verdient wurde
const KEY = 'partikel_intro_v1';
let cache = null;

function read() {
  if (cache) return cache;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* noch nie gestartet */ }
  return (cache = { seen: !!saved?.seen, crown: !!saved?.crown });
}
function write(change) {
  Object.assign(read(), change);
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* gilt dann nur für diese Sitzung */ }
}

export const introSeen = () => read().seen;
export const markIntroSeen = () => write({ seen: true });
export const crownUnlocked = () => read().crown;
export const unlockCrown = () => write({ crown: true });
