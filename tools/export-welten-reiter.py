#!/usr/bin/env python3
"""Macht aus den Welten der "MUDE Weltenbearbeitung" die Datei js/multiversum-welten.js
für die Reiter "Wusstest du?", "Zeitabweichungen" und "Echte Spiele" der Multiversum-Tabelle.

Aufruf:

    python3 tools/export-welten-reiter.py <welten.json> [ziel.js]

<welten.json> ist dieselbe Datei wie bei tools/export-welten-fuer-tabelle.py (alle Welten der Sammlung "welten").

Ordnet die Welten selbst: Marke (Wusstest du?), Serie und Staffel, Endgame, TVA oder Spiel (Zeitabweichungen).
Neue Marken: Tabelle MARKEN unten ergänzen. Interne Hinweise (Nummer laut Fandom-Liste, Notizfelder) kommen nicht auf die Webseite.
"""
import json,re,sys,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
dump=json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
cur={r['id']:{'data':r['data']} for r in dump}
raw=[r for r in dump if r['data'].get('art') in ('wusstest','zeitabw','echt')]
ZIEL=pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'js'/'multiversum-welten.js'
W={r['id']:r['data'] for r in raw}
MARKEN=[["Transformers & G.I. Joe",r"Transformers|G\.I\. Joe"],["Kinderserien & Spielzeug",r"Scooby|ThunderCats|Masters of the Universe|Starriors|Heathcliff|Ninja Turtles|Rom #"],["Kino, Horror & Spiele",r"Kingsman|Fransokyo|Big Hero|Ghostbusters|Bill & Ted|Evil Dead|Army of Darkness|Planet of the Apes|Mortal Kombat"],["Doctor Who",r"Doctor Who"],["DC (Batman, Superman)",r"Batman|Superman"],["Star Wars & Star Trek",r"Star Wars|Star Trek|Marvel Super Special"],["Men in Black",r"Men in Black"],["Conan",r"Conan"],["Beavis and Butt-Head",r"Beavis"],["Stephen King („Ur“, „The Stand“)",r"^Ur$|^The Stand"],["Epic Comics (Autorenwerke)",r"^Dreadstar|^Akira|Groo the Wanderer|^Moonshadow|^Powerline|^Alien Legion"],["Marvel Graphic Novels (fremd)",r"Greenberg|Heartburst|Neuromancer|Star Slammers|Starstruck|Super Boxers|The Futurians"],["Alien-Welten",r"^Alien Nation|^Aliens: Outbreak"]]
def basis(n):
    n=re.split(r'\s[–—-]\s',str(n or ''))[0]
    n=re.sub(r'\s*\(.*?\)','',n); n=re.sub(r'^Abzweigungen in ','',n)
    n=re.sub(r'^(Marvel\'s|Marvel:|Marvel)\s+','',n,flags=re.I); n=re.sub(r'^MARVEL\s+','',n)
    return n.strip()
def serie(w):
    m=re.match(r'^(.*?)\s[–—-]\s*Staffel (\d+),\s*Folge (\d+)',str(w.get('name') or ''))
    if not m: return None
    return (re.sub(r'\s*\((TV series|animated series)\)','',m.group(1),flags=re.I).strip(),int(m.group(2)),int(m.group(3)))
def spielname(w):
    p=cur.get(w.get('gehoertZu') or '',{}).get('data')
    n=p.get('name') if p and 'Spiele mit bestehenden' not in str(p.get('name')) else w.get('name')
    return basis(n)
def kat(w):
    n=str(w.get('name') or '')
    if w['art']=='echt': return 'Echte Spiele'
    if w['art']=='wusstest':
        for k,rx in MARKEN:
            if re.search(rx,n): return k
        return 'Weitere'
    s=serie(w)
    if s: return s[0]
    if 'Endgame' in n: return 'Avengers: Endgame'
    if 'TVA' in n: return 'TVA'
    if (w.get('gruppe') or '')=='Videospiele': return 'Videospiele'
    return 'Weitere'
def reihe(k,art):
    if art=='wusstest':
        names=[m[0] for m in MARKEN]; return names.index(k) if k in names else 99
    return {'Avengers: Endgame':1,'TVA':2,'Videospiele':3,'Weitere':4}.get(k,0)
def nr(w):
    try: return int(re.match(r'\d+',str(w.get('nr'))).group(0))
    except Exception: return 10**12
def kopf(w,k):
    s=serie(w)
    if s and w['art']!='wusstest': return k+' · Staffel '+str(s[1])
    if k=='Videospiele': return 'Videospiele · '+spielname(w)
    return k
SCHLECHT=re.compile(r'Fandom-Liste|Nummer laut|ins Deutsche|übersetzt|Marvel Database|noch zu prüfen|nicht geprüft|Fandom-Notiz|Feld Notiz|Kurzeintrag|Notiz nur laut|Marvel-Welten-Liste',re.I)
def quelle(q):
    q=str(q or '')
    q=re.sub(r'Geschichte \(Stand \d\d\.\d\d\.\d{4}\):\s*','Geschichte: ',q)
    q=re.sub(r'Ergänzt \d\d\.\d\d\.\d{4}:\s*','',q)
    q=re.sub(r'Stand \d\d\.\d\d\.\d{4}\.?\s*','',q)
    teile=[t.strip() for t in re.split(r'(?<=[.;])\s+(?=[A-ZÄÖÜ„])',q) if t.strip()]
    teile=[t for t in teile if not SCHLECHT.search(t)]
    return ' '.join(teile).strip().rstrip(';').strip()
def rein(t):
    t=re.sub(r'\s*Die Nummer (#\d+ )?(steht in|stammt aus) der Marvel-Welten-Liste\.','',str(t or ''))
    t=t.replace('laut Marvel-Welten-Liste ','')
    return t.strip()
def parent(w):
    p=cur.get(w.get('gehoertZu') or '',{}).get('data')
    if not p: return ''
    return (p.get('titel') or '')+' · '+str(p.get('name') or '')
out=[]
for i,w in W.items():
    k=kat(w); s=serie(w)
    out.append(dict(id=w['titel'],nr=nr(w),art=w['art'],ordner=kopf(w,k),kat=k,r=reihe(k,w['art']),st=s[1] if (s and w['art']!='wusstest') else 0,f=s[2] if (s and w['art']!='wusstest') else 0,
      spiel=spielname(w) if k=='Videospiele' else '',name=w['name'],medium=w.get('medium') or '',beleg=w.get('beleg') or '',
      text=rein(w.get('beschreibung')),schoepfer=w.get('schoepfer') or '',datum=w.get('datum') or '',warum=rein(w.get('warum')),
      quelle=quelle(w.get('quelle')),zu=parent(w),abz=bool(w.get('gehoertZu'))))
for o in out:
    for k in ('schoepfer','datum'):
        if o[k] in ('Nicht bekannt','Keiner bekannt'): o[k]=''
    if SCHLECHT.search(o['text']+o['warum']+o['name']): print('SCHLECHT',o['id'])
def key(o):
    return (o['r'],o['kat'],o['st'],o['f'],o['spiel'] if o['kat']=='Videospiele' else '',o['nr'])
out.sort(key=key)
js='/* Welten für die neuen Reiter der Multiversum-Tabelle (aus der Weltenbearbeitung). */\nwindow.MUDE_WELTEN='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
ZIEL.write_text(js,encoding='utf-8')
import collections
print(len(out),len(js))
print(collections.Counter((o['art'],o['ordner']) for o in out).most_common(60))
