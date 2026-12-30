"""Records the band. For every song family and beat: four ways to play eight bars (calm, groove, break, big) over each of the
family's three chord loops, and an ending. The ten first songs get their own. The game puts the pieces end to end, live.
Run: python backing.py <sound font> <out folder> <worker> <workers> [names]   (prints [name, seconds until the sound starts])"""
import json, os, sys
import numpy as np, soundfile as sf
import beats
from parts import FAMILIES, KEY
SR, PRE, POST = beats.SR, .05, .15
WAYS = dict(verse='calm', verse2='groove', chorus2='big'); WAYS['break'] = 'break'

def save(y, desk, bar, bars, path):
    """Cuts whole bars, with a little more on both sides so that one piece can melt into the next."""
    a, b = int((desk.sec(bar * 4) - PRE) * SR), int((desk.sec((bar + bars) * 4) + (POST if bars > 1 else 2.6)) * SR)
    x = np.concatenate([np.zeros((max(0, -a), 2)), y[max(0, a):b]]).copy(); k = int(.02 * SR)
    x[:k] *= np.linspace(0, 1, k)[:, None]; x[-k:] *= np.linspace(1, 0, k)[:, None]
    sf.write(path + '.part', x, SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.8)
    back, _ = sf.read(path + '.part'); os.replace(path + '.part', path)
    print(json.dumps([os.path.basename(path)[:-4], round(float(np.argmax(np.abs(back[:, 0]) > .05)) / SR, 4)]), flush=True)

def record(song, beat, form, font):
    beats.FORM, beats.BARS = form, sum(n for _, n in form)
    d = beats.Desk(song, font)
    return beats.GENRES[beat](d), d

def family(name, beat, font, out):
    f = FAMILIES[name]
    form = [('intro', 2), ('verse', 8), ('chorus', 1), ('verse2', 8), ('break', 8), ('chorus2', 8), ('end', 1)]
    for part in 'vcb':
        y, d = record(dict(bpm=f['bpm'], key=KEY, v=f[part], c=f[part], b=f[part], lines=[['', 'r/32']] * 12), beat, form, font)
        for k, way in WAYS.items(): save(y, d, d.at[k], 8, f'{out}/b-{name}-{beat}-{part}-{way}.mp3')
        if part == 'v':
            save(y, d, 0, 2, f'{out}/b-{name}-{beat}-intro.mp3'); save(y, d, d.at['end'], 1, f'{out}/b-{name}-{beat}-end.mp3')

def first(song, beat, font, out):
    form = [('intro', 2), ('verse', 8), ('chorus', 8), ('verse2', 8), ('break', 8), ('chorus2', 8), ('end', 1)]
    y, d = record(song, beat, form, font); n = f"b-{song['id']}-{beat}"
    for k, bars, piece in (('intro', 2, 'intro'), ('verse', 8, 'v-calm'), ('verse2', 8, 'v-groove'), ('chorus', 8, 'c-groove'), ('chorus2', 8, 'c-big'), ('end', 1, 'end')): save(y, d, d.at[k], bars, f'{out}/{n}-{piece}.mp3')

if __name__ == '__main__':
    font, out, me, all_, only = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5:]
    jobs = [(family, n, b) for n, f in FAMILIES.items() for b in f['beats']] + [(first, s, b) for s in beats.SONGS for b in s['beats']]
    for i, (do, a, b) in enumerate(jobs):
        n = f"{a if isinstance(a, str) else a['id']}-{b}"
        if i % all_ == me and (not only or n in only): do(a, b, font, out)
