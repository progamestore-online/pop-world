"""The songs of Pop World, all written for this game. Checks them and writes src/audio/songs.json and the singing jobs.
Notes are steps above the key note / length in quarters of a beat; r is a rest. A line is 8 beats (32)."""
import json, os, re, sys
OWN_WORDS = {'vamos': 'bɑmos', 'every': 'ɛvɹi', 'skies': 'skIz', 'wants': 'wɑnts', 'markets': 'mɑɹkəts', 'borrowed': 'bɑɹOd', 'headlights': 'hɛdlIts', 'uncles': 'ʌŋkəlz', 'babies': 'bAbiz', 'worries': 'wɜɹiz', 'pigeons': 'pɪʤənz',
    'baskets': 'bæskəts', 'biscuits': 'bɪskəts', 'blankets': 'blæŋkəts', 'carries': 'kɛɹiz', 'chickens': 'ʧɪkənz', "father's": 'fɑðəɹz', 'footsteps': 'fʊtstɛps', 'gets': 'ɡɛts', "grandmother's": 'ɡɹændmʌðəɹz', 'hurries': 'hɜɹiz', 'makes': 'mAks', 'marshmallows': 'mɑɹʃmɛlOz', 'mountains': 'mWntᵊnz', 'opens': 'Opᵊnz', 'oranges': 'ɔɹᵊnʤəz', 'pancakes': 'pænkAks', 'parrots': 'pɛɹəts', 'raindrops': 'ɹAndɹɑps', 'robots': 'ɹObɑts', 'seagulls': 'siɡʌlz', 'sequins': 'sikwənz', 'trumpets': 'tɹʌmpəts', 'wanders': 'wɑndəɹz', 'wildflowers': 'wIldflWəɹz', 'carrying': 'kæɹiɪŋ', 'ferris': 'fɛɹɪs', 'promised': 'pɹɑməst', 'sunburnt': 'sʌnbɜɹnt'}
L = lambda s: [tuple(x.strip() for x in l.split('|')) for l in s.strip().splitlines()]
def song(id, title, bpm, key, v, c, a, b, ch, beats, mood):
    return dict(id=id, title=title, bpm=bpm, key=key, v=v, c=c, lines=[list(x) for x in L(a) + L(b) + L(ch)], beats=beats, mood=mood)
def pair(tunes, words):
    return '\n'.join(f'{w} | {tunes[i % len(tunes)]}' for i, w in enumerate(words))
SONGS = []
def add(id, title, bpm, key, v, c, tv, v1, v2, tc, ch, beats, mood):
    SONGS.append(song(id, title, bpm, key, v, c, pair(tv, v1), pair(tv, v2), pair(tc, ch), beats, mood))
add('skies', 'Open Skies', 120, 63, [5, 3, 0, 4], [0, 4, 5, 3],
    ['4/2 4/2 5/2 4/2 2/4 0/4 2/4 0/4 r/8', '0/2 0/2 4/2 4/4 2/2 0/4 2/8 r/8', '4/2 4/2 5/2 4/2 2/4 0/4 2/4 0/4 r/8', '0/2 0/2 4/2 4/4 5/2 4/4 7/8 r/8'],
    ['Got a ticket in my pocket', 'And a window on the wing', 'Every city has a heartbeat', 'Every street has songs to sing'],
    ['Met a stranger with a smile there', 'And we danced out in the rain', 'Now the whole world feels like my street', 'And I see you all again'],
    ['7/3 5/3 4/6 r/4 7/3 5/3 9/6 r/4', '4/2 4/2 5/2 7/4 5/2 4/4 2/4 0/4 r/8', '7/3 5/3 4/6 r/4 7/3 5/3 9/6 r/4', '4/2 4/2 5/4 7/4 5/2 4/2 2/4 0/4 r/8'],
    ['Open skies open skies', 'I can hear the whole world calling', 'Open hearts open eyes', 'We will fly we are not falling'], ['dance', 'neon', 'disco'], 'bright')
