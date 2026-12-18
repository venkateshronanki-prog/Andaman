# My Trips tests

Browser tests (Playwright + Chromium) with an in-memory Firestore. Nothing here contains the passphrase.

    pip install playwright cryptography pillow
    export MYTRIPS_PASS='the family passphrase'
    python3 tools/tests/t_family.py     # two phones: family, kit, vault, import, money, lists, sync
    python3 tools/tests/t_robust.py     # offline, failures, bad data, layouts, random tapping
    OLD_APP=/path/to/pre-my-trips-copy python3 tools/tests/t_upgrade.py   # upgrade from the old Andaman app

`OLD_APP` is a copy of the repo at commit 2e45081 (the last Andaman-only version).

- `t_looks.py`: every style and theme in Settings, the accessibility switches, "My look" inside trips, and fit on an iPhone 16 Pro sized screen (402x874 with notch and home-bar insets).
- `shots.py`: screenshots of each look into the shots folder, for eyeballing.
- `shots_ipad.py`: iPad portrait and landscape screenshots of each look.
- `t_vault.py`: personal documents from the Andaman trip go into the family vault; trip papers stay; no duplicates across phones; deletions stick.
- `t_fixes.py`: a network that never answers still shows the trips; Done editing on every tab; diagnostics in Settings; sharper shared photos.
