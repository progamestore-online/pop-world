"""Speaks what trainees say. Run by speech.mjs while the game is being built, never on a player's device.

The voice is Kokoro (Apache 2.0). Every speaker here is a blend, so it is nobody's own voice. The light accents come from
blending an English voice with one that learned Korean's neighbours, Japanese and Chinese. The spelling is never bent for it.

  python speech.py <model folder> <jobs.json> <output folder> <worker> <workers> <stop at, unix time>
"""
import json, os, re, sys, time
import numpy as np
import onnxruntime as ort, soundfile as sf
from scipy.signal import resample_poly

HOME, JOBS, OUT, ME, ALL, UNTIL = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6])
RATE, GAP = 24000, 0.3

WORDS = {'trainees': 'tɹˌAnˈiz', 'wants': 'wˈɑnts', 'outfits': 'ˈWtfˌɪts', 'a': 'ɐ', 'the': 'ðə', 'to': 'tə', 'adverts': 'ˈædvˌɜɹts', "children's": 'ʧˈɪldɹənz', 'cameras': 'kˈæmɹəz', 'videos': 'vˈɪdiOz', "school's": 'skˈulz',
         'makes': 'mˈAks', 'gets': 'ɡˈɛts', "that's": 'ðˈæts', 'wanted': 'wˈɑntəd', 'opens': 'ˈOpənz', 'recordings': 'ɹəkˈɔɹdɪŋz', 'melodies': 'mˈɛlədiz',
         'copying': 'kˈɑpiɪŋ', 'copied': 'kˈɑpid', 'students': 'stˈudᵊnts', 'remembers': 'ɹəmˈɛmbəɹz', 'minutes': 'mˈɪnəts', 'questions': 'kwˈɛsʧənz',
         'mistakes': 'məstˈAks', 'decides': 'dəsˈIdz', 'arguments': 'ˈɑɹɡjəmənts', 'waited': 'wˈAtəd', 'classes': 'klˈæsəz', 'lessons': 'lˈɛsᵊnz', 'ones': 'wˈʌnz',
         'hummed': 'hˈʌmd', 'seconds': 'sˈɛkəndz', 'asked': 'ˈæskt', 'catalogues': 'kˈæTəlˌɔɡz', 'dances': 'dˈænsəz', 'announcements': 'ənˈWnsmənts', 'castles': 'kˈæsᵊlz',
         'daejeon': 'dˈɛʤʌn', 'daegu': 'dˈɛɡu', 'incheon': 'ˈinʧʌn', 'gwangju': 'ɡwˈɑŋʤu', 'jeju': 'ʤˈɛʤu', 'busan': 'busˈɑn', 'chiang': 'ʧiˈæŋ', 'mai': 'mˈI', 'los': 'lɔs', 'angeles': 'ˈænʤələs',
         'hex8': 'hˈɛks ˈAt', 'kyris': 'kˈIɹɪs', 'jumpr': 'ʤˈʌmpəɹ', 'orelle': 'ɔɹˈɛl', 'luneva': 'lunˈAvə', 'haedal': 'hˈɛdɑl', 'up2me': 'ˌʌp tə mˈi', 'tenfold': 'tˈɛnfˌOld',
         'playr': 'plˈAəɹ', 'muvin': 'mˈuvɪn', 'cozy7': 'kˈOzi sˈɛvən', 'yeoul': 'jˈʌul',
         '13': 'θˌɜɹtˈin', '14': 'fˌɔɹtˈin', '15': 'fˌɪftˈin', '16': 'sˌɪkstˈin', '17': 'sˌɛvəntˈin', '18': 'ˌAtˈin', '19': 'nˌIntˈin'}
