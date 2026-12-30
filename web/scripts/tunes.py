"""Writes a tune for each line of words. The same words always get the same tune.
Strong syllables land on strong beats, long notes belong to the chord under them, and lines answer each other:
the third line comes back to the first, the way pop songs do."""
import zlib
import numpy as np
VOWEL = set('AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ')
WEAK = set("a an the and or but of to in on at by for from with as is are was were be been it its i my me you your we our us he she his her they them that this than so if can will would do not no's then there have has had all when who".split())
SCALE = [0, 2, 4, 5, 7, 9, 11]
def lexicon(home):
    from songs import OWN_WORDS as own
    lex = {}
    for l in open(home + '/lexicon-us-en.txt', encoding='utf8'):
        p = l.split(); lex.setdefault(p[0], p[1:])
    lex.update({k: list(v) for k, v in own.items()}); return lex
def syllables(words, lex):
    """How strong each syllable is: 2 the main one of a word that matters, 1 a lesser one, 0 weak."""
    out = []
    for w in words.lower().split():
        if w not in lex: raise KeyError(w)
        s, mark = [], 0
        for c in lex[w]:
            if c in 'ˈˌ': mark = 2 if c == 'ˈ' else 1
            elif c in VOWEL: s.append(mark); mark = 0
        if len(s) == 1: s = [0 if w in WEAK else 2]
        elif s and max(s) == 0: s[0] = 2
        out += s
    return out
def ends(words, lex):
    """Which syllables end a word."""
    out = []
    for w in words.lower().split(): n = sum(c in VOWEL for c in lex[w]); out += [False] * (n - 1) + [True]
    return out
def rhythm(st, we, r, kind, feel):
    """Where each syllable starts, in quarters of a beat, chosen over the whole line at once."""
    n = len(st); room = 32 - (6 if n < 12 else 4); INF = 1e9
    tight = n > 9
    first = [0, 2, 4] if not tight else [0, 0, 2]
    want = first[int(r.integers(3))] if kind != 'chorus' else (0 if r.random() < .75 or tight else 4)
    if not st[0] and want == 0 and not tight: want = 2
    spot = np.array([(1.5, 0, .75, 0)[q % 4] if q % 4 != 2 else .75 for q in range(33)])
    jit = r.uniform(0, .5, 33)
    def here(i, q):
        # A strong syllable wants the beat, a weak one the place between beats
        beat = q % 4 == 0; c = jit[q]
        if q % 2: c += 2.6
        if st[i] == 2: c += (-1.6 if q % 8 == 0 else -1.2) if beat else (.6 if feel > .5 and q % 4 == 2 else 1.5)
        elif st[i] == 0: c += 1. if beat else -.3
        return c
    best = np.full((n, 33), INF); back = np.zeros((n, 33), int)
    for q in range(0, 9): best[0, q] = here(0, q) + abs(q - want) * .8
    even = (room - want - 4) / max(1, n - 1)
    for i in range(1, n):
        for q in range(i, room - 1):
            for p in range(max(0, q - 12), q):
                g = q - p
                if best[i - 1, p] >= INF: continue
                c = best[i - 1, p] + here(i, q) + {1: 3.2, 2: 0, 3: .7 if feel > .4 else 1.4, 4: .3, 5: 2, 6: 1.2, 8: 1.8}.get(g, 3.5)
                c += .16 * (g - even) ** 2
                if g > 4 and not we[i - 1]: c += 2.5       # Words stay in one piece
                if g == 1 and p % 2: c += 1.5
                if c < best[i, q]: best[i, q] = c; back[i, q] = p
    tail = [best[n - 1, q] + abs((32 - q) - (12 if n < 9 else 9)) * .25 for q in range(33)]
    q = int(np.argmin(tail)); at = [q]
    for i in range(n - 1, 0, -1): q = back[i, q]; at.append(int(q))
    return at[::-1]
def lengths(at, r):
    """How long each note is held: up to the next one, with a breath at the end of the line."""
    out = []
    for a, b in zip(at, at[1:]): out.append(min(b - a, 8))
    last = 32 - at[-1]; out.append(max(2, min(last - (4 if last > 6 else 2), 12))); return out
