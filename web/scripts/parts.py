"""The song parts of Pop World, all written for this game: verses, choruses and bridges that fit each other.
Parts of one family share their chords, their key and their speed, so any verse goes with any chorus and any bridge.
A line is 8 beats, 32 quarters of a beat. Notes are steps above the key note / length; r is a rest.
A verse has two sets of words for one tune. Run: python parts.py <model folder> <jobs out> [names of voices]"""
import json, os, sys
# The parts of a family are sung at one speed in one key, and share their chords: v under verses, c under choruses, b under bridges.
# So any verse, chorus and bridge of a family fit together, over any music recorded for that family.
KEY = 62
FAMILIES = {
    'dance': dict(name='Dance pop', bpm=116, v=[5, 3, 0, 4], c=[3, 0, 4, 5], b=[1, 3, 5, 4], beats=['dance', 'neon', 'disco', 'afro', 'dhol']),
    'up': dict(name='Bright pop', bpm=112, v=[5, 3, 0, 4], c=[3, 0, 4, 5], b=[1, 3, 5, 4], beats=['rock', 'disco', 'neon', 'dance', 'folk']),
    'sun': dict(name='Sunny pop', bpm=100, v=[0, 5, 3, 4], c=[0, 4, 5, 3], b=[3, 4, 0, 5], beats=['latin', 'afro', 'disco', 'dhol', 'dance']),
    'mid': dict(name='Smooth pop', bpm=94, v=[3, 4, 2, 5], c=[5, 3, 0, 4], b=[1, 3, 5, 4], beats=['rnb', 'neon', 'latin', 'disco', 'piano']),
    'folk': dict(name='Guitar pop', bpm=100, v=[0, 4, 5, 3], c=[3, 0, 4, 5], b=[5, 3, 0, 4], beats=['folk', 'rock', 'piano', 'afro', 'latin']),
    'slow': dict(name='Ballads', bpm=78, v=[0, 4, 5, 3], c=[3, 4, 0, 5], b=[5, 4, 3, 4], beats=['piano', 'folk', 'rnb', 'neon', 'latin']),
}
TITLES = {'turnitup': 'Turn It Up', 'highlight': 'Highlight', 'stay': 'Stay', 'lightswitch': 'Light Switch', 'jumpjump': 'Jump Jump', 'electric': 'Electric', 'onemoretime': 'One More Time', 'kaleidoscope': 'Kaleidoscope', 'heartbeat': 'Heartbeat', 'sayhello': 'Say Hello', 'openwindow': 'Open Window', 'paperplanes': 'Paper Planes', 'together': 'Together', 'sunshineon': 'Sunshine On', 'allaroundtheworld': 'All Around the World', 'slowisland': 'Slow Island', 'fiesta': 'Fiesta', 'coconut': 'Coconut', 'risingtide': 'Rising Tide', 'takeyourtime': 'Take Your Time', 'smoothsailing': 'Smooth Sailing', 'goldenhour': 'Golden Hour', 'myownway': 'My Own Way', 'gravity': 'Gravity', 'onlyhuman': 'Only Human', 'longwayhome': 'The Long Way Home', 'wildflowers': 'Wildflowers', 'oldsongs': 'Old Songs', 'lanternsong': 'Lantern Song', 'bigsky': 'Big Sky', 'hometown': 'Hometown', 'carryyou': 'Carry You', 'stillhere': 'Still Here', 'thousandlights': 'A Thousand Lights', 'letitrain': 'Let It Rain', 'learningtofly': 'Learning to Fly'}
PARTS = []
def part(family, kind, id, tune, *words):
    """A part whose tune was written by hand: a line of notes for each line of words."""
    PARTS.append(dict(family=family, kind=kind, id=id, lines=[[w, tune[i % len(tune)]] for ws in words for i, w in enumerate(ws)]))
