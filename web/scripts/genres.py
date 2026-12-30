# The ten producers' ways of arranging. Read by beats.py, which has the instruments and the mixing desk.
big = lambda k, i=0, n=0: k.startswith('chorus')
sung = lambda k, i=0, n=0: k.startswith('chorus') or k.startswith('verse')
every = lambda k, i=0, n=0: k != 'end'
full = lambda k, i=0, n=0: k != 'end' and k != 'intro' and not (k == 'break' and i >= n - 2)
later = lambda k, i=0, n=0: k in ('verse2', 'chorus', 'chorus2')
one = lambda k, i=0, n=0: k == 'end' and i == 0
def fill(base, last):
    """The pattern, with something different in the last bar of a section."""
    return lambda k, i, n: last if i == n - 1 and k != 'end' else ('X' + '.' * 15 if k == 'end' else base)
def comp(D, where, steps, mid, ext=0, length=.45, v=.7, rootless=False, strum=0.):
    """Chords on the given steps. strum spreads the notes, down on the beat and up off it."""
    out = []
    for b, k, i, n, d, p in D.bars:
        if not where(k, i, n): continue
        ch = D.voiced(d, mid, ext, rootless)
        for j, st in enumerate(steps(k, i) if callable(steps) else steps):
            notes = ch if (st % 4 == 0 or not strum) else ch[::-1]
            for q, x in enumerate(notes):
                out.append((b * 4 + st / 4 + q * strum, length(k) if callable(length) else length, x, v * (.75 + .3 * p) * (1 if st % 4 == 0 else .84)))
    return out
def hold(D, where, mid, ext=0, v=.5, rootless=False):
    return [(b * 4, 3.95, x, v * (.7 + .35 * p)) for b, k, i, n, d, p in D.bars if where(k, i, n) for x in D.voiced(d, mid, ext, rootless)]
def riff(D, where, mid, steps, picks, length=.4, v=.7, ext=0):
    """A little tune made of chord notes: the same shape every bar, so it is easy to remember."""
    out = []
    for b, k, i, n, d, p in D.bars:
        if not where(k, i, n): continue
        ch = D.voiced(d, mid, ext); ch = ch + [x + 12 for x in ch] + [x + 24 for x in ch]
        for j, st in enumerate(steps): out.append((b * 4 + st / 4, length, ch[picks[(j + (len(steps) if i % 2 and len(picks) > len(steps) else 0)) % len(picks)]], v * (1 if j % 2 == 0 else .82)))
    return out
def bassline(D, where, steps, lo=31, length=.45, walk=True, v=.8):
    """steps: (sixteenth, 0 root, 1 fifth, 2 octave). The last note of a bar leans into the next chord."""
    out = []
    for q, (b, k, i, n, d, p) in enumerate(D.bars):
        if not where(k, i, n): continue
        r = D.low(d, lo); f = D.chord(d)[2]; f = r + (f - r) % 12
        for st, w in steps: out.append((b * 4 + st / 4, length, (r, f, r + 12)[w], v * (1 if st % 4 == 0 else .85)))
        if walk and i % 4 == 3 and q + 1 < len(D.bars) and D.bars[q + 1][1] != 'end':
            to = D.low(D.bars[q + 1][4], lo); out.append((b * 4 + 3.75, .22, to + (2 if to < r else -1), v * .8))
    return out
def synth(D, name, make, events, g=1., pan=0.):
    memo = {}
    for b, l, n, v in events:
        k = (int(n), round(l, 2))
        if k not in memo: memo[k] = make(int(n), l * D.spb)
        D.put(name, memo[k], D.sec(b), g * v, pan)
def double(D, which, make_or_prog, name, up=0, v=.6):
    ev = [(b, l, n + up, v) for b, l, n in D.tune(which)]
    if callable(make_or_prog): synth(D, name, make_or_prog, ev)
    else: D.play(name, make_or_prog, ev)
def final(D, prog, mid, v=.7, name='chords'):
    D.play(name, prog, [(D.at['end'] * 4, 3.6, x, v) for x in D.voiced(0, mid, 0)])
def tomfill(D):
    for kind in ('chorus', 'chorus2', 'verse2', 'end'):
        b = D.at[kind] * 4 - 1
        for j, f in enumerate((190, 190, 145, 105)): D.put('drums', tom(f), D.sec(b + j / 4), .55 + j * .1, (-.4, -.2, .2, .45)[j])