# Names from China, Thailand and abroad, by the way they are said
NAMES = dict(p.split(':') for p in """
Ruoxi:ɹwˈoʃi Meilin:mAlˈin Lanxin:lɑnʃˈin Qiuyu:ʧjˈOju Ruolan:ɹwolˈɑn Qingyi:ʧˈiŋi Mingze:mˈiŋzə Ruifeng:ɹwˈAfəŋ Lixuan:liʃwˈɛn Muchen:mˈuʧən Zeyu:zˈəju Yichen:ˈiʧən
Yutong:jutˈɔŋ Mengyao:məŋjˈW Shiyao:ʃəɹjˈW Yaxin:jɑʃˈin Yanran:jɛnɹˈɑn Wanqing:wɑnʧˈiŋ Xiaohe:ʃˈWhə Muqing:muʧˈiŋ Ruoyi:ɹwˈoi Linxi:lˈinʃi Yunxi:jˈunʃi Zhilan:ʤəɹlˈɑn Wenjing:wənʤˈiŋ
Luoyi:lwˈoi Jingxuan:ʤiŋʃwˈɛn Wenbo:wˈənbo Yunfan:junfˈɑn Zhiyuan:ʤəɹjuˈɛn Chengze:ʧˈəŋzə Ruichen:ɹwˈAʧən Hanwen:hˈɑnwən Weichen:wˈAʧən Xinghe:ʃˈiŋhə Yihang:ihˈɑŋ Shaoyu:ʃˈWju Jinhai:ʤinhˈI
Kaiwen:kˈIwən Yuqi:jˈuʧi Xiaoting:ʃWtˈiŋ Zihao:zəhˈW Hao:hˈW
Ploy:plˈY Nammon:nɑmmˈon Praew:pɹˈɛO Khaofang:kWfˈɑŋ Phum:pˈum Tonkla:tɔnklˈɑ Phupha:pupˈɑ Tawan:tɑwˈɑn Mali:mɑlˈi Fahsai:fɑsˈI Kaew:kˈɛO Praewa:pɹɛwˈɑ Pailin:pIlˈin Namwan:nɑmwˈɑn Nuan:nˈuən
Saifon:sIfˈɔn Rungfa:ɹuŋfˈɑ Tubtim:tɑbtˈim Tanawat:tɑnɑwˈɑt Kawin:kɑwˈin Phayu:pɑjˈu Pakin:pɑkˈin Thiwa:tiwˈɑ Singha:sˈiŋhɑ Saran:sɑɹˈɑn Thara:tɑɹˈɑ Nuea:nˈuə Phoom:pˈum
Josie:ʤˈOzi Audrey:ˈɔdɹi Hazel:hˈAzᵊl Tessa:tˈɛsə Callum:kˈæləm Declan:dˈɛklən Miles:mˈIlz Jasper:ʤˈæspəɹ Isla:ˈIlə Willa:wˈɪlə Maeve:mˈAv Phoebe:fˈibi Matilda:mətˈɪldə Piper:pˈIpəɹ Freya:fɹˈAə
Harriet:hˈæɹiət Lachlan:lˈɔklən Angus:ˈæŋɡəs Hudson:hˈʌdsən Hamish:hˈAmɪʃ Beckett:bˈɛkət Emmett:ˈɛmət Rowan:ɹˈOən Archer:ˈɑɹʧəɹ Lily:lˈɪli Ella:ˈɛlə Joshua:ʤˈɑʃəwə Eric:ˈɛɹɪk Jake:ʤˈAk Jay:ʤˈA
""".split())
FIRST = 'ɡ k n d t ɾ m b p s s . ʤ ʧ ʧ k t p h'.split()
MID = 'ɑ ɛ jɑ jɛ ʌ ɛ jʌ jɛ O wɑ wɛ wɛ jO u wʌ wɛ wi ju ʊ i i'.split()
LAST = ' k k k n n n t l k m l l l p l m p p t t ŋ t t k t p t'.split(' ')
VOWEL = 'AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ'

