"""Records the backing music: one stereo track for each song in each genre that suits it.
python beats.py <sound font .sf2> <out folder> <worker> <workers> [only]
Real instruments come from the FluidR3 sound font (MIT licence); drum machines and synths are made here."""
import json, os, subprocess, sys, tempfile
import numpy as np, mido, soundfile as sf, pyloudnorm
from pedalboard import (Pedalboard, Compressor, Limiter, Reverb, Chorus, Distortion, HighpassFilter, LowpassFilter,
                        HighShelfFilter, LowShelfFilter, PeakFilter, Delay, Gain, Phaser)
from scipy.signal import butter, sosfilt
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SONGS = json.load(open(HERE + '/../src/audio/songs.json'))
DEG = [0, 2, 4, 5, 7, 9, 11]
# The whole track, in bars. The game cuts the sections it needs out of it (see music.ts)
FORM = [('intro', 2), ('verse', 8), ('chorus', 8), ('verse2', 8), ('break', 8), ('chorus2', 8), ('end', 1)]
POWER = dict(intro=.35, verse=.5, chorus=.85, verse2=.65, **{'break': .55}, chorus2=1, end=.8)
BARS = sum(n for _, n in FORM)

# ---------- single sounds ----------
def filt(y, kind, f, order=2):
    return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), y, axis=0)
def T(n): return np.arange(int(n * SR)) / SR
R = np.random.default_rng(5)
def noise(n): return R.normal(0, 1, int(n * SR))
def kick(kind='house'):
    t = T(.5)
    f0, f1, drop, dec, click = dict(house=(170, 48, 38, 7.5, .5), soft=(120, 50, 30, 9, .15), deep=(140, 42, 28, 5, .25), linn=(210, 58, 50, 10, .7), dhol=(190, 62, 24, 9, .4))[kind]
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * drop)) / SR
    y = np.sin(ph) * np.exp(-t * dec) + click * filt(noise(.5), 'highpass', 2500) * np.exp(-t * 260) * .5
    return np.tanh(y * 1.9) * .9
def clap():
    t = T(.35); y = np.zeros(len(t)); n = filt(noise(.35), 'bandpass', [900, 5200])
    for d, g in ((0, .7), (.011, .8), (.022, .9), (.031, 1)):
        k = int(d * SR); y[k:] += g * n[:len(t) - k] * np.exp(-t[:len(t) - k] * (90 if d < .03 else 17))
    return y * .75
def snare(kind='tight'):
    t = T(.45); dec, tone, f = dict(tight=(17, .6, 195), gate=(6.5, .55, 180), rnb=(20, .4, 210))[kind]
    y = tone * np.sin(2 * np.pi * (f * t + 1.4 * (1 - np.exp(-t * 40)))) * np.exp(-t * 22) + .62 * filt(noise(.45), 'bandpass', [1100, 9500]) * np.exp(-t * dec)
    if kind == 'gate': y *= np.clip((.27 - t) * 60, 0, 1)
    return np.tanh(y * 1.3)
def hat(open_=False, bright=1.):
    n = .32 if open_ else .09; t = T(n)
    m = sum(np.sign(np.sin(2 * np.pi * f * bright * t + p)) for f, p in ((3170, 0), (4230, 1), (5410, 2), (6790, .5), (8210, 2.2))) / 5
    return filt(m * .5 + noise(n) * .45, 'highpass', 7200) * np.exp(-t * (11 if open_ else 65)) * .8
def shaker():
    t = T(.1); return filt(noise(.1), 'bandpass', [5200, 12500]) * np.minimum(1, t * 90) * np.exp(-t * 42) * .8
def rim():
    t = T(.09); return (np.sin(2 * np.pi * 1720 * t) * .6 + np.sin(2 * np.pi * 540 * t) * .6) * np.exp(-t * 85)
def snap():
    t = T(.2); return filt(noise(.2), 'bandpass', [1500, 3800]) * (np.exp(-t * 60) + .35 * np.exp(-t * 18)) * .9
def tom(f):
    t = T(.5); return np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t * 22))) / SR) * np.exp(-t * 7.5)) + filt(noise(.5), 'bandpass', [400, 3000]) * np.exp(-t * 40) * .2
def crash():
    t = T(2.6); return (filt(noise(2.6), 'highpass', 4200) * .6 + filt(noise(2.6), 'bandpass', [2500, 8000]) * .3) * np.exp(-t * 1.9)
def tilli():
    t = T(.12); return np.tanh(1.5 * (np.sin(2 * np.pi * 410 * t) * .6 + np.sin(2 * np.pi * 690 * t) * .4 + filt(noise(.12), 'bandpass', [1500, 6000]) * .5) * np.exp(-t * 48))