ROOM = lambda s=.2, w=.15: Reverb(room_size=s, damping=.6, wet_level=w, dry_level=1 - w, width=1)
ECHO = lambda D, m=.22, b=.75: Delay(b * D.spb, .32, m)

def dance(D):
    D.hits('kick', kick, fill('X...X...X...X...', 'X...X...X.......'), lambda k, i, n: k not in ('intro',) and not (k == 'break' and i >= n - 2))
    D.hits('drums', clap, '....X.......X...', full, .8); D.hits('hat', lambda: hat(True), '..x...x...x...x.', later, .5, .15)
    D.hits('hat', hat, 'x.oxx.oxx.oxx.ox', every, .32, -.2); D.hits('perc', shaker, 'oxoxoxoxoxoxoxox', big, .3, .4)
    D.hits('drums', snare, lambda k, i, n: 'o.o.x.x.xxxxXXXX' if i == n - 1 else 'x...x...x.x.x.x.', lambda k, i, n: k == 'break' and i >= n - 2, .45)
    synth(D, 'bass', lambda m, l: bass(m, l, 'house'), bassline(D, full, [(2, 0), (3, 0), (6, 0), (7, 2), (10, 0), (11, 0), (14, 2), (15, 0)], 31, .22))
    synth(D, 'sub', lambda m, l: bass(m, l, 'sub'), [(b * 4 + .25, 3.6, D.low(d, 31), .8) for b, k, i, n, d, p in D.bars if big(k)])
    D.play('piano', 0, comp(D, lambda k, i, n: not big(k) and k != 'end', [0, 3, 6, 10, 13], 64, 1, .4, .8))
    synth(D, 'saws', lambda m, l: super_saw(m, l, .006, .12, 6500), comp(D, big, [0, 3, 6, 8, 11, 14], 66, 1, .5, .8) + [(D.at['end'] * 4, 2.5, x, .8) for x in D.voiced(0, 66)])
    synth(D, 'pad', lambda m, l: super_saw(m, l, .5, .5, 1500, 2, .9), hold(D, lambda k, i, n: k != 'end', 58, 1))
    synth(D, 'arp', lambda m, l: pluck(m, l, 5200), riff(D, lambda k, i, n: k in ('intro', 'verse2', 'break') or big(k), 72, [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], [0, 2, 1, 3, 2, 4, 3, 2, 1, 2], .16, .6), pan=.1)
    double(D, ['chorus2'], lambda m, l: super_saw(m, l, .012, .12, 4200, voices=5), 'lead', 0, .5)
    D.fx(.5, .5)
    return D.mix(dict(kick=(-11, [], 0), drums=(-16, [], .1), hat=(-27, [], .03), perc=(-31, [], .05), bass=(-15, [Compressor(-18, 3)], 0), sub=(-19, [], 0), piano=(-17, [Chorus(.6, .15, mix=.25), HighpassFilter(180)], .12),
        saws=(-16.5, [HighpassFilter(220), Chorus(.8, .2, mix=.3)], .16), pad=(-25, [HighpassFilter(180)], .2), arp=(-24, [ECHO(D)], .2), lead=(-26, [HighpassFilter(300), ECHO(D, .18)], .2), fx=(-24, [], .3)), duck=.62, wide=1.15)

