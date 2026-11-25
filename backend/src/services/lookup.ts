/** Sinh các dạng gốc có thể có (ví dụ: papers → paper, studied → study, running → run). */
export function candidates(word: string): string[] {
  const w = word.toLowerCase().trim();
  const out = [w];
  const add = (x: string) => x.length > 2 && !out.includes(x) && out.push(x);

  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + 'e');
  }
  // Chữ cái cuối nhân đôi: running → run, stopped → stop
  if (/(.)\1(ing|ed)$/.test(w)) add(w.replace(/(.)\1(ing|ed)$/, '$1'));

  return out;
}
