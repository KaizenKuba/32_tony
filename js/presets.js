// Bity dodane z góry do apki: trafiają raz do Banku bitów i jako gotowa piosenka
// (z ustawionym tempem i siatką taktów). Stałe id + stary znacznik czasu,
// żeby na drugim urządzeniu wygrała wersja z chmury, a nie świeża kopia.
import { db } from './db.js';

export const PRESET_BEATS = [{
  key: 'smutas-92',
  file: 'beats/smutas-92bpm-bmin.mp3',
  fileName: '92bpm Bmin SMUTAS BOOM BAP DEMON.mp3',
  name: 'SMUTAS BOOM BAP DEMON',
  bpm: 92,
  firstDownbeat: 0.028, // jedynka taktu 1 (stopa), sprawdzone na całym bicie
  duration: 193.149,
  notes: '92 BPM, h-moll. Intro bez bębnów: takty 1–8, bębny wchodzą od taktu 9.',
  sections: [{ kind: 'intro', startBar: 1, endBar: 8 }],
}];

const uidp = () => Math.random().toString(36).slice(2, 10);
const flag = k => 'preset:' + k;

/** Dodaje brakujące bity z listy. Zwraca true, jeśli coś dodano. */
export async function seedPresets() {
  let added = false;
  for (const b of PRESET_BEATS) {
    if (localStorage.getItem(flag(b.key))) continue;
    try {
      const beatKey = 'beat-' + b.key;
      if (!(await db.getBlob(beatKey))) {
        const r = await fetch(b.file);
        if (!r.ok) throw new Error(r.status);
        await db.putBlob(beatKey, await r.blob());
      }
      const all = await db.allProjects();
      const has = id => all.some(p => p.id === id);
      const stamp = 1; // najstarszy możliwy: chmura zawsze wygrywa
      if (!has('bank-' + b.key)) await db.putProject({
        id: 'bank-' + b.key, kind: 'bank', name: b.name, fileName: b.fileName, beatKey,
        bpm: b.bpm, firstDownbeat: b.firstDownbeat, duration: b.duration, notes: b.notes,
        created: Date.now(), updated: stamp,
      });
      if (!has('song-' + b.key)) {
        const newLine = () => ({ id: uidp(), versions: [{ id: uidp(), text: '', visible: true }] });
        const cnt = {};
        const sections = b.sections.map(s => {
          cnt[s.kind] = (cnt[s.kind] || 0) + 1;
          return { id: uidp(), kind: s.kind, number: cnt[s.kind], startBar: s.startBar, endBar: s.endBar,
            lines: Array.from({ length: s.endBar - s.startBar + 1 }, newLine) };
        });
        const firstFree = Math.max(1, ...b.sections.map(s => s.endBar + 1));
        await db.putProject({
          id: 'song-' + b.key, name: b.name, created: Date.now(), updated: stamp,
          beatKey, beatName: b.fileName, beatDuration: b.duration, bpm: b.bpm, beatsPerBar: 4,
          firstDownbeat: b.firstDownbeat, sections, tracks: [],
          playMode: 'long', longStartBar: firstFree, loopStartBar: firstFree, loopEndBar: firstFree + 3,
        });
      }
      localStorage.setItem(flag(b.key), '1');
      added = true;
    } catch (_) { /* offline – spróbuje przy następnym uruchomieniu */ }
  }
  return added;
}