part('up', 'verse', 'station', ['r/2 4/2 4/2 2/2 4/4 2/2 0/2 0/2 2/2 0/6 r/6', 'r/2 4/2 4/2 5/2 7/4 4/2 2/2 4/2 2/8 r/6', 'r/2 4/2 4/2 2/2 4/4 2/2 0/2 0/2 2/2 0/6 r/6', 'r/2 4/2 4/2 5/2 7/4 9/2 7/2 5/2 4/2 2/6 r/6'],
    ['I left my worries at the station', 'My shoes already know the way', 'The morning hums a new vibration', 'And every window is wide awake'],
    ['The barber waves a baker dances', 'The pigeons try to keep the time', 'The whole wide avenue is glancing', 'Like every puddle was made to shine'])
part('up', 'verse', 'kitchen', ['4/3 4/3 4/2 2/2 0/2 2/4 0/3 0/3 -3/4 r/6', '4/3 4/3 4/2 5/2 4/2 2/4 2/3 4/3 2/4 r/6', '4/3 4/3 4/2 2/2 0/2 2/4 0/3 0/3 -3/4 r/6', '4/3 4/3 4/2 5/2 7/2 7/4 5/3 4/3 2/4 r/6'],
    ["Phone on the table I don't need it", 'Got a whole evening here in my hands', 'Somebody hums and we repeat it', 'Nobody here is making big plans'],
    ['Kitchen chairs turning into drum kits', 'Wooden spoons keep us all in good time', 'Grandpa comes in with all the best tricks', 'Laughing so hard we forget the rhyme'])
part('up', 'chorus', 'turnitup', ['9/3 9/3 7/6 r/4 7/3 5/3 4/6 r/4', '2/2 4/2 5/2 7/4 5/2 4/4 2/2 4/2 0/8 r/4', '9/3 9/3 7/6 r/4 7/3 5/3 4/6 r/4', '2/2 4/2 5/2 7/4 9/2 7/4 4/2 2/2 0/8 r/4'],
    ['Turn it up turn it up', 'Let the whole wide world sing along now', 'Light it up light it up', 'We are stars and the night is young now'])
part('up', 'chorus', 'highlight', ['r/4 5/2 9/2 12/8 11/2 9/2 7/8 r/4', '7/2 7/2 9/2 7/4 4/2 2/4 4/3 2/3 0/6 r/4'],
    ['You and I and the sun', 'Painting every wall with the daylight', 'Hold it high hold it long', 'Everybody here is a highlight'])
part('up', 'bridge', 'slowitdown', ['5/6 4/2 2/8 r/4 0/2 2/2 4/4 5/4', '4/6 2/2 0/8 r/4 2/2 4/2 5/4 7/4', '9/6 7/2 5/8 r/4 5/2 7/2 9/4 7/4', '9/4 9/4 9/4 7/4 7/4 7/4 11/8'],
    ['Slow it down breathe in the night', 'Let it go we are alright', 'Hear the drums they are so near', 'Three two one and here we go'])
part('slow', 'verse', 'letter', ['r/2 4/2 4/2 5/2 7/4 5/2 4/2 2/2 2/8 r/6', 'r/2 4/2 4/2 2/2 4/4 2/2 0/2 -3/2 0/8 r/6', 'r/2 4/2 4/2 5/2 7/4 5/2 4/2 2/2 2/8 r/6', 'r/2 4/2 4/2 5/2 7/4 5/2 4/2 4/2 0/8 r/6'],
    ['I kept your letter in a book', 'The one you folded like a bird', 'And every time I take a look', 'I hear you singing every word'],
    ['The kettle clicks the rain comes in', 'The street lamps flicker one by one', 'I know the place where we begin', 'Is every place we have begun'])
part('slow', 'chorus', 'stay', ['9/6 7/2 5/4 7/4 7/2 4/2 2/8 r/4', '4/4 5/2 7/6 4/4 2/4 0/8 r/4'],
    ['Stay a little while with me', 'Let the whole night be slow', 'Every star is here to see', 'There is nowhere to go'])
part('slow', 'bridge', 'snow', ['0/4 2/4 4/8 2/4 4/4 7/6 r/2', '9/4 7/4 5/8 4/4 5/4 7/6 r/2', '0/4 2/4 4/8 2/4 4/4 7/6 r/2', '9/4 9/4 12/8 11/8 r/8'],
    ['If the road turns to snow', 'I will walk next to you', 'If the lights all burn low', 'I will shine too'])
