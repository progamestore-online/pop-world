"""Writes the list of spoken lines for speech.py: the lines in src/game/people.ts and a few for the stage, in six voices."""
import json, re, pathlib, sys
src = (pathlib.Path(__file__).parent.parent / "src/game/people.ts").read_text()
lines = re.findall(r'"(.*?)",\n', src[src.index("export const LINES"):src.index("];", src.index("export const LINES"))])
more = {"yes": "Really? Thank you so much!", "stage": "Hello everybody! This one is for you.", "bye": "Thank you! Good night!", "ready": "We are ready. Let's go!"}
V = [
  {"mix": [[3, .6], [9, .2], [2, .2]], "young": 103, "speed": 100, "pitch": 208},
  {"mix": [[21, .6], [3, .4]], "young": 103, "speed": 100, "pitch": 222, "gb": 1},
  {"mix": [[1, .5], [6, .5]], "young": 103, "speed": 98, "pitch": 196},
  {"mix": [[16, .6], [12, .4]], "young": 102, "speed": 100, "pitch": 124},
  {"mix": [[26, .6], [16, .4]], "young": 102, "speed": 100, "pitch": 116, "gb": 1},
  {"mix": [[14, .5], [18, .5]], "young": 102, "speed": 102, "pitch": 132},
]
assert len(lines) == 8, len(lines)
jobs = [{"name": f"{k}-{i}.mp3", "voice": v, "lines": [["a", t]]} for i, v in enumerate(V) for k, t in [*((f"hi{n}", t) for n, t in enumerate(lines)), *more.items()]]
json.dump(jobs, open(sys.argv[1], "w"))
print(len(jobs))
