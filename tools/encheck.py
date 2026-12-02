#!/usr/bin/env python3
"""英文名回听（避雷：中文识别模型听不准英文名）：把含英文的句子用 SenseVoice 的英文模式再听一遍。
用法：python3 tools/encheck.py ep07-rpgmaps [句子id,…]"""
import json, os, re, sys
import numpy as np, soundfile as sf, sherpa_onnx
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ep = sys.argv[1]; only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
MODELS = os.environ.get('MODELS_DIR', os.path.join(ROOT, 'models'))
d = os.path.join(MODELS, 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17')
asr = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f'{d}/model.int8.onnx', tokens=f'{d}/tokens.txt', language='en', use_itn=False, num_threads=4)
tl = json.load(open(os.path.join(ROOT, ep, 'data', 'timeline.json'), encoding='utf-8'))
nar, sr = sf.read(os.path.join(ROOT, ep, 'data', 'narration.flac'), dtype='float32')
if nar.ndim > 1: nar = nar.mean(axis=1)
for ln in tl['lines']:
    words = re.findall(r"[A-Za-z][A-Za-z']*(?: [A-Z][A-Za-z']*)*", ln['sub'])
    if not words or (only and ln['id'] not in only): continue
    seg = nar[int(ln['start'] * sr):int(ln['end'] * sr)]
    if sr != 16000:
        import scipy.signal as ss; seg = ss.resample_poly(seg, 16000, sr)
    s = asr.create_stream(); s.accept_waveform(16000, seg.astype(np.float32)); asr.decode_stream(s)
    print(f"{ln['id']}  expect {words}  heard(en): {s.result.text.strip()}")