def neon(D):
    D.hits('kick', lambda: kick('linn'), fill('X.......X.x.....', 'X.......X...X...'), full); D.hits('snare', lambda: snare('gate'), '....X.......X...', full, .9)
    D.hits('hat', hat, 'x.x.x.x.x.x.x.x.', every, .4, .2); D.hits('hat', lambda: hat(True), '..............x.', later, .4, .2); tomfill(D)
    synth(D, 'bass', lambda m, l: bass(m, l, 'synth'), bassline(D, every, [(s, 2 if s % 4 == 2 else 0) for s in range(0, 16, 2)] + [(s, 0) for s in (3, 7, 11, 15)], 31, .2))
    synth(D, 'pad', lambda m, l: super_saw(m, l, .25, .5, 2600, 2, .9, 5, .1), hold(D, every, 60, 1) + [(D.at['end'] * 4, 3.4, x, .5) for x in D.voiced(0, 60)])
    synth(D, 'brass', lambda m, l: super_saw(m, l, .03, .2, 3800, .7, .7, 5, .1), comp(D, big, [0, 6, 12], 64, 0, lambda k: 1.1, .8))
    synth(D, 'arp', lambda m, l: pluck(m, l, 4200), riff(D, lambda k, i, n: k != 'verse' and k != 'end', 70, list(range(0, 16, 2)), [0, 2, 3, 4, 3, 2, 1, 2], .2, .6))
    synth(D, 'bell', bell, riff(D, lambda k, i, n: k in ('intro', 'verse', 'break'), 76, [0, 6, 12], [2, 1, 0, 1, 2, 3], .8, .6))
    D.play('gtr', 28, riff(D, lambda k, i, n: k in ('verse2', 'chorus', 'chorus2'), 58, [0, 3, 6, 10, 14], [0, 1, 2, 1, 0], .16, .75), spread=-.45)
    double(D, ['chorus2'], lambda m, l: super_saw(m, l, .02, .16, 3600, voices=3, spread=.07), 'lead', 0, .5); D.fx(.45, .4)
    return D.mix(dict(kick=(-12, [], .02), snare=(-15.5, [], .3), drums=(-19, [], .35), hat=(-29, [], .04), bass=(-14.5, [Chorus(.5, .1, mix=.15)], 0), pad=(-21, [HighpassFilter(170), Chorus(.5, .35, mix=.5)], .25), brass=(-19, [HighpassFilter(200), Chorus(.7, .2, mix=.35)], .25),
        arp=(-23, [ECHO(D, .3)], .25), bell=(-24, [ECHO(D, .3, .75)], .35), gtr=(-25, [Compressor(-22, 4), Chorus(.8, .2, mix=.3), ECHO(D, .2)], .15), lead=(-25, [ECHO(D, .25)], .25), fx=(-25, [], .3)), duck=.28, wide=1.2)

def disco(D):
    D.hits('kick', kick, fill('X...X...X...X...', 'X...X...X...X.x.'), lambda k, i, n: k != 'intro')
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.75, o=.45)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    D.play('drums', 0, g('....X.......X...', 38, full, .95) + g('....x.......x...', 39, big, .7) + g('x.x.x.x.x.x.x.x.', 42, every, .55) + g('..x...x...x...x.', 46, later, .8) + g('X...............', 49, lambda k, i, n: i == 0 and k != 'intro', .85)
        + g('........x.xxXxXx', 38, lambda k, i, n: i == n - 1 and k in ('verse', 'verse2', 'break'), .7), 128)
    D.play('perc', 0, g('..x..xx...x..xx.', 63, later, .6) + g('.......x.......x', 64, later, .6) + g('xoxoxoxoxoxoxoxo', 54, big, .45), 128, spread=.4)
    D.play('bass', 33, bassline(D, every, [(0, 0), (2, 2), (4, 0), (6, 2), (8, 0), (10, 2), (11, 1), (12, 0), (14, 2)], 29, .3, v=.9))
    D.play('gtrL', 27, comp(D, every, [0, 2, 3, 6, 7, 10, 11, 14], 66, 1, .1, .8, True, .012), spread=-.6); D.play('gtrR', 28, riff(D, later, 57, [0, 3, 4, 7, 10, 12, 15], [0, 2, 0, 3, 2, 1, 0], .12, .7), spread=.6)
    D.play('keys', 4, comp(D, every, [0, 6, 10], 60, 2, .7, .7, True)); D.play('strings', 48, hold(D, big, 72, 1, .8) + [(b * 4 + 2 + j / 4, .25, x, .8) for b, k, i, n, d, p in D.bars if big(k) and i % 4 == 3 for j, x in enumerate([D.root + 24 + v for v in (0, 2, 4, 5, 7, 9, 11, 12)])])
    D.play('brass', 61, comp(D, lambda k, i, n: big(k) or k == 'break', [0, 3, 14], 65, 0, .22, .95)); final(D, 4, 60, .8, 'keys'); final(D, 48, 72, .7, 'strings'); D.fx(.2, .3)
    return D.mix(dict(kick=(-12.5, [], 0), drums=(-14.5, [Compressor(-18, 3), HighShelfFilter(7000, 2)], .1), perc=(-26, [], .1), bass=(-13.5, [Compressor(-22, 4, 8, 90), Distortion(4), LowpassFilter(3800)], 0), gtrL=(-20, [HighpassFilter(300), Compressor(-22, 4), Phaser(.4, mix=.3)], .08), gtrR=(-23, [HighpassFilter(250), Compressor(-22, 4)], .08),
        keys=(-22, [Chorus(1.2, .2, mix=.4), HighpassFilter(200)], .12), strings=(-19.5, [HighpassFilter(300), HighShelfFilter(5000, 3)], .28), brass=(-22, [HighpassFilter(250)], .2), fx=(-28, [], .3)), duck=.22, wide=1.1)

