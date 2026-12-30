# Daily Quran

A small, calm website for daily Quran reading and morning and evening adhkar. Plain HTML, CSS and JavaScript: no login, no tracking, no build step. Progress stays in the browser.

- `data/quran-uthmani.txt`, `data/quran-search.txt`: unmodified Tanzil files (CC BY 3.0, notice inside each file). Do not edit them.
- `data/quran-en.json`: Saheeh International, QuranEnc.com `english_saheeh` v1.1.2, text and footnotes unmodified.
- `data/adhkar.json`: the starting adhkar and the "Give me one" texts, each with its source.
- Audio streams from EveryAyah and QuranicAudio. Nothing is stored here.

All sources, licences and checks are described on the site's About page.

Before publishing a change:

    node tools/check-data.mjs   # 114 surahs, 6,236 verses, nothing empty, every dhikr sourced
    node tools/stamp.mjs        # refreshes the offline copy on phones
