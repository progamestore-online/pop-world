"""Sings the producers' songs. Run by voices.mjs while the game is being built, never on a player's device.

The voice is Kokoro (Apache 2.0), a model that normally reads text aloud. It is opened up here so that the length,
pitch and loudness of every sound are given from outside, which makes it sing. No recording of any singer is used.

  python voices.py <model folder> <jobs.json> <output folder> <worker> <workers> <stop at, unix time>
"""
import json, os, re, sys, time
import numpy as np
import onnx, onnxruntime as ort, soundfile as sf
from onnx import TensorProto as T, helper as H
from scipy.signal import resample_poly

HOME, JOBS, OUT, ME, ALL, UNTIL = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6])
RATE, FR, PAD, TAIL = 24000, 600 / 24000, 0.5, 0.7

# Words from other languages, spelled in the sounds the model knows
from songs import OWN_WORDS as OWN
VOWEL = set('AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ')
HUM = set('mnŋlɹɾwjvzðbdɡʒ')
SHORTEST = {**{c: 3 for c in 'ptkbdɡʧʤhszʃʒfvθð'}, **{c: 2 for c in 'mnŋlɹwj'}}

tokens, lexicon = {}, {}
for l in open(HOME + '/tokens.txt', encoding='utf8'):
    c, i = l.rstrip('\n').rsplit(' ', 1)
    tokens[c or ' '] = int(i)
tokens[' '] = 16
for l in open(HOME + '/lexicon-us-en.txt', encoding='utf8'):
    p = l.split()
    lexicon.setdefault(p[0], p[1:])
styles = np.fromfile(HOME + '/voices.bin', dtype=np.float32).reshape(-1, 510, 1, 256)

def only(m, names):
    """A copy of the model that holds just what these results need. Reading a line this way takes a twentieth of the time."""
    def uses(n):
        yield from n.input
        for a in n.attribute:
            for g in ([a.g] if a.HasField('g') else []) + list(a.graphs):
                yield from (o.name for o in g.output)
                for q in g.node:
                    yield from uses(q)
    c, need, nodes = onnx.ModelProto.FromString(m.SerializeToString()), set(names), []
    g = c.graph
    for n in reversed(g.node):
        if need.intersection(n.output):
            nodes.append(n.SerializeToString())
            need.update(uses(n))
    kept = [t.SerializeToString() for t in g.initializer if t.name in need]
    ends = [o.SerializeToString() for o in g.output if o.name in names]
    del g.node[:], g.initializer[:], g.output[:]
    g.node.extend(onnx.NodeProto.FromString(n) for n in reversed(nodes))
    g.initializer.extend(onnx.TensorProto.FromString(t) for t in kept)
    g.output.extend(onnx.ValueInfoProto.FromString(o) for o in ends)
    return c

def open_up():
    """Two copies of the model: one that tells how it would read a line, one that takes its lengths, pitch and loudness from us."""
    m = onnx.load(HOME + '/model.onnx')
    names = ('/Clip_output_0', '/If_output_0', '/If_1_output_0')
    for o in names:
        m.graph.output.append(H.make_tensor_value_info(o, T.FLOAT, None))
    onnx.save(only(m, names), HOME + '/read.onnx')
    del m.graph.output[-3:]
    for old, new in zip(names, ('dur', 'f0', 'amp')):
        for n in m.graph.node:
            for k, i in enumerate(n.input):
                if i == old:
                    n.input[k] = new
    m.graph.input.extend([H.make_tensor_value_info('dur', T.FLOAT, None), H.make_tensor_value_info('f0', T.FLOAT, [1, None]), H.make_tensor_value_info('amp', T.FLOAT, [1, None])])
    onnx.save(m, HOME + '/sing.onnx')

if ALL == 0:
    open_up()
    sys.exit()

opt = ort.SessionOptions()
opt.log_severity_level = 3
opt.intra_op_num_threads = 1
read, sing = ort.InferenceSession(HOME + '/read.onnx', opt), ort.InferenceSession(HOME + '/sing.onnx', opt)

def feed(ids, style):
    return {'tokens': np.array([[0, *ids, 0]], np.int64), 'style': style[len(ids)].astype(np.float32), 'speed': np.array([1], np.float32)}

def split(ph):
    """The sounds of a word as syllables: a consonant goes with the vowel after it, except one that closes."""
    ph = [p for p in ph if p not in 'ˈˌ']
    v = [i for i, p in enumerate(ph) if p in VOWEL]
    out, s = [], 0
    for a, b in zip(v, v[1:]):
        cut = b - 1 if b - a > 1 else b
        out.append(ph[s:cut])
        s = cut
    return out + [ph[s:]]

# How long before its place a sound is heard, how much of a vowel's ends stays at the speed of talking, and the longest consonant
EARLY, EDGE, CAP = 4, 4, 5