def rock(D):
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.78, o=.4)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    last = lambda k, i, n: i == n - 1 and k in ('verse', 'verse2', 'break', 'chorus'); most = lambda k, i, n: full(k, i, n) and not last(k, i, n)
    D.play('kit', 16, g('X.....x.X.x.....', 36, most, 1) + g('X...X...X...X...', 36, last, 1) + g('....X.......X...', 38, most, 1) + g('x.x.x.x.x.x.x.x.', 42, lambda k, i, n: k.startswith('verse') or k == 'intro', .7) + g('x...x...x...x...', 49, lambda k, i, n: big(k) and i % 2 == 0, .62) + g('x.x.x.x.x.x.x.x.', 46, big, .6)
        + g('X...............', 49, lambda k, i, n: i == 0 and k != 'intro', 1) + g('....X...XxXxXXXX', 38, last, .85) + g('........x.x.....', 47, last, .8) + g('............x.x.', 43, last, .9) + g('x...x...x.x.x.x.', 41, lambda k, i, n: k == 'break' and i >= n - 2, .7), 128)
    D.hits('kick', lambda: kick('linn'), 'X.....x.X.x.....', most, .8)
    D.play('bass', 34, bassline(D, full, [(s, 0) for s in range(0, 16, 2)], 28, .46, v=.95) + [(D.at['end'] * 4, 3.4, D.low(0, 28), .9)])
    # Bright, clean guitars: one strums, one picks, one sings along on top. No heavy amps, this is guitar pop.
    st = lambda k, i: [0, 3, 4, 6, 8, 11, 12, 14] if big(k) else [0, 6, 8, 14]
    D.play('gtrL', 27, comp(D, lambda k, i, n: k not in ('intro', 'end'), st, 60, 0, .42, .85, False, .012) + [(D.at['end'] * 4 + q * .03, 3.4, x, .85) for q, x in enumerate(D.voiced(0, 60))], spread=-.7); D.play('gtrR', 25, comp(D, later, st, 66, 0, .42, .8, False, .016), spread=.7, tight=.011)
    D.play('clean', 27, riff(D, lambda k, i, n: k in ('intro', 'verse', 'break', 'verse2'), 67, [0, 2, 4, 6, 8, 10, 12, 14], [0, 1, 2, 3, 2, 1, 2, 1], .6, .75), spread=.25)
    D.play('lead', 27, [(b, l, n, .8) for b, l, n in D.tune(['chorus2'])] + riff(D, lambda k, i, n: k == 'break', 72, [0, 3, 6, 8, 11, 14], [2, 3, 4, 3, 2, 1], .5, .8)); D.play('organ', 18, hold(D, big, 65, 0, .6)); D.fx(.15, .25)
    return D.mix(dict(kick=(-15.5, [], 0), kit=(-12.5, [Compressor(-16, 3.5, 6, 90), HighShelfFilter(7000, -3)], .12), bass=(-14.5, [LowpassFilter(3200), Compressor(-20, 4)], 0), gtrL=(-18, [HighpassFilter(140), Compressor(-20, 3), Chorus(.7, .15, mix=.25)], .08), gtrR=(-19.5, [HighpassFilter(160), Compressor(-20, 3), HighShelfFilter(5500, 2)], .08), clean=(-21, [Chorus(.8, .2, mix=.35), ECHO(D, .2)], .2), lead=(-23, [Chorus(.9, .2, mix=.3), ECHO(D, .25)], .2), organ=(-25, [Chorus(3, .2, mix=.4)], .15), fx=(-29, [], .3)), wide=1.05)