add('vamos', 'Vamos', 96, 62, [5, 3, 0, 4], [5, 3, 0, 4],
    ['0/2 0/2 2/2 4/4 4/2 2/4 0/4 -3/4 r/8', '0/2 0/2 2/2 4/4 2/2 0/4 2/8 r/8'],
    ['Sunset on the water golden', 'All my friends are on the sand', 'Someone drumming someone singing', 'Come on over take my hand'],
    ['Music running down the alley', 'Every window open wide', 'Even grandma wants to party', 'Nobody can stay inside'],
    ['4/2 2/4 r/2 4/2 2/4 r/2 0/2 2/2 4/2 5/2 4/4 r/4', '4/2 4/2 4/2 2/2 4/2 5/2 4/2 2/2 0/8 r/8', '4/2 2/4 r/2 4/2 2/4 r/2 0/2 2/2 4/2 5/2 4/4 r/4', '0/2 4/2 4/2 5/2 4/4 2/4 -1/2 0/6 r/8'],
    ['Vamos vamos move it to the beat', 'Feel the summer jumping in your feet', 'Vamos vamos everybody sing', 'Tonight the whole wide world can swing'], ['latin', 'dance', 'afro'], 'sunny')
add('rise', 'Rise Like the Morning', 104, 63, [0, 3, 5, 4], [0, 3, 5, 4],
    ['0/3 2/3 4/6 r/4 4/3 2/3 0/6 r/4', '0/3 2/3 4/2 5/4 4/8 r/12', '0/3 2/3 4/6 r/4 4/3 2/3 0/6 r/4', '0/3 2/3 4/2 2/4 0/8 r/12'],
    ['Morning comes in colors', 'Light on every door', 'Children on the rooftop', 'Asking me for more'],
    ['Markets start to hum now', 'Kettles sing along', 'Every little sound here', 'Turns into a song'],
    ['7/6 r/2 7/6 r/2 4/2 5/2 7/2 5/2 4/4 r/4', '4/2 4/2 5/4 4/2 2/2 4/2 0/8 r/10'],
    ['Rise rise like the morning sun', 'Step by step and one by one', 'Rise rise everybody up', 'Sunshine filling up my cup'], ['afro', 'latin', 'folk'], 'sunny')
add('loud', 'Loud Enough', 132, 62, [0, 4, 5, 3], [5, 3, 0, 4],
    ['0/4 0/4 2/4 4/2 2/2 0/4 -3/6 r/6', '0/4 2/2 4/2 2/4 0/8 r/12', '0/4 0/4 2/4 4/2 2/2 4/4 5/6 r/6', '4/4 2/2 4/2 2/4 0/8 r/12'],
    ['Broken strings and borrowed amps', 'Practicing till ten', 'Neighbors knocking on the wall', 'Play it loud again'],
    ['Somebody said keep it down', 'Somebody said no', 'Somebody forgot to tell', 'This whole band to go'],
    ['4/4 5/4 7/8 5/2 4/6 r/8', '2/2 4/4 4/4 5/4 4/4 2/6 r/8', '4/4 5/4 9/8 7/2 5/6 r/8', '4/2 5/4 4/4 2/4 -1/4 0/6 r/8'],
    ['Are we loud enough', 'To wake the whole wide town', 'Are we brave enough', 'To never turn it down'], ['rock', 'neon', 'dance'], 'bold')
add('moon', 'Disco Moon', 116, 63, [5, 1, 4, 0], [5, 1, 4, 0],
    ['0/4 4/2 4/4 2/2 0/2 2/2 4/8 r/8', '5/4 5/2 4/4 2/2 0/2 2/2 0/8 r/8'],
    ['Silver shoes and city light', 'Saturday is mine tonight', 'Mirror ball is spinning slow', 'Turn the music up and go'],
    ['Granny coat with golden thread', 'Dancing shoes of cherry red', 'Everybody take a spin', 'Open doors and come on in'],
    ['7/4 5/2 4/6 r/4 4/2 5/2 7/8 r/4', '9/2 9/2 7/4 5/2 4/2 2/4 4/8 r/8', '7/4 5/2 4/6 r/4 4/2 5/2 7/8 r/4', '9/2 9/2 7/4 5/2 4/2 2/4 0/8 r/8'],
    ['Disco moon shine on me', 'Turn the floor into the sea', 'Disco moon do not set', 'We are nowhere finished yet'], ['disco', 'dance', 'neon'], 'bright')