def line(words, notes, beat, style, seed=0):
    """notes: [midi or None, beats], one for each syllable. Gives the sound and how long it runs before the first beat."""
    ids, kind, syl, k = [], [], [], 0
    for w in words:
        for sy in split(list(OWN[w.lower()]) if w.lower() in OWN else lexicon[w.lower()]):
            for p in sy:
                ids.append(tokens[p]); kind.append(p); syl.append(k)
            k += 1
        ids.append(16); kind.append(' '); syl.append(k - 1)
    ids[-1] = tokens['.']
    n, sung, on, end, t = len(ids), [], [], [], 0
    for m, b in notes:
        if m is not None:
            sung.append(m); on.append(t); end.append(t + b * beat)
        t += b * beat
    if len(sung) != k:
        raise ValueError(f'{words}: {k} syllables, {len(sung)} notes')
    d, f, a = read.run(['/Clip_output_0', '/If_output_0', '/If_1_output_0'], feed(ids, style))
    d, f, a = d.reshape(-1), f.reshape(-1), a.reshape(-1)
    # The vowels start on the beat, and the consonants before them borrow from the note before
    lead = 8 * FR
    vi = [next(j for j in range(n) if syl[j] == i and kind[j] in VOWEL) for i in range(k)]
    cons = np.zeros(n)
    for j in range(n):
        if kind[j] == ' ':
            cons[j] = 1
        elif j not in vi:
            cons[j] = min(max(d[j + 1], SHORTEST.get(kind[j], 2)), CAP)
    dur = np.zeros(n + 2)
    x = lambda s: int(round((s + lead) / FR))
    for i in range(k):
        v, nxt = vi[i], vi[i + 1] if i + 1 < k else n
        room = (x(on[i + 1]) if i + 1 < k else x(end[-1])) - x(on[i])
        hold = min(room, x(end[i]) - x(on[i]))
        mid = list(range(v + 1, nxt))
        c = sum(cons[j] for j in mid)
        if c > room * .7:
            for j in mid:
                cons[j] = max(1, np.floor(cons[j] * room * .7 / c))
            c = sum(cons[j] for j in mid)
        gap = room - hold
        dur[v + 1] = max(2, room - c if gap < 3 else hold - 1)
        for j in mid:
            dur[j + 1] = cons[j]
        if gap >= 3:
            rest = [j for j in mid if kind[j] == ' ']
            dur[(rest[0] if rest else v) + 1] += max(0, room - dur[v + 1] - c)
    for j in range(vi[0]):
        dur[j + 1] = cons[j]
    # A line can start with a rest
    dur[0] = max(1, 8 - sum(cons[:vi[0]])) + x(on[0]) - x(0)
    dur[n] = max(dur[n], 2)
    dur[n + 1] = 8
    dur = np.round(dur).astype(np.float32)
    size = int(dur.sum()) * 2
    pos = np.concatenate([[0], np.cumsum(dur)]).astype(int) * 2
    was = np.concatenate([[0], np.cumsum(d)]).astype(int) * 2
    # What the voice does is heard a little before the place its lengths give, so everything moves up by that much
    pos[1:-1], was[1:-1] = np.maximum(pos[1:-1] - EARLY, 0), np.maximum(was[1:-1] - EARLY, 0)
    note = np.zeros(size)
    # Where each moment of the sung line sits in the spoken one: a long vowel is stretched in its middle, never at its ends
    at = np.zeros(size)
    for j in range(n + 2):
        o0, o1, q0, q1 = was[j], was[j + 1], pos[j], pos[j + 1]
        if q1 > q0 and o1 > o0:
            e = min(EDGE, (o1 - o0) // 2, (q1 - q0) // 2) if q1 - q0 > o1 - o0 else 0
            at[q0:q1] = np.interp(np.arange(q0, q1) + .5, [q0, q0 + e, q1 - e, q1], [o0, o0 + e, o1 - e, o1]) - .5
        else:
            at[q0:q1] = o0
    old = np.arange(len(a))
    amp = np.interp(at, old, a).astype(np.float32)
    voiced = np.interp(at, old, (f > 60).astype(float)) > .5
    # When talking, a voice creaks and fades at the end of a line. Sung vowels keep sounding, evenly, to the end of their note
    full = np.median(np.concatenate([amp[pos[v + 1]:pos[v + 2]] for v in vi]))
    for j in range(n):
        s = slice(pos[j + 1], pos[j + 2])
        if kind[j] in VOWEL:
            voiced[s] = True
            amp[s] = full + (amp[s] - full) * .3
        elif kind[j] in HUM:
            voiced[s] = True
            amp[s] = np.maximum(amp[s], full * .85)
        elif kind[j] == ' ' and pos[j + 2] - pos[j + 1] > 12:
            # A rest is silent. When talking, words run into each other, so the voice would hum through it
            q = np.arange(pos[j + 2] - pos[j + 1]); fade = np.clip(1 - np.minimum(q, q[::-1]) / 5, 0, 1)
            amp[s] = a.min() + (amp[s] - a.min()) * fade
            voiced[s] &= fade > 0
    starts = [pos[v + 1] for v in vi] + [size]
    for i in range(k):
        note[starts[i]:starts[i + 1]] = sung[i]
    note[:starts[0]] = sung[0]
    # Glide between notes and lean into each one from just below. Long notes stay straight, the way young pop singers hold them
    ker = np.hanning(9); ker /= ker.sum()
    g = np.convolve(np.pad(note, 4, mode='edge'), ker, 'valid')
    r = np.random.default_rng(seed)
    for i in range(k):
        q0, long = starts[i], starts[i + 1] - starts[i]
        dip = r.uniform(.05, .2)
        g[q0:q0 + min(7, long)] -= np.linspace(dip, 0, 7)[:min(7, long)]
        # A held note starts straight and then begins to wave, a little wider the longer it lasts
        if long > 34:
            tt = np.arange(long - 24)
            g[q0 + 24:starts[i + 1]] += np.minimum(.24, .07 + tt * .0022) * np.minimum(1, tt / 18) * np.sin(2 * np.pi * np.cumsum(5.1 + .5 * np.minimum(1, tt / 60)) * .0125)
        # The last note of a line lets go a little
        if i == k - 1 and long > 12:
            g[starts[i + 1] - 10:] -= np.linspace(0, .5, len(g) - starts[i + 1] + 10)
    # Nobody holds a note perfectly still
    knots = np.arange(0, size + 12, 12)
    g += np.interp(np.arange(size), knots, r.normal(0, .035, len(knots)))
    f0 = 440 * 2 ** ((g - 69) / 12) * voiced
    y = sing.run(['audio'], {**feed(ids, style), 'dur': dur[None], 'f0': f0[None].astype(np.float32), 'amp': amp[None]})[0]
    return np.asarray(y, np.float64).reshape(-1), lead - EARLY * .0125

def sung(words, notes, beat, style, seed):
    """A line with a small word before and after it, cut away again: on its own, a line starts and ends in a whisper."""
    high = [m for m, _ in notes if m is not None]; a, gap = .4, .25
    y, lead = line(['and', *words, 'and'], [(high[0], a / beat), (None, gap / beat), *notes, (None, gap / beat), (high[-1], a / beat)], beat, style, seed)
    y = y[int((a + gap) * RATE):]; n = int((lead + sum(b for _, b in notes) * beat + gap * .7) * RATE)
    # Then every note is brought near the same loudness, the way a singer works the microphone
    t, at, db = lead, [], []
    for m, b in notes:
        if m is not None:
            s = y[int((t + .02) * RATE):int((t + b * beat * .8) * RATE)]
            at.append(t + b * beat * .4); db.append(20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-5))
        t += b * beat
    want = np.median(db); lift = np.clip((want - np.array(db)) * .75, -6, 11)
    return y[:n] * 10 ** (np.interp(np.arange(len(y[:n])) / RATE, at, lift) / 20), lead