def korean(h):
    out = ''
    for k, c in enumerate(h):
        n = ord(c) - 0xAC00
        a, v, z = FIRST[n // 588], MID[n % 588 // 28], LAST[n % 28]
        if a == 's' and v[0] in 'ij' or a == 's' and v == 'wi':
            a = 'ʃ'
        if k == 0 and a == 'ɾ':
            a = 'l'
        # A last sound moves over to a syllable that starts with a vowel
        if a == '.':
            a = ''
            if k and out[-1:] in ('k', 't', 'p') :
                out = out[:-1] + {'k': 'ɡ', 't': 's', 'p': 'b'}[out[-1]]
        if a == 'ɾ' and out[-1:] == 'l':
            a = 'l'
        out += a + ('ˈ' if k == 0 else '') + v + z
    return out

def japanese(n):
    out, n = '', n.lower()
    for a, b in (('sh', 'ʃ'), ('ch', 'ʧ'), ('ts', 'T'), ('j', 'ʤ'), ('y', 'j')):
        n = n.replace(a, b)
    for k, c in enumerate(n):
        out += {'a': 'ɑ', 'e': 'ɛ', 'o': 'O', 'r': 'ɹ' if k == 0 else 'ɾ', 'T': 'ts', 'g': 'ɡ'}.get(c, c)
    k = next(i for i, c in enumerate(out) if c in VOWEL)
    return out[:k] + 'ˈ' + out[k:]

def named(n, h, home):
    return NAMES[n] if n in NAMES else japanese(n) if home == 'Japan' else korean(h)

tokens, lexicon = {}, {'us': {}, 'gb': {}}
for l in open(HOME + '/tokens.txt', encoding='utf8'):
    c, i = l.rstrip('\n').rsplit(' ', 1)
    tokens[c or ' '] = int(i)
tokens[' '] = 16
for k in lexicon:
    for l in open(f'{HOME}/lexicon-{k}-en.txt', encoding='utf8'):
        p = l.split()
        lexicon[k].setdefault(p[0], ''.join(p[1:]))
styles = np.fromfile(HOME + '/voices.bin', dtype=np.float32).reshape(-1, 510, 1, 256)

def sounds(text, gb, name=None):
    out, words = '', re.findall(r"[a-z0-9']+|[.,!?;:]", text.lower().replace('’', "'"))
    who = name[0].lower() if name else None
    for k, w in enumerate(words):
        if w in '.,!?;:':
            out += w
            continue
        if w == who:
            p = named(*name)
        elif w == 'the' and k + 1 < len(words) and words[k + 1][0] in 'aeio':
            p = 'ði'
        else:
            p = WORDS.get(w) if not gb or w in ('a', 'the', 'to') else None
            p = p or (gb and lexicon['gb'].get(w)) or WORDS.get(w) or lexicon['us'].get(w)
            if not p:
                raise KeyError(f'no sounds for "{w}"')
        out += (' ' if out else '') + p
    return [tokens[c] for c in out if c in tokens]

if __name__ == '__main__':
    opt = ort.SessionOptions()
    opt.log_severity_level = 3
    opt.intra_op_num_threads = 1
    read, sing = (ort.InferenceSession(f'{HOME}/{m}.onnx', opt) for m in ('read', 'sing'))

def speak(ids, v):
    """Reads a line once to hear how it would be said, sets the pitch for this voice, and then says it."""
    style = sum(w * styles[k] for k, w in v['mix'])[len(ids)].astype(np.float32)
    feed = {'tokens': np.array([[0, *ids, 0]], np.int64), 'style': style, 'speed': np.array([v['speed'] / 100], np.float32)}
    dur, f, amp = read.run(['/Clip_output_0', '/If_output_0', '/If_1_output_0'], feed)
    on = f > 40
    lift = np.log(np.maximum(f, 1) / np.median(f[on]))
    # The ends of sentences drop less, because that is where a low voice starts to creak
    low = np.log(.84)
    lift = np.where(lift < low, low + (lift - low) * .15, lift)
    f = np.where(on, v['pitch'] * 100 / v['young'] * np.exp(lift), f).astype(np.float32)
    y = np.asarray(sing.run(['audio'], {**feed, 'dur': dur, 'f0': f, 'amp': amp})[0], np.float64).reshape(-1)
    # Said lower and slower, then played a little faster: that is what makes the voice sound young
    y = resample_poly(y, 100, v['young'])
    loud = np.abs(y) > .012 * np.max(np.abs(y))
    a, b = np.argmax(loud), len(y) - np.argmax(loud[::-1])
    y = y[max(0, a - 480):b + 1200]
    part = np.sort(y ** 2)[len(y) // 2:]
    y = np.tanh(y * .13 / max(np.sqrt(part.mean()), 1e-4) * 1.1) / 1.1
    y[:240] *= np.linspace(0, 1, 240)
    y[-960:] *= np.linspace(1, 0, 960)
    return y

def work():
    for i, job in enumerate(json.load(open(JOBS, encoding='utf8'))):
        if i % ALL != ME or time.time() > UNTIL:
            continue
        try:
            whole, at, t = [], {}, 0
            for tag, text, *name in job['lines']:
                y = speak(sounds(text, job['voice'].get('gb'), name or None), job['voice'])
                at[tag] = [round(t / RATE, 3), round(len(y) / RATE, 3)]
                whole += [y, np.zeros(int(GAP * RATE))]
                t += len(y) + int(GAP * RATE)
            path = f"{OUT}/{job['name']}"
            sf.write(path + '.part', np.concatenate(whole), RATE, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.7)
            back, _ = sf.read(path + '.part')
            os.replace(path + '.part', path)
            print(json.dumps([job['name'], round(float(np.argmax(np.abs(back) > .05)) / RATE, 4), at]), flush=True)
        except Exception as e:
            print(f"{job['name']}: {e}", file=sys.stderr, flush=True)

if __name__ == '__main__':
    work()