def pitches(at, ln, st, loop, first, r, lo, hi, shape, land, pent, like=None):
    """The best path of notes: small steps, chord notes where it counts, and a shape for the whole line."""
    notes = [o * 12 + s for o in range(-1, 3) for s in SCALE if lo <= o * 12 + s <= hi]; n = len(at); INF = 1e9
    jit = r.uniform(0, .9, (n, len(notes)))
    def cost(i, k):
        x = notes[k]; d = loop[(first + at[i] // 16) % 4]; tones = {SCALE[(d + j) % 7] for j in (0, 2, 4)}
        weight = (1.4 if at[i] % 4 == 0 else .5) + min(ln[i], 8) * .28; c = jit[i, k]
        if x % 12 not in tones: c += weight * (1.1 if x % 12 in (0, 2, 4, 7, 9) else 2.2)
        if pent and x % 12 in (5, 11): c += .9
        c += .11 * abs(x - (lo + (hi - lo) * shape(at[i] / 28))) ** 1.35
        if like is not None: c += .5 * min(6, abs(x - np.interp(at[i], *like)))
        if i == n - 1:
            c += 0 if x % 12 in tones else 6
            if land is not None: c += 0 if x % 12 in land else 2.2
        return c
    move = lambda a, b: {0: .7, 1: .15, 2: 0, 3: .25, 4: .45, 5: .8, 7: 1.3}.get(abs(a - b), 1. + abs(a - b) * .42)
    best = np.array([cost(0, k) for k in range(len(notes))]); back = []
    for i in range(1, n):
        t = np.array([[best[j] + move(notes[j], notes[k]) for j in range(len(notes))] for k in range(len(notes))])
        back.append(t.argmin(1)); best = t.min(1) + np.array([cost(i, k) for k in range(len(notes))])
    k = int(best.argmin()); out = [k]
    for b in reversed(back): k = int(b[k]); out.append(k)
    return [notes[k] for k in out[::-1]]
SHAPES = [lambda x: .35 + .5 * np.sin(np.pi * x), lambda x: .25 + .55 * x, lambda x: .85 - .6 * x, lambda x: .5 + .35 * np.sin(2 * np.pi * x), lambda x: .7 - .5 * np.sin(np.pi * x), lambda x: .5 - .35 * np.sin(2 * np.pi * x)]
RANGE = dict(verse=(-3, 9), chorus=(0, 12), bridge=(-1, 11))
def tune(p, loop, lex):
    """Lines of words with their notes. Verses are sung twice to the same tune with other words."""
    seed = zlib.crc32(p['id'].encode()); R = np.random.default_rng(seed); lo, hi = RANGE[p['kind']]
    feel = {'dance': .8, 'sun': .75, 'mid': .85, 'up': .5, 'folk': .2, 'slow': .15}[p['family']] + R.uniform(-.2, .2)
    form = [(0, 1, 0, 2), (0, 1, 0, 1), (0, 0, 1, 2), (0, 1, 2, 1)][int(R.choice(4, p=[.5, .25, .15, .1]))]
    shape = [SHAPES[i] for i in R.permutation(len(SHAPES))[:3]]
    pent = R.random() < .7; out, seen = [], {}
    for i, w in enumerate(p['words']):
        k = form[i % 4]; r = np.random.default_rng([seed, k]); st, we = syllables(w, lex), ends(w, lex)
        at = rhythm(st, we, r, p['kind'], feel); ln = lengths(at, r)
        # The last line comes home, the one before asks
        land = (0, 4, 7) if i % 4 == 3 else (2, 7, 9, 4) if i % 4 == 1 else None
        like = seen.get((k,)) ; pi = pitches(at, ln, st, loop, (i % 4) * 2, r, lo, hi, shape[k], land, pent, like)
        if like is None: seen[(k,)] = (at, pi)
        t, q = [], 0
        for a, l, x in zip(at, ln, pi):
            if a > q: t.append(f'r/{a - q}')
            t.append(f'{x}/{l}'); q = a + l
        if q < 32: t.append(f'r/{32 - q}')
        out.append([w, ' '.join(t)])
    return out