def song(job):
    style = sum(w * styles[v] for v, w in job['mix'])
    up, beat = job['young'] / 100, 60 / job['bpm']
    slot = int(round((8 * beat + PAD + TAIL) * RATE))
    whole = np.zeros(slot * len(job['lines']))
    for i, (words, notes) in enumerate(job['lines']):
        tune = [(None if p[0] == 'r' else int(p[0]) + job['key'] - 12 * np.log2(up), int(p[1]) / 4) for p in (q.split('/') for q in notes.split())]
        y, lead = sung(words.split(), tune, beat * up, style, i + 7)
        # Sung lower and slower, then played a little faster: that is what makes the voice sound young
        y, lead = resample_poly(y, 100, job['young']), lead / up
        loud = np.sqrt(np.mean(np.sort(y ** 2)[len(y) // 2:]))
        y *= .16 / max(loud, 1e-4)
        y = np.tanh(y * 1.1) / 1.1
        at = i * slot + int(round((PAD - lead) * RATE))
        y = y[:(i + 1) * slot - at]
        edge = 120
        y[:edge] *= np.linspace(0, 1, edge)
        y[-edge * 6:] *= np.linspace(1, 0, edge * 6)
        whole[at:at + len(y)] += y
    return whole

for i, job in enumerate(json.load(open(JOBS, encoding='utf8'))):
    if i % ALL != ME or time.time() > UNTIL:
        continue
    try:
        y = song(job)
        path = f"{OUT}/{job['name']}"
        sf.write(path + '.part', y, RATE, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.62)
        back, _ = sf.read(path + '.part')
        os.replace(path + '.part', path)
        # Where the sound first gets loud, so the game can line it up whatever the phone's decoder adds in front
        print(json.dumps([job['name'], round(float(np.argmax(np.abs(back) > .05)) / RATE, 4)]), flush=True)
    except Exception as e:
        print(f"{job['name']}: {e}", file=sys.stderr, flush=True)