def dhum():
    t = T(.42); return np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(74 + 60 * np.exp(-t * 26)) / SR) * np.exp(-t * 8)) + filt(noise(.42), 'bandpass', [300, 1800]) * np.exp(-t * 60) * .4
hz = lambda m: 440 * 2 ** ((np.asarray(m, float) - 69) / 12)
def saw(f, t, ph=0.):
    # A saw with its corner rounded (polyBLEP), so high notes do not whistle
    dt = f / SR; x = (f * t + ph) % 1; y = 2 * x - 1
    a = x < dt; b = x > 1 - dt; u = x[a] / dt; y[a] -= u + u - u * u - 1; v = (x[b] - 1) / dt; y[b] -= v * v + v + v + 1
    return y
def adsr(n, a, d, s, r, hold):
    t = np.arange(n) / SR; e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-3)))
    k = int(hold * SR)
    if k < n: e[k:] = e[min(k, n - 1)] * np.exp(-(t[k:] - hold) / r)
    return e
def sweep(y, f):
    """Low pass whose corner follows f."""
    out = np.zeros_like(y); z = 512; sos_z = [None] * (y.shape[1] if y.ndim > 1 else 1)
    zi = None
    for i in range(0, len(y), z):
        s = butter(2, min(.95, max(60, f[min(i, len(f) - 1)]) / (SR / 2)), 'low', output='sos')
        if zi is None: zi = np.zeros((s.shape[0], 2) + y.shape[1:])
        out[i:i + z], zi = sosfilt(s, y[i:i + z], axis=0, zi=zi)
    return out
def super_saw(m, dur, a=.01, r=.18, bright=5200, dec=.5, sus=.75, voices=7, spread=.16):
    n = int((dur + r * 4) * SR); t = np.arange(n) / SR; y = np.zeros((n, 2)); g = np.random.default_rng(int(m * 10))
    for i in range(voices):
        d = (i / (voices - 1) * 2 - 1); s = saw(hz(m + d * spread), t, g.random()); p = d * .8
        y[:, 0] += s * np.sqrt((1 - p) / 2); y[:, 1] += s * np.sqrt((1 + p) / 2)
    e = adsr(n, a, dec, sus, r, dur)
    return filt(y / voices ** .5, 'lowpass', min(16000, bright)) * e[:, None] * .5
def pluck(m, dur, bright=3500):
    n = int((dur + .5) * SR); t = np.arange(n) / SR; f = hz(m)
    y = sum(saw(f * 2 ** (d / 1200), t, p) for d, p in ((-7, 0), (6, .4))) * .5 + .4 * np.sin(2 * np.pi * f * t)
    return sweep(y, bright * np.exp(-t * 9) + f * 1.5) * adsr(n, .003, .22, .12, .16, dur) * .7
def bass(m, dur, kind):
    n = int((dur + .12) * SR); t = np.arange(n) / SR; f = hz(m)
    if kind == 'sub':
        ph = 2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t * 60))) / SR
        return np.tanh(1.7 * np.sin(ph)) * adsr(n, .004, 1.4, .3, .05, dur) + .12 * np.tanh(4 * np.sin(ph)) * adsr(n, .004, .3, .1, .05, dur)
    y = .55 * saw(f, t) + .35 * saw(f * 1.004, t, .3) + .6 * np.sin(2 * np.pi * f * t)
    cut = dict(house=(1500, 9, 260), synth=(2100, 7, 380), funk=(1700, 14, 300))[kind]
    return np.tanh(1.3 * sweep(y, cut[0] * np.exp(-t * cut[1]) + cut[2])) * adsr(n, .004, .35, .65, .03, dur)
def bell(m, dur):
    n = int((dur + 1.1) * SR); t = np.arange(n) / SR; f = hz(m)
    return np.sin(2 * np.pi * f * t + 1.7 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 3.2) * .5
def logdrum(m, dur):
    n = int((dur + .25) * SR); t = np.arange(n) / SR; f = hz(m)
    return np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * np.exp(-t * 45))) / SR + .8 * np.exp(-t * 18) * np.sin(2 * np.pi * 2 * f * t)) * adsr(n, .002, .28, .25, .06, dur))
def riser(dur):
    t = T(dur); x = t / dur; return sweep(noise(dur), 400 + 9000 * x ** 2) * x ** 2.2 * .8
def boom():
    t = T(1.6); return np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t * 7)) / SR) * np.exp(-t * 2.6)

