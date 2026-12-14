// Fixes what the speech engine heard before it's shown or sent: words from your
// vocabulary (config.json), the team's names and today's topics and inbox are spelled
// and capitalized right, even when they were heard a bit wrong ("and tropic" -> "Anthropic").
const Vocab = (() => {
  // Everyday words that must never be "corrected" into a name.
  const COMMON = new Set(`a an the and or but if of to in on at by for with from as is are was were be been am do does did
  have has had can could will would should may might must shall i you he she we they me him her us them my your his our their
  this that these those it its what which who whom whose why how when where there here then than so not no yes yeah ok okay
  just also only very really too more most much many any some all each every both few other such own same new old good great
  bad big small first last next one two three four five today tomorrow yesterday week day time now later soon please thanks
  thank hi hey hello bye morning evening night team let lets go going get got make made take send sent say said tell told
  know think want need like look see give put call ask work try use find keep still back over out up down off about again
  right left well way thing things stuff idea ideas plan post video script email reply update straight street cloud`.split(/\s+/));

  let entries = [];
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  // Rough "sounds like" key: similar consonants merged, vowels after the first letter dropped.
  const sound = (s) => {
    let k = norm(s).replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k')
      .replace(/[zx]/g, 's').replace(/d/g, 't').replace(/b/g, 'p').replace(/[gj]/g, 'k').replace(/v/g, 'f').replace(/w/g, '').replace(/y/g, 'i');
    return (k[0] || '') + k.slice(1).replace(/[aeiouh]/g, '').replace(/(.)\1+/g, '$1');
  };
  const lev = (a, b) => {
    if (a === b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  };

  function set({ words = [], strong = [] }) {
    const s = new Set(strong);
    entries = words.map((w) => ({ word: w, n: w.split(/\s+/).length, norm: norm(w), key: sound(w), strong: s.has(w) }))
      .filter((e) => e.norm.length >= 2).sort((a, b) => b.n - a.n || b.norm.length - a.norm.length);
  }

  // How well a few heard words match a vocabulary entry (0 = no match).
  function score(tokens, e) {
    const wn = norm(tokens.join(''));
    if (!wn) return 0;
    if (wn === e.norm) return COMMON.has(wn) ? 0 : 1;            // "an email" stays lowercase
    if (tokens.every((t) => COMMON.has(norm(t)))) return 0;          // "and any" never becomes a name
    if (wn.length < 4 || e.norm.length < 4) return 0;
    const close = 1 - lev(wn, e.norm) / Math.max(wn.length, e.norm.length);
    if (close >= (e.strong ? 0.82 : 0.88)) return close;
    if (e.strong && e.norm.length >= 5) {                              // sounds alike: "cloud code" -> "Claude Code"
      const wk = sound(wn);
      if (wk.length >= 3 && (wk === e.key || (wk.length >= 5 && lev(wk, e.key) <= 1)) && close >= 0.5) return 0.8;
    }
    return 0;
  }

  // Replace runs of heard words with the best matching entry, longest phrases first.
  function fix(text) {
    if (!entries.length || !text) return text;
    const tokens = text.split(/\s+/).filter(Boolean);
    const out = [];
    const clean = (t) => t.replace(/[^\w'-]/g, '');
    const bestAt = (i) => {
      let best = null;
      for (let size = Math.min(4, tokens.length - i); size >= 1; size--) {
        const win = tokens.slice(i, i + size).map(clean);
        for (const e of entries) {
          if (Math.abs(e.n - size) > 1) continue;
          const sc = score(win, e);
          if (sc && (!best || sc > best.sc + 0.01)) best = { sc, e, size };
        }
      }
      return best;
    };
    for (let i = 0; i < tokens.length;) {
      let best = bestAt(i);
      // "on nasdaq" / "the researcher": leave the little word alone if the name matches without it.
      if (best && best.size > 1 && COMMON.has(norm(tokens[i]))) {
        const next = bestAt(i + 1);
        if (next && next.e === best.e) best = null;
      }
      if (best) {
        const tail = tokens[i + best.size - 1].match(/[,.!?;:]+$/)?.[0] || '';
        out.push(best.e.word + tail); i += best.size;
      } else out.push(tokens[i++]);
    }
    return out.join(' ');
  }

  // Of the engine's guesses, prefer the one that contains the most vocabulary words.
  function best(alts) {
    let top = alts[0], topHits = -1;
    for (const a of alts) {
      const hits = fix(a).split(/\s+/).filter((w) => entries.some((e) => e.n === 1 && e.word === w.replace(/[,.!?;:]+$/, ''))).length;
      if (hits > topHits) { top = a; topHits = hits; }
    }
    return top;
  }

  const strongWords = () => entries.filter((e) => e.strong).map((e) => e.word);
  return { set, fix, best, strongWords };
})();
