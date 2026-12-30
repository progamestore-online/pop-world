"""Mixes whole songs from parts the way the game does on a phone: any verse, chorus and bridge of a family, any beat, key and speed.
python mixes.py <sound font> <folder with sung parts> <out folder>"""
import sys, os, json, numpy as np, soundfile as sf
from scipy.signal import resample, resample_poly
sys.argv, args = sys.argv[:1], sys.argv[1:]
import beats as B
from parts import FAMILIES, PARTS
from pedalboard import Pedalboard, Compressor, HighpassFilter, PeakFilter, HighShelfFilter, Reverb, Delay, Distortion, Limiter, LowpassFilter, Chorus
SR = B.SR; WHAT = {p['id']: p for p in PARTS}
def stretch(y, r, w=.074, look=.014):
    """Longer or shorter (r) at the same key: short pieces are laid over each other where their waves fit best."""
    if abs(r - 1) < .002: return y
    y = y if y.ndim > 1 else y[:, None]
    N = int(w * SR) // 2 * 2; H = N // 2; L = int(look * SR); win = np.hanning(N + 1)[:N, None]; n = int(len(y) * r)
    x = np.pad(y, ((L + H, N + 2 * L + H), (0, 0))); m = x.mean(1); out = np.zeros((n + N + H, y.shape[1])); prev = None
    for k in range(n // H + 1):
        at = int(k * H / r) + L
        if prev is not None:
            # The piece that would follow on from the last one, and where near here something like it is
            want = m[prev + H:prev + H + N:3]; zone = m[at - L:at + L + N]
            c = np.array([np.dot(zone[j:j + N:3][:len(want)], want) / (np.linalg.norm(zone[j:j + N:3]) + 1e-6) for j in range(0, 2 * L, 6)]); at += int(c.argmax()) * 6 - L
        out[k * H:k * H + N] += x[at:at + N] * win; prev = at
    return out[H:H + n] if y.shape[1] > 1 else out[H:H + n, 0]
def shift(y, steps, speed):
    """To another key and another speed. Playing faster lifts the key by itself, so little is left to stretch."""
    k = 2 ** (steps / 12); n = int(round(len(y) / k)); y = resample(y, n, axis=0) if steps else y
    return stretch(y, k / speed)
def voices(folder, name, fam):
    """The lines of a sung part, each where it belongs in the part, at the speed it was sung."""
    y, sr = sf.read(f'{folder}/{name}.mp3'); y = resample_poly(y, 147, 80); b = 60 / fam['bpm']; slot = int(round((8 * b + 1.2) * 24000)) / 24000 * SR
    out = []
    lines = int(round(len(y) / slot))
    delay = 0.0
    for i in range(lines): out.append(y[int(i * slot):int((i + 1) * slot)])
    return out
def make(font, folder, out, title, verse, chorus, bridge, beat, steps, bpm, cast, power=1.):
    fam = FAMILIES[WHAT[verse]['family']]; b = 60 / fam['bpm']
    song = dict(id=title, bpm=fam['bpm'], key=fam['key'], v=fam['v'], c=fam['c'], b=fam['b'], beats=[beat], lines=[[w, t] for w, t in zip(WHAT[verse]['words'][0] + WHAT[verse]['words'][1] + WHAT[chorus]['words'][0], WHAT[verse]['tune'] * 2 + WHAT[chorus]['tune'])])
    desk = B.Desk(song, font); backing = B.GENRES[beat](desk); n = len(backing)
    dry = {k: np.zeros((n, 2)) for k in ('lead', 'back')}
    def put(where, name, first, bar, gain, pan=0., late=0.):
        for i, y in enumerate(voices(folder, name, fam)[first:first + 4]):
            at = int(((bar * 4 + i * 8) * b - .5 + late) * SR); a = max(0, -at); y = y[a:n - at if at + len(y) > n else None]; at = max(at, 0)
            dry[where][at:at + len(y)] += np.stack([y * np.sqrt((1 - pan) / 2), y * np.sqrt((1 + pan) / 2)], 1) * 1.414 * gain
    lead = cast[0]; second = cast[1 % len(cast)]; at = desk.at
    put('lead', f'{verse}-{lead}', 0, at['verse'], 1); put('lead', f'{verse}-{second}', 4, at['verse2'], 1); put('lead', f'{bridge}-{cast[2 % len(cast)]}', 0, at['break'], 1)
    for j, c in enumerate(('chorus', 'chorus2')):
        put('lead', f'{chorus}-{lead}', 0, at[c], 1)
        for k, (v, pan) in enumerate(zip([cast[1 % len(cast)], cast[-1]] if len(cast) > 1 else [lead, lead], (-.75, .75))):
            put('back', f'{chorus}-{v}u', 0, at[c], .5 if j else .4, pan, .012 + .011 * k)
        for k, v in enumerate(cast[1:]): put('back', f'{chorus}-{v}', 0, at[c], .45, (.35, -.35)[k % 2], .008)
    speed = bpm / fam['bpm']
    lead_, back_ = [shift(dry[k], steps, speed) for k in ('lead', 'back')]; backing = shift(backing, steps, speed); spb = 60 / bpm
    m = min(len(lead_), len(back_), len(backing)); P = lambda fx, y: Pedalboard(fx)(y[:m].T.astype(np.float32), SR).T
    lead_ = P([HighpassFilter(110), PeakFilter(300, -2, .9), Compressor(-24, 4, 4, 80), PeakFilter(3200, 2.5, .8), HighShelfFilter(8000, 4)], lead_)
    # A little grit up high gives back the air that the voice model leaves out
    air = P([HighpassFilter(5200), Distortion(18), HighpassFilter(8500)], lead_); lead_ = lead_ + air * .035
    back_ = P([HighpassFilter(200), Compressor(-26, 4, 4, 80), HighShelfFilter(7000, 3), Chorus(.6, .12, mix=.3)], back_)
    lev = lambda y: np.sqrt((lambda e: e[e > e.max() * .02].mean())((y ** 2).mean(1)))
    lead_ *= .2 / lev(lead_); back_ *= .085 / lev(back_)
    dry_ = lead_ + back_
    echo = P([Delay(spb * .75, .28, 1), HighpassFilter(400), LowpassFilter(4500)], lead_); hall = P([HighpassFilter(300), Reverb(.6, .4, 1, 0, 1), LowpassFilter(9000)], lead_ * .8 + back_ * 1.6 + echo * .3)
    env = np.convolve(np.abs(lead_).mean(1), np.ones(2205) / 2205, 'same'); duck = 1 - .16 * np.clip(env / .08, 0, 1)
    y = backing[:m] * .5 * power * duck[:, None] + dry_ + echo * .11 + hall * .16
    y = P([Compressor(-12, 1.8, 15, 150)], y); loud = lambda y: B.pyloudnorm.Meter(SR).integrated_loudness(y.astype(float))
    # The limiter only catches the highest peaks, so quiet parts stay quieter than the chorus
    y *= 10 ** ((-14 - loud(y)) / 20); y = P([Limiter(-2, 90)], y); y *= min(10 ** ((-13 - loud(y)) / 20), .9 / np.abs(y).max())
    end = int((B.BARS * 4 * spb + 2.4) * SR); y = y[:end]; y[-SR:] *= np.linspace(1, 0, SR)[:, None]
    sf.write(f'{out}/{title}.mp3', np.clip(y, -.99, .99), SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.25)
    v = lambda a: 20 * np.log10(lev(a) + 1e-9)
    print(title, f'{len(y) / SR:.0f}s, left to stretch {2 ** (steps / 12) / speed:.3f}, voice {v(dry_):.1f} dB over music {v(backing[:m] * .5 * power):.1f} dB, peak {np.abs(y).max():.2f}', flush=True)
if __name__ == '__main__':
    font, folder, out = args[:3]
    make(font, folder, out, 'Sample 1 - dance pop, fast', 'station', 'turnitup', 'slowitdown', 'dance', 2, 122, [0])
    make(font, folder, out, 'Sample 2 - Latin pop group, slower, same chorus', 'kitchen', 'turnitup', 'slowitdown', 'latin', -2, 102, [3, 0, 2])
    make(font, folder, out, 'Sample 3 - ballad, slow', 'letter', 'stay', 'snow', 'piano', -1, 76, [4])
