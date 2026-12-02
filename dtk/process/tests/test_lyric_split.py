"""Long whisper segments become lines a few bars long: split at word gaps, never one line over a silent stretch."""
from __future__ import annotations

import unittest
from types import SimpleNamespace as NS

from dtk.process import stages


def seg(*words):
    return NS(words=[NS(word=w, start=s, end=e) for w, s, e in words])


def spans(lines):
    return [(l["t"], l["e"], " ".join(w["w"] for w in l["words"])) for l in lines]


class LyricSplitTest(unittest.TestCase):
    def test_gap_between_words_splits_the_line(self):
        # Cancion 1 at 49.8 s: whisper put two phrases 30 s apart in one segment
        lines = stages.lyric_lines([seg((" Rockin'", 49.8, 50.4), (" the", 50.4, 51.0), (" dues", 51.0, 51.96),
                                        (" I'm", 81.95, 82.5), (" Mary", 82.5, 84.39))])
        self.assertEqual(spans(lines), [(49.8, 51.96, "Rockin' the dues"), (81.95, 84.39, "I'm Mary")])

    def test_long_sung_line_split_at_its_widest_gap(self):
        words = [(f" w{i}", i * 0.5 + (0.6 if i >= 12 else 0), i * 0.5 + 0.4 + (0.6 if i >= 12 else 0)) for i in range(24)]
        lines = stages.lyric_lines([seg(*words)])
        self.assertEqual([len(l["words"]) for l in lines], [12, 12])
        self.assertTrue(all(l["e"] - l["t"] <= stages.MAX_LINE_S for l in lines))

    def test_punctuation_only_words_dropped(self):
        lines = stages.lyric_lines([seg((" .", 155.3, 156.3)), seg((" Oh", 163.5, 164.9), (" ...", 164.9, 165.0))])
        self.assertEqual(spans(lines), [(163.5, 164.9, "Oh")])

    def test_short_line_kept_whole(self):
        lines = stages.lyric_lines([seg((" a", 1.0, 1.5), (" b", 2.5, 3.0), (" c", 4.0, 4.5))])
        self.assertEqual(spans(lines), [(1.0, 4.5, "a b c")])


class LyricsStageV2Test(unittest.TestCase):
    def test_lyrics_version_2_is_stale_alone(self):
        from dtk.process.pipeline import STAGES, stale
        meta = {"stages": {s.name: {"version": 1 if s.name == "lyrics" else s.version} for s in STAGES}}
        self.assertEqual(stale(meta), ["lyrics"])

    def test_line_over_silence_dropped(self):
        import numpy as np
        audio = np.zeros(16000 * 10, dtype=np.float32)
        audio[16000:16000 * 3] = 0.1 * np.sin(np.arange(16000 * 2) * 0.1)
        sung, outro = {"t": 1.0, "e": 3.0, "words": []}, {"t": 7.0, "e": 9.0, "words": []}
        self.assertEqual([stages._voiced(audio, ln) for ln in (sung, outro)], [True, False])


class RefillTest(unittest.TestCase):
    def test_sung_stretch_without_lines_is_transcribed_again(self):
        import numpy as np
        audio = np.full(16000 * 30, 0.1, dtype=np.float32)  # sung until 16 s, then silence
        audio[16000 * 16:] = 0
        calls = []

        class Model:
            def transcribe(self, x, **kw):
                calls.append((len(x) / 16000, kw.get("language")))
                return iter([seg((" before", 0.5, 1.5)), seg((" found", 4.0, 4.5), (" it", 4.5, 5.0))]), NS(language="en")

        first = [{"t": 0.5, "e": 2.0, "words": []}, {"t": 15.0, "e": 16.0, "words": []}]
        got = stages.refill(Model(), audio, first, "en")
        self.assertEqual(calls, [(17.0, "en")])  # 2-15 s sung without lines, padded by 2 s; 16-30 s silent
        self.assertEqual([(l["t"], l["e"]) for l in got], [(0.5, 2.0), (4.0, 5.0), (15.0, 16.0)])
