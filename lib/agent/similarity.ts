/** Normalize for fuzzy name matching: lowercase, strip diacritics/punctuation. */
export function normalizeName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Collapse common transliteration variants (Petroff/Petrov, Mohammed/Muhammad). */
function phoneticFold(s: string): string {
  return normalizeName(s)
    .replace(/ph/g, "f")
    .replace(/kh/g, "k")
    .replace(/zh/g, "j")
    .replace(/tch/g, "ch")
    .replace(/ough/g, "o")
    .replace(/(.)\1+/g, "$1") // Petroff -> Petrof
    .replace(/v$/g, "f") // Petrov/Petrof alignment at end
    .replace(/iy\b/g, "i")
    .replace(/yy\b/g, "y")
    .replace(/\bmuhammad\b/g, "mohammad")
    .replace(/\bmohammed\b/g, "mohammad")
    .replace(/\bmuhammed\b/g, "mohammad");
}

function tokens(s: string): string[] {
  return phoneticFold(s).split(" ").filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

function editSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length) || 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/** Blend of bigram Dice, token Jaccard, edit distance, and phonetic fold. */
export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const pa = phoneticFold(a);
  const pb = phoneticFold(b);
  if (pa === pb) return 0.97;

  const bigrams = (s: string): Map<string, number> => {
    const m = new Map<string, number>();
    const compact = s.replace(/\s/g, "");
    for (let i = 0; i < compact.length - 1; i++) {
      const bg = compact.slice(i, i + 2);
      m.set(bg, (m.get(bg) || 0) + 1);
    }
    return m;
  };

  const A = bigrams(pa);
  const B = bigrams(pb);
  let intersection = 0;
  for (const [k, v] of A) {
    intersection += Math.min(v, B.get(k) || 0);
  }
  const total =
    [...A.values()].reduce((s, v) => s + v, 0) +
    [...B.values()].reduce((s, v) => s + v, 0);
  const dice = total === 0 ? 0 : (2 * intersection) / total;

  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  let overlap = 0;
  for (const t of ta) if (tb.has(t)) overlap++;
  const jaccard = overlap / (new Set([...ta, ...tb]).size || 1);

  const edit = Math.max(editSimilarity(pa, pb), editSimilarity(na, nb));

  // Token-wise best edit (handles first/last name order noise)
  let tokenEdit = 0;
  if (ta.size && tb.size) {
    const arrA = [...ta];
    const arrB = [...tb];
    const scores = arrA.map((x) =>
      Math.max(...arrB.map((y) => editSimilarity(x, y)))
    );
    tokenEdit = scores.reduce((s, v) => s + v, 0) / scores.length;
  }

  const contained = pa.includes(pb) || pb.includes(pa) ? 0.12 : 0;

  return Math.min(
    1,
    dice * 0.25 + jaccard * 0.2 + edit * 0.3 + tokenEdit * 0.25 + contained
  );
}
