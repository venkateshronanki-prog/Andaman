# My Trips tests

Browser tests (Playwright + Chromium) with an in-memory Firestore. Nothing here contains the passphrase.

    pip install playwright cryptography pillow
    export MYTRIPS_PASS='the family passphrase'
    python3 tools/tests/t_family.py     # two phones: family, kit, vault, import, money, lists, sync
    python3 tools/tests/t_robust.py     # offline, failures, bad data, layouts, random tapping
    OLD_APP=/path/to/pre-my-trips-copy python3 tools/tests/t_upgrade.py   # upgrade from the old Andaman app

`OLD_APP` is a copy of the repo at commit 2e45081 (the last Andaman-only version).