VOICES = [([[3, .5], [38, .5]], 108, 0), ([[2, .5], [37, .5]], 114, 0), ([[40, .5], [3, .5]], 103, 0),
          ([[49, .5], [14, .5]], 104, -12), ([[16, .5], [14, .5]], 100, -12), ([[11, .4], [14, .6]], 108, -12)]
DEG = [0, 2, 4, 5, 7, 9, 11]
def under(line, loop, at):
    """A second voice: for every note the nearest note of the chord that is at least three steps lower."""
    out, q = [], 0
    for x in line.split():
        a, b = x.split('/')
        if a != 'r':
            d = loop[(at + q // 16) % 4]; tones = {DEG[(d + k) % 7] for k in (0, 2, 4)}
            a = next(n for n in range(int(a) - 3, int(a) - 12, -1) if n % 12 in tones)
        out.append(f'{a}/{b}'); q += int(b)
    return ' '.join(out)
def every(home):
    """All parts: those written by hand, and those whose words are in words.txt with a tune from tunes.py."""
    from tunes import lexicon, tune
    lex = lexicon(home); out = [dict(p) for p in PARTS]
    for block in open(os.path.dirname(os.path.abspath(__file__)) + '/words.txt', encoding='utf8').read().split('\n'):
        if block.startswith('#') or not block.strip(): continue
        w = block.split()
        if len(w) == 3 and w[0] in ('dance', 'up', 'sun', 'mid', 'folk', 'slow') and w[1] in ('verse', 'chorus', 'bridge'): out.append(dict(family=w[0], kind=w[1], id=w[2], words=[]))
        else: out[-1]['words'].append(block.strip())
    for p in out:
        if 'words' in p: p['lines'] = tune(p, FAMILIES[p['family']][p['kind'][0]], lex); del p['words']
    return out, lex
if __name__ == '__main__':
    home, out = sys.argv[1], sys.argv[2]; bad = 0; jobs = []
    from tunes import syllables
    parts, lex = every(home)
    assert len({p['id'] for p in parts}) == len(parts)
    for p in parts:
        f = FAMILIES[p['family']]
        if len(p['lines']) != (8 if p['kind'] == 'verse' else 4): print(p['id'], len(p['lines']), 'lines'); bad += 1
        for w, t in p['lines']:
            if sum(int(x.split('/')[1]) for x in t.split()) != 32: print(p['id'], t, 'is not 8 beats'); bad += 1
            if len(syllables(w, lex)) != sum(x[0] != 'r' for x in t.split()): print(p['id'], w, 'does not fit', t); bad += 1
        low = [[w, under(t, f[p['kind'][0]], i * 2)] for i, (w, t) in enumerate(p['lines'])]
        for i, (mix, young, drop) in enumerate(VOICES):
            jobs.append(dict(name=f"{p['id']}-{i}.mp3", key=KEY + drop, bpm=f['bpm'], lines=p['lines'], mix=mix, young=young))
            if p['kind'] == 'chorus': jobs.append(dict(name=f"{p['id']}-{i}u.mp3", key=KEY + drop, bpm=f['bpm'], lines=low, mix=mix, young=young))
    if bad: sys.exit(f'{bad} to fix')
    if sys.argv[3:]: jobs = [j for j in jobs if j['name'][:-4].split('-')[1] in sys.argv[3:]]
    json.dump(jobs, open(out, 'w')); print(len(parts), 'parts,', len(jobs), 'jobs')
    # What the game needs to know: who fits whom, and the words with their notes
    V = set('AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ')
    syl = lambda w: [sum(c in V for c in lex[x]) for x in w.lower().split()]
    game = dict(families=FAMILIES, parts=[dict(id=p['id'], f=p['family'], k=p['kind'][0], **({'t': TITLES[p['id']]} if p['kind'] == 'chorus' else {}), lines=p['lines'], syl=[syl(w) for w, _ in p['lines']]) for p in parts])
    json.dump(game, open(os.path.dirname(os.path.abspath(__file__)) + '/../src/audio/parts.json', 'w'), separators=(',', ':'), ensure_ascii=False)