def latin(D):
    dem = lambda k, i, n: 'X..xX..xX..xX.xx' if i == n - 1 else 'X..xX..xX..xX..x'
    D.hits('kick', lambda: kick('soft'), 'X...X...X...X...', full); D.hits('snare', lambda: snare('rnb'), '...x..x....x..x.', full, .9); D.hits('drums', rim, '...x..x....x..x.', every, .5, .1); D.hits('hat', hat, '..x...x...x...xx', later, .4, .25)
    D.hits('perc', shaker, 'xoxoxoxoxoxoxoxo', every, .4, -.35)
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.75, o=.45)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    D.play('conga', 0, g('o.x...oxo.x...xx', 63, every, .8) + g('......x.......x.', 64, every, .8) + g('........x..x....', 62, later, .7) + g('x..x..x...x.x...', 75, later, .55) + g('........x.xxX.X.', 65, lambda k, i, n: i == n - 1, .85), 128, spread=.3)
    synth(D, 'bass', lambda m, l: bass(m, l, 'sub'), bassline(D, full, [(0, 0), (6, 1), (8, 0), (11, 0), (14, 2)], 31, .5))
    D.play('nylon', 24, riff(D, every, 60, [0, 2, 3, 6, 8, 10, 11, 14], [0, 2, 3, 4, 3, 2, 1, 2], .45, .85) + comp(D, big, [3, 6, 11, 14], 60, 0, .3, .8, False, .015) + [(D.at['end'] * 4 + q * .05, 3, x, .8) for q, x in enumerate(D.voiced(0, 60))], spread=-.35)
    D.play('nylon2', 25, comp(D, later, [0, 3, 6, 8, 11, 14], 67, 0, .2, .7, False, .012), spread=.5); D.play('marimba', 12, riff(D, lambda k, i, n: big(k) or k == 'break', 74, [0, 3, 6, 8, 11, 14], [2, 1, 2, 3, 2, 0], .3, .85))
    D.play('brass', 61, comp(D, lambda k, i, n: big(k) and i % 2 == 1, [8, 11, 14], 67, 0, .25, .95) + comp(D, lambda k, i, n: big(k) and i % 4 == 0, [0], 67, 0, .4, .95)); synth(D, 'pad', lambda m, l: super_saw(m, l, .4, .5, 1700, 2, .9, 5), hold(D, sung, 60, 1)); D.fx(.35, .4)
    return D.mix(dict(kick=(-12, [], 0), snare=(-17, [], .1), drums=(-24, [], .1), hat=(-31, [], .03), perc=(-29, [], .04), conga=(-19, [Compressor(-18, 3)], .12), bass=(-13.5, [], 0), nylon=(-17, [HighpassFilter(140), Compressor(-20, 3), HighShelfFilter(5000, 3)], .14), nylon2=(-24, [HighpassFilter(250)], .12), marimba=(-22, [ECHO(D, .2)], .2), brass=(-20, [HighpassFilter(250), HighShelfFilter(4000, 2)], .22), pad=(-27, [HighpassFilter(200)], .2), fx=(-26, [], .3)), duck=.3, wide=1.1)

def afro(D):
    D.swing = .12
    D.hits('kick', lambda: kick('soft'), fill('X.....x.X.......', 'X.....x.X..x..x.'), full); D.hits('drums', rim, 'x..x..x...x.x...', every, .8, .15); D.hits('snare', lambda: snare('rnb'), '......x.......x.', full, .6)
    D.hits('perc', shaker, 'xoxxxoxxxoxxxoxx', every, .5, -.3); D.hits('hat', lambda: hat(True), '..x.......x.....', later, .35, .3)
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.75, o=.45)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    D.play('conga', 0, g('..xo..x...xo..xx', 63, later, .75) + g('o...o..xo...o...', 64, later, .75) + g('x.....x.....x...', 67, lambda k, i, n: big(k) or k == 'break', .4), 128, spread=.35)
    synth(D, 'bass', logdrum, bassline(D, full, [(0, 0), (3, 0), (6, 1), (8, 0), (11, 2), (14, 1)], 33, .5))
    D.play('gtr', 27, riff(D, every, 69, [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], [2, 3, 2, 4, 3, 2, 1, 2, 0, 1, 2, 3, 4, 3, 2, 3, 2, 1, 0, 1], .2, .8), spread=.45); D.play('gtr2', 28, riff(D, later, 57, [0, 3, 6, 8, 11, 14], [0, 1, 2, 0, 2, 1], .14, .75), spread=-.5)
    D.play('keys', 4, comp(D, every, [0, 6, 11], 60, 2, .9, .7, True) + [(D.at['end'] * 4, 3.4, x, .7) for x in D.voiced(0, 60, 1)]); D.play('kalimba', 108, riff(D, lambda k, i, n: k in ('intro', 'break') or big(k), 76, [0, 3, 6, 10, 12], [1, 2, 3, 2, 1], .5, .85))
    D.play('horns', 61, comp(D, lambda k, i, n: big(k) and i % 4 in (1, 3), [6, 8, 11], 66, 0, .28, .85)); synth(D, 'pad', lambda m, l: super_saw(m, l, .5, .5, 1500, 2, .9, 5), hold(D, lambda k, i, n: sung(k) or k == 'break', 62, 1)); D.fx(.25, .35)
    return D.mix(dict(kick=(-12, [], 0), drums=(-20, [], .12), snare=(-23, [], .15), perc=(-26, [], .04), hat=(-31, [], .05), conga=(-20, [Compressor(-18, 3)], .12), bass=(-14, [], .02), gtr=(-20, [Compressor(-22, 4), Chorus(.6, .15, mix=.25), ECHO(D, .15)], .14), gtr2=(-24, [Compressor(-22, 4)], .1), keys=(-19.5, [Chorus(1, .2, mix=.35), HighpassFilter(170)], .16), kalimba=(-22, [ECHO(D, .25)], .25), horns=(-23, [HighpassFilter(250)], .22), pad=(-26, [HighpassFilter(200)], .22), fx=(-28, [], .3)), duck=.25, wide=1.12)