# ---------- a song on the desk ----------
class Desk:
    def __init__(s, song, font):
        s.s, s.font, s.spb = song, font, 60 / song['bpm']
        s.n = int((BARS * 4 * s.spb + 3.2) * SR)
        s.root = song['key'] - 12 + (-12 if song['key'] > 65 else 0)
        s.bars, s.at, b = [], {}, 0
        for kind, n in FORM:
            s.at[kind] = b
            for i in range(n):
                loop = song['c'] if kind.startswith('chorus') else song.get('b', song['c']) if kind == 'break' else song['v']
                s.bars.append((b + i, kind, i, n, 0 if kind == 'end' else loop[i % 4], POWER[kind]))
            b += n
        s.stems, s.r, s.swing, s.kicks = {}, np.random.default_rng(song['bpm']), 0., []
    def sec(s, beat):
        """Seconds for a place in beats, with swing on the off sixteenths."""
        st = beat * 4; k = int(np.floor(st + 1e-6))
        return (beat + (s.swing / 4 if k % 2 else 0)) * s.spb
    def buf(s, name): return s.stems.setdefault(name, np.zeros((s.n, 2)))
    def put(s, name, y, t, g=1., pan=0.):
        i = int(t * SR); i = max(i, 0); b = s.buf(name); y = y[:s.n - i]
        if y.ndim == 1: y = np.stack([y * np.sqrt((1 - pan) / 2), y * np.sqrt((1 + pan) / 2)], 1) * 1.414
        b[i:i + len(y)] += y * g
    def chord(s, d, ext=0):
        """The notes of a chord above the key: 0 plain, 1 with the seventh, 2 with the ninth too."""
        return [s.root + DEG[(d + k) % 7] + 12 * ((d + k) // 7) for k in [0, 2, 4, 6, 8][:3 + ext]]
    def voiced(s, d, mid, ext=0, rootless=False):
        """The chord with every note as near to the middle as it can be, so hands move little between chords."""
        n = s.chord(d, ext)
        return sorted({mid + ((x - mid + 6) % 12) - 6 for x in (n[1:] if rootless else n)})
    def low(s, d, lo=31):
        n = s.chord(d)[0]
        return lo + (n - lo) % 12
    def play(s, name, prog, events, bank=0, spread=0., tight=.006, bend=None):
        """Real instruments. events: place in beats, length in beats, note, how hard (0 to 1)."""
        m = mido.MidiFile(ticks_per_beat=500); tr = mido.MidiTrack(); m.tracks.append(tr); ch = 9 if bank == 128 else 0
        msgs = [(0, mido.Message('program_change', channel=ch, program=prog))]
        for b, l, n, v in events:
            t = max(0, s.sec(b) + s.r.normal(0, tight) + .004); v = int(np.clip(v * 127 + s.r.normal(0, 4), 12, 127))
            msgs += [(t, mido.Message('note_on', channel=ch, note=int(n), velocity=v)), (t + max(.04, l * s.spb), mido.Message('note_off', channel=ch, note=int(n)))]
        last = 0
        for t, x in sorted(msgs, key=lambda q: (q[0], q[1].type != 'note_off')):
            k = int(t * 1000); tr.append(x.copy(time=k - last)); last = k
        with tempfile.TemporaryDirectory() as d:
            m.save(d + '/a.mid')
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', d + '/a.wav', s.font, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            y, _ = sf.read(d + '/a.wav')
        y = y[:s.n]
        if spread:
            # Moves a dry instrument to one side
            w = y.mean(1); y = np.stack([w * np.sqrt((1 - spread) / 2), w * np.sqrt((1 + spread) / 2)], 1) * 1.414
        s.buf(name)[:len(y)] += y
    def hits(s, name, make, pattern, where, g=1., pan=0., loose=.004):
        """A drum pattern of 16 steps (X hard, x normal, o soft) in every bar for which `where(kind, i, n)` is true."""
        shots = [make() for _ in range(3)]
        for b, kind, i, n, d, p in s.bars:
            if not where(kind, i, n): continue
            pt = pattern(kind, i, n) if callable(pattern) else pattern
            for k, c in enumerate(pt):
                if c == '.': continue
                t = s.sec(b * 4 + k * 4 / len(pt)) + s.r.normal(0, loose); v = dict(X=1., x=.72, o=.36)[c] * s.r.uniform(.92, 1.06)
                s.put(name, shots[int(s.r.integers(3))], t, g * v, pan)
                if name == 'kick': s.kicks.append(t)
    def fx(s, crashes=.5, rise=.4):
        for kind in ('chorus', 'chorus2', 'verse2', 'end'):
            s.put('fx', crash(), s.sec(s.at[kind] * 4), crashes * (1 if 'chorus' in kind else .55), .15)
        for kind in ('chorus', 'chorus2'):
            r = riser(4 * s.spb); s.put('fx', r, s.sec(s.at[kind] * 4) - len(r) / SR, rise)
            s.put('fx', boom(), s.sec(s.at[kind] * 4), rise * 1.2)
    def tune(s, which):
        """The sung tune as notes: chorus lines at every chorus."""
        out = []
        for kind in which:
            for l in range(4):
                q = 0
                first = 8 if 'chorus' in kind else 4 if kind == 'verse2' else 0
                for x in s.s['lines'][first + l][1].split():
                    a, b = x.split('/')
                    if a != 'r': out.append((s.at[kind] * 4 + l * 8 + q / 4, int(b) / 4 * .95, s.s['key'] + int(a)))
                    q += int(b)
        return out
    def mix(s, plan, duck=0., glue=-16, wide=1.):
        """plan: stem -> (loudness in dB, effects, how much hall)."""
        out, send = np.zeros((s.n, 2)), np.zeros((s.n, 2))
        env = np.ones(s.n)
        if duck:
            L = int(.26 * SR); shape = 1 - duck * np.exp(-np.arange(L) / SR * 11) * np.minimum(1, np.arange(L) / 60)
            for t in s.kicks:
                i = int(t * SR); env[i:i + L] = np.minimum(env[i:i + L], shape[:len(env[i:i + L])])
        a, b = int(s.at['chorus2'] * 4 * s.spb * SR), int(s.at['end'] * 4 * s.spb * SR)
        for name, (db, fx, wet) in plan.items():
            if name not in s.stems or not s.stems[name].any(): continue
            y = s.stems[name].astype(np.float32)
            if fx: y = Pedalboard(fx)(y.T, SR).T
            # How loud it is where it plays, in the last chorus if it plays there
            e = (y ** 2).mean(1); part = e[a:b]; e = part if part.mean() > e.max() * 1e-3 else e
            e = e[e > e.max() * 1e-3]
            y = y * (10 ** (db / 20) / max(np.sqrt(e.mean()), 1e-6))
            if duck and name not in ('kick', 'drums', 'perc', 'fx', 'snare', 'hat'): y = y * env[:, None]
            out += y; send += y * wet
        hall = Pedalboard([HighpassFilter(260), Reverb(room_size=.72, damping=.45, wet_level=1, dry_level=0, width=1), LowpassFilter(9000)])
        out += hall(send.T.astype(np.float32), SR).T
        # The low end stays in the middle, the rest is as wide as the genre likes
        mid, side = out.mean(1), (out[:, 0] - out[:, 1]) / 2
        side = filt(side, 'highpass', 160) * wide * 1.45
        out = np.stack([mid + side, mid - side], 1)
        # Whole sections breathe: quiet verses, big choruses
        ride = np.ones(s.n); 
        for b_, kind, i, n, d, p in s.bars:
            ride[int(b_ * 4 * s.spb * SR):] = {'intro': .8, 'verse': .84, 'verse2': .9, 'break': .86, 'end': .95}.get(kind, 1)
        k = int(.03 * SR); ride = np.convolve(np.pad(ride, (k, 0), mode='edge'), np.ones(k) / k, 'full')[k:k + s.n]
        out *= ride[:, None]
        # Room for the singer around 2.5 kHz, a little warmth and air, then glue
        out = Pedalboard([HighpassFilter(30), PeakFilter(2600, -3, .8), PeakFilter(320, -1.5, .9), LowShelfFilter(95, 1.2), HighShelfFilter(9000, 2.), Compressor(glue, 2.2, 18, 160)])(out.T.astype(np.float32), SR).T
        meter = pyloudnorm.Meter(SR); out = out * 10 ** ((-13.5 - meter.integrated_loudness(out.astype(float))) / 20)
        out = Pedalboard([Limiter(-1.2, 90)])(out.T.astype(np.float32), SR).T
        fade = int(1.2 * SR); out[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
        return np.clip(out, -.98, .98)

exec(open(HERE + '/genres.py').read())

def bounce(song, genre, font, path):
    y = GENRES[genre](Desk(song, font))
    sf.write(path + '.part', y, SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.55)
    back, _ = sf.read(path + '.part'); os.replace(path + '.part', path)
    return round(float(np.argmax(np.abs(back[:, 0]) > .05)) / SR, 4)

if __name__ == '__main__':
    font, out, me, all_ = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    only = sys.argv[5:] 
    jobs = [(s, g) for s in SONGS for g in s['beats']]
    for i, (s, g) in enumerate(jobs):
        name = f"beat-{s['id']}-{g}"
        if i % all_ != me or (only and name[5:] not in only): continue
        print(json.dumps([name, bounce(s, g, font, f'{out}/{name}.mp3')]), flush=True)