add('boats', 'Paper Boats', 72, 63, [0, 4, 5, 3], [3, 0, 4, 5],
    ['0/2 4/4 4/2 5/4 4/2 2/4 0/2 2/6 r/6', '0/2 2/4 4/2 5/4 4/4 2/8 r/8', '0/2 4/4 4/2 5/4 4/2 2/4 0/2 -3/6 r/6', '-3/2 0/4 2/2 4/4 2/4 0/8 r/8'],
    ['I folded up a paper boat', 'And put a wish inside', 'I set it on the river bend', 'And watched it find the tide'],
    ['My father says the sea is wide', 'The wind is never still', 'But little boats with patient sails', 'Can go beyond the hill'],
    ['7/4 4/10 r/2 7/4 9/8 r/4', '4/2 5/4 4/2 2/4 4/4 0/8 r/8'],
    ['Sail on sail on', 'Wherever you may go', 'Sail on sail on', 'The stars already know'], ['piano', 'folk', 'rnb'], 'gentle')
add('city', 'Slow Motion City', 84, 62, [1, 4, 0, 5], [3, 4, 2, 5],
    ['0/2 2/2 4/3 2/3 0/2 -3/2 0/4 -3/4 r/10', '0/2 2/2 4/3 5/3 4/2 2/2 0/8 r/10'],
    ['Headlights painting on the ceiling', 'Rain is tapping out the time', 'Nobody here has to hurry', 'Let the evening just unwind'],
    ['Coffee going cold beside me', 'Headphones keep the world away', 'All the busy little people', 'Save it for another day'],
    ['7/6 5/4 4/2 5/4 2/8 r/8', '4/2 2/2 4/2 5/6 4/4 2/8 r/8', '7/6 5/4 4/2 5/4 4/8 r/8', '4/2 5/2 4/2 2/6 -1/4 0/8 r/8'],
    ['Slow motion city', 'Take me the long way home', 'Slow motion city', 'I never feel alone'], ['rnb', 'piano', 'afro'], 'gentle')
add('crown', 'Campfire Crown', 108, 63, [0, 3, 0, 4], [3, 0, 4, 5],
    ['0/2 0/2 4/4 2/2 4/2 5/4 4/6 r/10', '4/2 4/2 5/4 4/2 2/2 0/4 2/6 r/10', '0/2 0/2 4/4 2/2 4/2 5/4 4/6 r/10', '4/2 4/2 5/4 4/2 2/2 2/4 0/6 r/10'],
    ['Muddy boots and tangled hair', 'Stories floating in the air', 'Made a crown from river reeds', 'Planted all the apple seeds'],
    ['Someone else forgot the words', 'So we sang them like the birds', 'Pass the blanket pass the bread', 'Count the sparks above your head'],
    ['7/6 r/2 7/6 r/2 4/4 5/4 4/6 r/2', '4/2 5/2 7/4 5/2 4/4 2/2 0/8 r/8'],
    ['Hey hey we belong', 'Anywhere we sing this song', 'Hey hey come along', 'Every voice can make it strong'], ['folk', 'rock', 'piano'], 'sunny')