def piano(D):
    roll = []
    for b, k, i, n, d, p in D.bars:
        ch = D.voiced(d, 62, 0); r = D.low(d, 36)
        if k == 'end': roll += [(b * 4 + q * .09, 3.5, x, .55) for q, x in enumerate([r, r + 7, r + 12] + ch + [ch[0] + 12])]; continue
        v = .42 + .34 * p; roll += [(b * 4, 3.9, r, v), (b * 4 + 2, 1.9, r + 7 if (D.chord(d)[2] - r) % 12 == 7 else r + 12, v * .8)] + ([(b * 4, 3.8, r - 12, v * .9)] if big(k) and r - 12 > 22 else [])
        if big(k): roll += [(b * 4 + s, .95, x, v * (1 if s % 2 == 0 else .82)) for s in range(4) for x in ch] + [(b * 4 + s / 2, .5, ch[-1] + 12 if s % 3 else ch[0] + 12, v * .55) for s in (1, 3, 5, 7)]
        else: roll += [(b * 4 + s / 2, 1.2, (ch + [ch[0] + 12])[[0, 1, 2, 3, 2, 1, 2, 1][s]], v * (.95 if s % 4 == 0 else .7)) for s in range(8)]
    D.play('piano', 0, roll, tight=.009)
    D.play('strings', 48, hold(D, lambda k, i, n: k in ('verse2', 'break') or big(k), 65, 0, .75) + [(D.at['end'] * 4, 3.6, x, .6) for x in D.voiced(0, 65)]); D.play('cello', 42, [(b * 4, 3.9, D.low(d, 43), .75) for b, k, i, n, d, p in D.bars if later(k) or k == 'break'])
    D.play('bass', 33, [(b * 4 + s, l, D.low(d, 29), .75) for b, k, i, n, d, p in D.bars if later(k) for s, l in ((0, 2.4), (2.5, 1.3))]); D.play('violin', 40, riff(D, lambda k, i, n: k in ('break', 'chorus2'), 77, [0, 8], [2, 1, 0, 1], 1.9, .7))
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.75, o=.45)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    D.play('kit', 8, g('X.......x.x.....', 36, later, .8) + g('........X.......', 38, big, .8) + g('........x.......', 37, lambda k, i, n: k == 'verse2', .8) + g('x...x...x...x...', 51, big, .5) + g('x...x...x...x...', 42, lambda k, i, n: k == 'verse2', .5) + g('x...............', 49, lambda k, i, n: i == 0 and big(k), .7) + g('........o.xxXxXX', 38, lambda k, i, n: k == 'break' and i == n - 1, .7), 128)
    D.fx(.1, .22)
    return D.mix(dict(piano=(-13, [HighShelfFilter(4500, 2.5), Compressor(-20, 2)], .16), strings=(-17.5, [HighpassFilter(180)], .3), cello=(-20, [], .25), violin=(-24, [], .35), bass=(-18, [Compressor(-20, 3)], 0), kit=(-15.5, [ROOM(.5, .22), Compressor(-18, 2.5)], .15), fx=(-30, [], .4)), glue=-18, wide=1.1)

