#!/usr/bin/env python3
"""Add or update a trip in My Trips.

usage: python3 tools/mktrip.py <trip.json> [--sample] [--file NAME.bin] [--doc LOCAL.pdf:id:title:group ...]

The trip JSON is plain text that stays OUT of this public repo (keep it next to the passphrase).
This script encrypts it with the family passphrase (asked for, or read from $MYTRIPS_PASS),
writes the encrypted trip file and booking documents into the repo folder, and lists the trip
in trips.json so both phones pick it up. Nothing readable is written to the repo.

Trip JSON shape (see the Coorg sample, which is made with this script):
  {"id": "goa-2027",
   "meta": {"title", "short", "region", "route", "tz": 330, "tzId": "Asia/Kolkata", "tzName": "IST", "home": "<place key>",
            "budget", "budgetNote", "pills": [[colour, text]], "heroScene": "<scene in scenes.js>",
            "places": {"key": {"n", "la", "lo", "st", "sea": bool, "r": km}}, "tips": [..],
            "design": {"css": "t-<file>.css", "skin": "<name>", "accent": "#hex"}},
   "days": [{"n": 1, "date": "YYYY-MM-DD", "title", "stay", "th", "sc", "places": [keys], "note",
             "kid": "<Kiana theme key>", "mom": "<Mother theme key>", "mission", "sis", "care": [..],
             "items": [{"id", "t": "HH:MM", "x", "g": [[tag, text]], "docs": [doc ids]}]}],
   "docs": [{"id", "title", "grp", "mime", "file", "src"}], "book": [...same as Andaman...],
   "todo": [[name, [items]]], "ess": [[name, [items]]], "do": [..], "dont": [..],
   "extras": {"kid", "places": [[regex, maps query]], "deads": [["YYYY-MM-DD", "HH:MM", text]], "hosp": [[label, query]]}}
"""
import sys, os, json, re, base64, hashlib, getpass, secrets, argparse
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def key(passphrase):
    s = open(os.path.join(REPO, 'payload.js')).read()
    j = json.loads(re.search(r'=(\{.*\});?\s*$', s, re.S).group(1))
    k = hashlib.pbkdf2_hmac('sha256', passphrase.encode(), base64.b64decode(j['salt']), j['iter'], 32)
    raw = base64.b64decode(j['ct'])
    AESGCM(k).decrypt(raw[:12], raw[12:], None)  # wrong passphrase raises here
    return k

def seal(k, data):
    iv = secrets.token_bytes(12)
    return iv + AESGCM(k).encrypt(iv, data, None)

def check(t):
    assert re.fullmatch(r'[a-z0-9-]{3,40}', t.get('id', '')), 'id: 3-40 lowercase letters, digits or dashes'
    assert t['id'] != 'andaman', 'id andaman is taken'
    M = t.get('meta') or {}
    assert M.get('title'), 'meta.title missing'
    P = M.get('places') or {}
    for k, p in P.items():
        assert isinstance(p.get('la'), (int, float)) and isinstance(p.get('lo'), (int, float)), 'place %s needs la/lo' % k
    seen = set(); ns = set()
    assert t.get('days'), 'no days'
    for d in t['days']:
        assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', d.get('date', '')), 'day date YYYY-MM-DD'
        assert isinstance(d.get('n'), int) and d['n'] not in ns, 'day n must be a unique integer'; ns.add(d['n'])
        for k in d.get('places', []): assert k in P, 'day %s place %s not in meta.places' % (d['n'], k)
        for i in d.get('items', []):
            assert re.fullmatch(r'[\w.~:@+-]+', i['id']) and i['id'] not in seen, 'item id %s bad or repeated' % i['id']; seen.add(i['id'])
            assert re.fullmatch(r'\d{2}:\d{2}', i['t']), 'item %s time HH:MM' % i['id']
    css = (M.get('design') or {}).get('css')
    if css: assert re.fullmatch(r'[\w.-]+\.css', css), 'design.css must be a plain file name'

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('trip'); ap.add_argument('--sample', action='store_true'); ap.add_argument('--file')
    ap.add_argument('--doc', action='append', default=[], help='local.pdf:id:title:group')
    a = ap.parse_args()
    t = json.load(open(a.trip)); check(t)
    pw = os.environ.get('MYTRIPS_PASS') or getpass.getpass('Family passphrase: ')
    k = key(pw.strip().lower().replace(' ', ''))
    L = json.load(open(os.path.join(REPO, 'trips.json')))
    old = next((x for x in L if x.get('id') == t['id']), None)
    fname = a.file or (old and old.get('file')) or ('t-%s.bin' % (t['id'] if a.sample else secrets.token_hex(5)))
    docs = list((old or {}).get('docs', []))
    for spec in a.doc:
        src, did, title, grp = spec.split(':', 3)
        data = open(src, 'rb').read()
        dfile = 'd-%s.bin' % secrets.token_hex(5)
        open(os.path.join(REPO, dfile), 'wb').write(seal(k, data))
        mime = 'application/pdf' if src.lower().endswith('.pdf') else 'image/jpeg' if re.search(r'\.jpe?g$', src, re.I) else 'image/png'
        t.setdefault('docs', []).append({'id': did, 'title': title, 'grp': grp, 'mime': mime, 'file': dfile, 'src': os.path.basename(src), 'size': len(data)})
        docs.append(dfile)
    open(os.path.join(REPO, fname), 'wb').write(seal(k, json.dumps(t, ensure_ascii=False).encode()))
    entry = {'id': t['id'], 'file': fname}
    css = (t['meta'].get('design') or {}).get('css')
    if css: entry['css'] = css
    if docs: entry['docs'] = sorted(set(docs))
    if a.sample: entry['sample'] = True
    L = [x for x in L if x.get('id') != t['id']] + [entry]
    json.dump(L, open(os.path.join(REPO, 'trips.json'), 'w'), indent=1)
    print('wrote', fname, 'and trips.json;', len(t['days']), 'days')

if __name__ == '__main__':
    main()
