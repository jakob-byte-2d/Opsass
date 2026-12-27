"""Lager talen til fiendens radio: src/view/radio/voices.mp3 og voices.json.

Kjøres bare når replikkene i lines.json endres. Spillet selv bruker ferdige lydfiler.
Krever ffmpeg, `pip install kokoro-onnx soundfile` og modellfilene fra
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

    python tools/make-voices.py <mappe med kokoro-v1.0.int8.onnx og voices-v1.0.bin>
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

models = pathlib.Path(sys.argv[1])
folder = pathlib.Path(__file__).parent.parent / 'src/view/radio'
tts = Kokoro(str(models / 'kokoro-v1.0.int8.onnx'), str(models / 'voices-v1.0.bin'))

# Tre skip og radarstasjonene, som i lines.json.
VOICES = {
    'goose': ('am_fenrir', 1.12, 'en-us'),
    'biscuit': ('bm_george', 1.08, 'en-gb'),
    'thunder': ('af_bella', 1.12, 'en-us'),
    'shack': ('am_puck', 1.15, 'en-us'),
}
LETTERS = ('Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November '
           'Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray').split()
DIGITS = 'zero one two three four five six seven eight niner'.split()

RATE = 24000
GAP = np.zeros(int(RATE * 0.12), dtype=np.float32)
sound, offsets, at = [], {}, 0

def add(name, text, speaker):
    global at
    voice, speed, lang = VOICES[speaker]
    clip, rate = tts.create(text, voice=voice, speed=speed, lang=lang)
    assert rate == RATE
    # Klipper bort stillheten rundt, så klippene kan settes sammen til en posisjon.
    loud = np.flatnonzero(np.abs(clip) > 0.015)
    clip = clip[max(0, loud[0] - 600):loud[-1] + 1200].astype(np.float32)
    clip *= 0.8 / np.abs(clip).max()
    offsets[name] = [round(at / RATE, 3), round(len(clip) / RATE, 3)]
    sound.extend([clip, GAP])
    at += len(clip) + len(GAP)

for speaker, kinds in json.loads((folder / 'lines.json').read_text()).items():
    for kind, lines in kinds.items():
        for i, line in enumerate(lines):
            add(f'{speaker}-{kind}{i}', line, speaker)
for speaker in VOICES:
    add(f'{speaker}-position', 'We are at', speaker)
    for i, letter in enumerate(LETTERS):
        add(f'{speaker}-{chr(65 + i)}', letter + '.', speaker)
    for i, digit in enumerate(DIGITS):
        add(f'{speaker}-{i}', digit + '.', speaker)

with tempfile.TemporaryDirectory() as temp:
    wav = pathlib.Path(temp) / 'voices.wav'
    sf.write(wav, np.concatenate(sound), RATE)
    # Radioen har smalt lydbånd, så lav kvalitet holder.
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'highpass=f=250,lowpass=f=3600',
                    '-ar', '16000', '-ac', '1', '-b:a', '24k', folder / 'voices.mp3'], check=True)
(folder / 'voices.json').write_text(json.dumps(offsets, indent=0) + '\n')
print(len(offsets), 'klipp,', round(at / RATE), 'sekunder')