def rnb(D):
    D.swing = .22
    D.hits('kick', lambda: kick('deep'), fill('X.....x...x.....', 'X..x......x..x..'), full, .95, loose=.007); D.hits('snare', lambda: snare('rnb'), '....X.......X...', full, .85, loose=.009); D.hits('drums', snap, '....X.......X...', every, .8, .1)
    D.hits('hat', hat, lambda k, i, n: 'x.x.x.x.x.xxx.x.' if i % 2 else 'x.xox.x.x.xox.x.', lambda k, i, n: every(k), .42, .2); D.hits('hat', hat, '..................ooxxXX', lambda k, i, n: later(k) and i % 4 == 3, .36, -.25); D.hits('perc', shaker, '..x...x...x...x.', later, .4, -.4)
    synth(D, 'bass', lambda m, l: bass(m, l, 'sub'), [e for b, k, i, n, d, p in D.bars if full(k, i, n) for e in ((b * 4, 1.3, D.low(d, 30), .95), (b * 4 + 1.5, .8, D.low(d, 30), .7), (b * 4 + 2.5, 1.2, D.low(d, 30) + (12 if i % 2 else 0), .8))])
    D.play('keys', 4, comp(D, lambda k, i, n: k != 'end', lambda k, i: [0, 6, 11] if i % 2 else [0, 7], 60, 2, 1.5, .72, True, .018) + [(D.at['end'] * 4 + q * .05, 3.5, x, .7) for q, x in enumerate(D.voiced(0, 60, 2))])
    D.play('gtr', 26, riff(D, lambda k, i, n: k != 'verse' and i % 2 == 1, 69, [4, 6, 7, 10, 12, 14], [3, 2, 1, 2, 0, 1], .45, .8, 1), spread=.4); D.play('gtr2', 24, riff(D, lambda k, i, n: k in ('verse', 'intro'), 64, [0, 3, 6, 10], [0, 2, 3, 1], .8, .7, 1), spread=-.4)
    synth(D, 'pad', lambda m, l: super_saw(m, l, .6, .7, 1300, 2, .95, 7, .12), hold(D, lambda k, i, n: k != 'end', 62, 2, .6, True)); synth(D, 'bell', bell, riff(D, big, 79, [2, 5, 10], [2, 3, 1], .5, .55, 1)); D.play('strings', 49, hold(D, lambda k, i, n: k == 'chorus2', 74, 0, .7)); D.fx(.2, .3)
    return D.mix(dict(kick=(-12.5, [], 0), snare=(-17, [], .14), drums=(-21, [], .2), hat=(-29, [], .04), perc=(-32, [], .05), bass=(-12.5, [], 0), keys=(-16.5, [Chorus(.9, .25, mix=.4), LowpassFilter(5500), Phaser(.25, mix=.2)], .16), gtr=(-21, [Compressor(-22, 3), ECHO(D, .28)], .22), gtr2=(-22, [HighpassFilter(150)], .18), pad=(-23, [HighpassFilter(220)], .28), bell=(-27, [ECHO(D, .35)], .35), strings=(-24, [HighpassFilter(300)], .3), fx=(-29, [], .35)), duck=.3, wide=1.2)

def folk(D):
    D.swing = .06
    st = lambda k, i: [0, 4, 6, 10, 12, 14] if i % 2 == 0 else [0, 4, 6, 8, 10, 12, 14]
    D.play('strumL', 25, comp(D, every, st, 60, 0, .5, .85, False, .016) + [(D.at['end'] * 4 + q * .04, 3.5, x, .85) for q, x in enumerate(D.voiced(0, 60) + [D.voiced(0, 60)[0] + 12])], spread=-.6); D.play('strumR', 25, comp(D, later, st, 67, 0, .5, .78, False, .02), spread=.65, tight=.012)
    D.play('banjo', 105, riff(D, lambda k, i, n: k != 'verse' and k != 'end', 67, [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], [0, 2, 3, 4, 2, 3, 4, 2, 1, 2], .3, .75), spread=.35); D.play('bass', 32, bassline(D, full, [(0, 0), (8, 1)], 31, 1.6) + [(D.at['end'] * 4, 3, D.low(0, 31), .8)])
    D.play('fiddle', 110, riff(D, lambda k, i, n: k in ('intro', 'break'), 74, [0, 4, 6, 8, 12, 14], [0, 1, 2, 3, 2, 1], .55, .8) + [(b, l, n + 0, .7) for b, l, n in D.tune(['chorus2'])]); D.play('glock', 9, riff(D, big, 84, [0, 4, 8, 12], [0, 2, 1, 2], .6, .55)); D.play('squeeze', 21, hold(D, big, 64, 0, .7))
    D.hits('kick', lambda: kick('soft'), 'X.......X.......', lambda k, i, n: k not in ('intro',)); D.hits('kick', lambda: kick('soft'), '....x.......x...', big, .7)
    for pan in (-.5, 0, .5): D.hits('drums', clap, '....x.......x...', lambda k, i, n: big(k) or k == 'break' or (k == 'verse2'), .5, pan, .014)
    g = lambda pat, note, where, v: [(b * 4 + j / 4, .2, note, dict(X=1., x=.75, o=.45)[c] * v) for b, k, i, n, d, p in D.bars if where(k, i, n) for j, c in enumerate(pat) if c != '.']
    D.play('perc', 40, g('o.x.o.x.o.x.o.x.', 54, later, .7) + g('....x.......x...', 38, big, .6) + g('........x.x.xxxx', 38, lambda k, i, n: i == n - 1 and k in ('verse', 'verse2', 'break'), .6) + g('X...............', 49, lambda k, i, n: big(k) and i == 0, .7), 128); D.fx(.05, .15)
    return D.mix(dict(strumL=(-16.5, [HighpassFilter(130), Compressor(-20, 3), HighShelfFilter(5500, 3)], .08), strumR=(-19.5, [HighpassFilter(180), Compressor(-20, 3), HighShelfFilter(5500, 3)], .08), banjo=(-22, [HighpassFilter(200)], .12), bass=(-15.5, [Compressor(-20, 3)], .02), fiddle=(-22, [HighpassFilter(250), LowpassFilter(7000)], .25), glock=(-28, [], .25), squeeze=(-24, [HighpassFilter(200)], .16), kick=(-14, [ROOM(.3, .15)], .05), drums=(-20, [ROOM(.4, .25)], .12), perc=(-21, [ROOM(.4, .2)], .1), fx=(-34, [], .3)), glue=-17, wide=1.08)

