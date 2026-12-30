# Daily Quran

A small, calm website for daily Quran reading, adhkar, hadith, memorising and learning to pray. Plain HTML, CSS and JavaScript: no login, no tracking, no build step. Progress stays in the browser.

- `data/quran-uthmani.txt`, `data/quran-search.txt`: unmodified Tanzil files (CC BY 3.0, notice inside each file). Do not edit them.
- `data/quran-en.json`: Saheeh International, QuranEnc.com `english_saheeh` v1.1.2, text and footnotes unmodified.
- `data/quran-translit.txt`: Tanzil's English transliteration, unmodified, for non-commercial use. `js/translit.js` turns its formatting into marks.
- `data/adhkar.json`: the starting adhkar and the "Give me one" texts, each with its source.
- `data/sets.json`, `data/themes.json`, `data/salah.json`: adhkar sets and occasions, topics, and the prayer guide. Hadith links are `[book, chapter, index, reference, grade]`.
- `data/h/`: thirteen hadith books, one file per chapter, each entry `[reference, grade, Arabic, English]`.
- `voice/`, `js/vendor/tilawa.js`: the Tilawa listener (MIT) and ONNX Runtime (MIT). They run in the browser, so recitation is never uploaded. The bundle is `@tilawa/core/web` built with esbuild.
- `js/install.js`: home-screen install steps, sharing, and the update notice.
- `js/art.js`: the drawings in the prayer guide.
- Audio streams from EveryAyah, QuranicAudio, the Islamic Pro azkar collection on GitHub and the Internet Archive. `data/audio.json` says which recording belongs to which dua. Nothing is stored here.

All sources, licences and checks are described on the site's About page.

Before publishing a change:

    node tools/check-data.mjs   # 114 surahs, 6,236 verses, nothing empty, every link resolves
    node tools/stamp.mjs        # refreshes the offline copy on phones