add('thunder', 'Thunder Feet', 102, 65, [5, 5, 3, 4], [5, 3, 4, 5],
    ['-3/2 -3/2 0/2 0/2 2/4 0/4 2/4 4/4 r/8', '4/2 4/2 2/4 0/4 2/2 0/2 -3/8 r/8'],
    ['Drums are rolling down the hillside', 'All the lanterns start to sway', 'Uncles aunties babies teachers', 'Everybody wants to play'],
    ['Shake the dust out of your slippers', 'Throw your colors in the air', 'Spin me round and leave me dizzy', 'Dance like nobody is there'],
    ['4/2 4/2 7/6 r/6 4/2 4/2 9/6 r/6', '7/2 7/2 5/4 4/2 5/2 4/4 2/8 r/8', '4/2 4/2 7/6 r/6 4/2 4/2 9/6 r/6', '7/2 7/2 5/4 4/2 2/2 0/4 -3/8 r/8'],
    ['Thunder feet thunder feet', 'Shake the ground and shake the street', 'Thunder feet never stop', 'Jump until you reach the top'], ['dhol', 'latin', 'dance'], 'bold')
add('neon', 'Neon Rain', 110, 63, [5, 3, 0, 4], [3, 4, 5, 0],
    ['0/2 0/2 2/2 4/6 2/2 0/2 2/8 r/8', '0/2 2/2 4/4 4/2 5/2 4/2 2/2 0/2 2/6 r/8', '0/2 0/2 2/2 4/6 2/2 0/2 2/8 r/8', '0/2 2/2 4/4 4/2 5/2 4/2 2/2 2/2 0/6 r/8'],
    ['Radio is glowing blue', 'Driving home with nothing on my mind', 'Puddles full of painted signs', 'Every color slowly left behind'],
    ['Stations playing something old', 'Mother used to sing it by the door', 'Window down against the cold', 'Never heard it sound like this before'],
    ['9/4 7/4 4/6 r/2 4/4 5/4 7/6 r/2', '4/2 4/2 5/4 4/2 2/2 4/4 2/8 r/8', '9/4 7/4 4/6 r/2 4/4 5/4 7/6 r/2', '4/2 4/2 5/4 4/2 2/2 -1/4 0/8 r/8'],
    ['Neon rain fall on me', 'Wash the night in red and green', 'Neon rain sing with me', 'Best night I have ever seen'], ['neon', 'rnb', 'rock'], 'bold')
VOICES = [([[3, .5], [38, .5]], 108, 0), ([[2, .5], [37, .5]], 114, 0), ([[40, .5], [3, .5]], 103, 0),
          ([[49, .5], [14, .5]], 104, -12), ([[16, .5], [14, .5]], 100, -12), ([[11, .4], [14, .6]], 108, -12)]
if __name__ == '__main__':
    home, out = sys.argv[1], sys.argv[2]
    lex = {}
    for l in open(home + '/lexicon-us-en.txt', encoding='utf8'):
        p = l.split(); lex.setdefault(p[0], p[1:])
    lex.update({k: list(v) for k, v in OWN_WORDS.items()})
    V = set('AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ')
    bad = 0
    for s in SONGS:
        for w, n in s['lines']:
            miss = [x for x in w.lower().split() if x not in lex]
            if miss: print(s['id'], 'missing', miss); bad += 1; continue
            syl = [sum(p in V for p in lex[x]) for x in w.lower().split()]
            q = [x.split('/') for x in n.split()]
            if sum(int(b) for _, b in q) != 32: print(s['id'], w, 'length', sum(int(b) for _, b in q)); bad += 1
            k = sum(a != 'r' for a, _ in q)
            if sum(syl) != k: print(s['id'], w, syl, 'notes', k); bad += 1
        s['syl'] = [[sum(p in V for p in lex[x]) if x in lex else 1 for x in w.lower().split()] for w, _ in s['lines']]
    if bad: sys.exit(f'{bad} to fix')
    here = os.path.dirname(os.path.abspath(__file__))
    json.dump(SONGS, open(here + '/../src/audio/songs.json', 'w'), separators=(',', ':'))
    jobs = [dict(name=f"{s['id']}-{i}.mp3", key=s['key'] + drop, bpm=s['bpm'], lines=s['lines'], mix=mix, young=young) for i, (mix, young, drop) in enumerate(VOICES) for s in SONGS]
    json.dump(jobs, open(out, 'w'))
    print(len(jobs), 'jobs')