def dhol(D):
    D.swing = .16
    D.hits('kick', lambda: kick('dhol'), fill('X.......X.......', 'X...x...X...x...'), full, .8); D.hits('dhol', dhum, fill('X.....x.X...x.x.', 'X..x..x.X.x.xxxx'), lambda k, i, n: k != 'intro', 1, -.12); D.hits('dhol', tilli, fill('..xxX.xx..xxX.xx', 'x.xxX.xxxxxxXXXX'), every, .75, .18)
    D.hits('drums', clap, '....X.......X...', later, .7); D.hits('hat', hat, 'x.x.x.x.x.x.x.x.', later, .35, .3); D.hits('perc', shaker, 'xoxoxoxoxoxoxoxo', big, .4, -.4)
    synth(D, 'bass', lambda m, l: bass(m, l, 'synth'), bassline(D, full, [(0, 0), (3, 0), (6, 0), (8, 0), (11, 1), (14, 2)], 31, .4)); synth(D, 'sub', lambda m, l: bass(m, l, 'sub'), [(b * 4, 3.4, D.low(d, 31), .8) for b, k, i, n, d, p in D.bars if big(k)])
    tumbi = riff(D, lambda k, i, n: k != 'verse' and k != 'end', 74, [0, 1, 2, 4, 6, 7, 8, 10, 12, 14], [2, 2, 3, 2, 1, 1, 2, 3, 2, 1], .14, .9); D.play('tumbi', 105, tumbi, spread=.25); D.play('sitar', 104, riff(D, lambda k, i, n: k in ('intro', 'verse', 'break'), 62, [0, 6, 8, 14], [0, 2, 1, 2, 3, 2, 1, 0], .8, .8), spread=-.35)
    D.play('reeds', 20, hold(D, lambda k, i, n: sung(k) or k == 'break', 62, 0, .7) + [(D.at['end'] * 4, 3, x, .7) for x in D.voiced(0, 62)]); D.play('strings', 48, comp(D, big, [0, 6, 12], 72, 0, .7, .9)); synth(D, 'saws', lambda m, l: super_saw(m, l, .006, .1, 4500, voices=5), comp(D, big, [0, 3, 6, 8, 11, 14], 62, 0, .3, .8)); D.fx(.35, .4)
    return D.mix(dict(kick=(-14, [], 0), dhol=(-12.5, [Compressor(-16, 3), HighShelfFilter(4000, 2)], .12), drums=(-20, [], .15), hat=(-31, [], .03), perc=(-31, [], .05), bass=(-16, [], 0), sub=(-19, [], 0), tumbi=(-19, [HighpassFilter(350), Compressor(-20, 3)], .14), sitar=(-20.5, [HighpassFilter(150)], .2), reeds=(-22.5, [HighpassFilter(180), Chorus(.8, .15, mix=.25)], .15), strings=(-22, [HighpassFilter(300)], .25), saws=(-22, [HighpassFilter(220)], .15), fx=(-27, [], .3)), duck=.3, wide=1.1)

GENRES = dict(dance=dance, latin=latin, afro=afro, rock=rock, disco=disco, piano=piano, rnb=rnb, folk=folk, dhol=dhol, neon=neon)
