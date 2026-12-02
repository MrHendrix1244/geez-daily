import json, os, re, sys, glob
RAW, OUT, MAN = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
man = {t['path'][:-4]: t for t in json.load(open(MAN))['texts']}
# shelf, display title, author/attribution note, EOTC relevance note
SHELF = [
 ("Books of the Ethiopian canon", [
  ("pseudepigrapha/1-enoch-complete","Book of Enoch (Henok)","Canonical only in the EOTC; preserved complete only in Ge'ez."),
  ("pseudepigrapha/jubilees","Book of Jubilees (Kufale)","Canonical only in the EOTC; preserved complete only in Ge'ez."),
  ("apocrypha/2-esdras","Ezra Sutuel (2 Esdras / 4 Ezra)","EOTC canon (as Ezra Sutuel); the Ge'ez text covers chapters 3–14."),
  ("apocrypha/sirach","Sirach (Siraq)","EOTC canon."),
  ("apocrypha/wisdom-of-solomon","Wisdom of Solomon (Tibeb)","EOTC canon."),
  ("apocrypha/tobit","Tobit (Tobiya)","EOTC canon."),
  ("apocrypha/judith","Judith (Yudit)","EOTC canon."),
  ("apocrypha/baruch","Baruch","EOTC canon (with Lamentations / Letter of Jeremiah)."),
  ("apocrypha/prayer-of-manasseh","Prayer of Manasseh",""),
  ("apocrypha/1-maccabees","1 Maccabees (Greek)","NOT the same as the Ethiopian 1–3 Meqabyan: read for comparison. The Ge'ez Meqabyan are in the Ge'ez Bible shelf."),
  ("apocrypha/2-maccabees","2 Maccabees (Greek)","NOT the same as the Ethiopian Meqabyan: read for comparison."),
 ]),
 ("Apostolic Fathers", [
  ("church-fathers/didache","The Didache",""),
  ("church-fathers/first-clement","1 Clement",""),
  (["church-fathers/ignatius-ephesians","church-fathers/ignatius-magnesians","church-fathers/ignatius-trallians","church-fathers/ignatius-romans","church-fathers/ignatius-philadelphians","church-fathers/ignatius-smyrnaeans","church-fathers/ignatius-polycarp"],"Ignatius of Antioch: the Seven Letters","Ignatius is commemorated in the EOTC Synaxarium."),
  ("church-fathers/polycarp-philippians","Polycarp to the Philippians",""),
  ("church-fathers/martyrdom-of-polycarp","The Martyrdom of Polycarp",""),
  ("church-fathers/epistle-to-diognetus","Epistle to Diognetus",""),
  ("church-fathers/shepherd-of-hermas","The Shepherd of Hermas",""),
 ]),
 ("Apologists and early theologians", [
  ("church-fathers/justin-first-apology","Justin Martyr: First Apology",""),
  ("church-fathers/justin-dialogue-with-trypho","Justin Martyr: Dialogue with Trypho",""),
  ("church-fathers/irenaeus-against-heresies-book-3","Irenaeus: Against Heresies III",""),
  ("church-fathers/irenaeus-against-heresies-books-4-5","Irenaeus: Against Heresies IV–V",""),
  ("church-fathers/theophilus-to-autolycus","Theophilus of Antioch: To Autolycus",""),
 ]),
 ("Alexandria: the EOTC's own tradition", [
  ("church-fathers/athanasius-on-the-incarnation","Athanasius: On the Incarnation","Athanasius consecrated Frumentius (Abba Selama) as first bishop of Ethiopia."),
  ("church-fathers/athanasius-life-of-antony","Athanasius: Life of Antony","Abba Antony: father of the monks, deeply loved in Ethiopian monasticism."),
  ("church-fathers/athanasius-four-discourses-against-arians","Athanasius: Four Discourses against the Arians",""),
  ("church-fathers/athanasius-de-decretis","Athanasius: Defence of the Nicene Definition",""),
  ("church-fathers/athanasius-history-of-the-arians","Athanasius: History of the Arians","Athanasius in exile under Constantius, the emperor who tried to have Frumentius removed (see his Apology to Constantius 31)."),
  ("church-fathers/clement-alexandria-the-instructor","Clement of Alexandria: The Instructor",""),
 ]),
 ("Fathers of the 4th–5th centuries", [
  ("church-fathers/cyril-jerusalem-catechetical-lectures","Cyril of Jerusalem: Catechetical Lectures",""),
  ("church-fathers/basil-de-spiritu-sancto","Basil: On the Holy Spirit","Basil's Anaphora is one of the 14 EOTC anaphoras."),
  ("church-fathers/basil-hexaemeron","Basil: Hexaemeron (the six days)",""),
  ("church-fathers/gregory-nazianzen-orations","Gregory the Theologian: Orations","The Anaphora of St Gregory is among the EOTC anaphoras."),
  ("church-fathers/gregory-nyssa-great-catechism","Gregory of Nyssa: The Great Catechism",""),
  ("church-fathers/gregory-nyssa-on-the-making-of-man","Gregory of Nyssa: On the Making of Man",""),
  ("church-fathers/chrysostom-on-the-priesthood","John Chrysostom: On the Priesthood","An EOTC anaphora bears his name (Yohannes Afe Werq, 'golden mouth')."),
  ("church-fathers/chrysostom-homilies-on-john","John Chrysostom: Homilies on John",""),
  ("church-fathers/chrysostom-homilies-on-hebrews","John Chrysostom: Homilies on Hebrews",""),
  ("church-fathers/ephrem-three-homilies","Ephrem the Syrian: Three Homilies","Ephrem is traditionally credited with the Weddase Maryam (Praises of Mary)."),
  ("church-fathers/jerome-lives-of-the-hermits","Jerome: Lives of the Hermits",""),
  ("church-fathers/apostolic-constitutions","Apostolic Constitutions","Related material lies behind the Ethiopian Sinodos and Didascalia."),
 ]),
 ("Councils (EOTC accepts the first three)", [
  ("creeds-and-councils/council-of-nicaea-325","Council of Nicaea (325)","Accepted: the 318 Fathers (ሠለስቱ ምእት) are commemorated monthly."),
  ("creeds-and-councils/council-of-constantinople-381","Council of Constantinople (381)","Accepted."),
  ("creeds-and-councils/council-of-ephesus-431","Council of Ephesus (431)","Accepted. Contains Cyril's letters and Twelve Anathemas: the core of Tewahedo Christology."),
  ("creeds-and-councils/council-of-chalcedon-451","Council of Chalcedon (451)","REJECTED by the EOTC and the Oriental Orthodox. Read to understand the 451 division."),
 ]),
 ("Church history", [
  ("church-fathers/eusebius-church-history-books-1-3","Eusebius: Church History I–III","Book II tells of the Ethiopian eunuch (Acts 8)."),
  ("church-fathers/eusebius-church-history-books-4-10","Eusebius: Church History IV–X",""),
  ("church-fathers/socrates-ecclesiastical-history","Socrates: Ecclesiastical History","Book I ch. 19: how Frumentius brought the faith to Ethiopia (Aksum)."),
 ]),
 ("Other traditions (for comparison)", [
  ("church-fathers/john-damascus-exposition","John of Damascus: Exact Exposition of the Orthodox Faith","Eastern Orthodox (Chalcedonian) systematic theology."),
  ("church-fathers/leo-the-great-letters-and-sermons","Leo the Great: Letters and Sermons","Includes the Tome of Leo, which the EOTC rejects."),
  ("church-fathers/augustine-confessions","Augustine: Confessions","Latin West; central for Catholic and Protestant theology."),
  ("reformation/trent-session-25-purgatory-saints-images","Council of Trent, Session XXV","Roman Catholic teaching on purgatory, saints, relics and images."),
  ("reformation/westminster-confession","Westminster Confession (1647)","Reformed Protestant confession."),
 ]),
]
HEAD = re.compile(r"^(CHAP(TER)?\.?|BOOK|LECTURE|HOMILY|ORATION|SECTION|PART|LETTER|EPISTLE|DISCOURSE|SERMON|PROLOGUE|PREFACE|INTRODUCTION|ARTICLE|CANON|SESSION|DECREE|SIMILITUDE|VISION|COMMANDMENT|MANDATE)\b", re.I)
def is_head(l):
    s = l.strip()
    if not s or len(s) > 95: return False
    if re.match(r"^\d+:\d+", s): return False
    letters = re.sub(r"[^A-Za-z]", "", s)
    if len(letters) < 3: return False
    up = sum(c.isupper() for c in letters) / len(letters)
    if up > 0.85: return True
    return bool(HEAD.match(s)) and len(s) < 60 and up > 0.3 and not s.endswith(",")
def clean(t):
    t = re.sub(r"</?greek>", "", t); t = re.sub(r"</?[a-z]+>", "", t)
    t = t.replace("�", "'")
    return re.sub(r"\s+", " ", t).strip()
def parse(path):
    lines = open(path, encoding="utf-8", errors="replace").read().split("\n")
    # drop the 3-line metadata header and '#' comment headers
    body = [l for l in lines if not l.startswith("#")]
    if len(body) > 3 and body[1].startswith("Translation:"): body = body[3:]
    verse_mode = sum(bool(re.match(r"^\d+:\d+ ", l)) for l in body) > 20
    secs, cur_h, paras, buf = [], "Opening", [], []
    def flush_para():
        nonlocal buf
        if buf: p = clean(" ".join(buf)); 
        if buf and p: paras.append(p)
        buf = []
    def flush_sec(newh):
        nonlocal cur_h, paras
        flush_para()
        if paras: secs.append([cur_h, paras])
        cur_h, paras = newh, []
    lastch = None; pending_head = []
    for l in body:
        s = l.strip()
        if verse_mode:
            m = re.match(r"^(\d+):(\d+) (.*)", s)
            if m:
                ch = m.group(1)
                if ch != lastch: flush_sec("Chapter " + ch); lastch = ch
                flush_para(); buf = [m.group(2) + " " + m.group(3)]; continue
            if not s: flush_para(); continue
            buf.append(s); continue
        if is_head(s):
            flush_para()
            if paras or not pending_head: 
                if paras: flush_sec(None)
            pending_head.append(s.rstrip(" .")); continue
        if pending_head:
            h = " · ".join(pending_head)[:140]; pending_head = []
            flush_sec(h) if paras or buf else None
            cur_h = h
        if not s: flush_para(); continue
        buf.append(s)
    flush_sec(None)
    secs = [s for s in secs if s[1]]
    for s in secs:
        if s[0] is None: s[0] = "…"
    return secs
def words(sec): return sum(len(p.split()) for p in sec[1])
LAB = re.compile(r"^((?:Chap(?:ter)?\.?|CHAP(?:TER)?\.?|Homily|HOMILY|Book|BOOK|Lecture|LECTURE|Oration|ORATION|Session|SESSION)\s+[IVXLC\d]+)")
def label(h):
    m = LAB.match(h.split(": ")[-1] if ": " in h else h); return m.group(1).rstrip(".") if m else ""
def tidy(secs, title):
    # merge tiny sections into the next, split huge ones, title-case shouting headings
    out = []
    carry = None
    for h, ps in secs:
        if carry:
            a, b = label(carry[0]), label(h)
            h = (a + " – " + b) if a and b else carry[0]
            ps = carry[1] + ps; carry = None
        if sum(len(p.split()) for p in ps) < 150: carry = [h, ps]; continue
        out.append([h, ps])
    if carry:
        if out: out[-1][1] += carry[1]
        else: out.append(carry)
    final = []
    for h, ps in out:
        chunk, n, k = [], 0, 1
        tot = sum(len(p.split()) for p in ps)
        for p in ps:
            chunk.append(p); n += len(p.split())
            if n > 5000 and tot > 7000: final.append([h + (f" ({k})" if k > 1 else ""), chunk]); chunk, n, k = [], 0, k + 1
        if chunk: final.append([h + (f" ({k})" if k > 1 else ""), chunk])
    for s in final:
        h = s[0]
        h = re.sub(r"\b[A-Z][A-Z']+\b", lambda m: m.group(0) if re.fullmatch(r"[IVXLC]+", m.group(0)) else m.group(0)[0] + m.group(0)[1:].lower(), h)
        h = re.sub(r"\s*-{1,2}\s*", " — ", h) if re.search(r"\. ?-{1,2}", h) else h
        h = re.sub(r"\b(Of|The|And|In|On|To|For|A|An|By|With|From|At)\b", lambda m: m.group(1).lower(), h); h = re.sub(r"(^|— |\. |: |; ?|· )([a-z])", lambda m: m.group(1) + m.group(2).upper(), h)
        s[0] = h
    return final
index = []
for shelf, items in SHELF:
    for paths, title, note in items:
        ps = paths if isinstance(paths, list) else [paths]
        secs = []
        for p in ps:
            sp = parse(f"{RAW}/{p}.txt")
            if isinstance(paths, list):
                nm = man[p]['title'].replace("Ignatius to the ", "To the ").replace("Ignatius to ", "To ")
                sp = [[nm + (": " + h if h not in ("Opening", "…") else ""), pr] for h, pr in sp]
            secs += sp
        secs = tidy(secs, title)
        slug = os.path.basename(ps[0]) if len(ps) == 1 else "ignatius-letters"
        m = man[ps[0]]
        rec = {"t":title, "tr":m['translation'], "src":m.get('source_url',''), "note":note, "s":secs}
        json.dump(rec, open(f"{OUT}/{slug}.json","w"), ensure_ascii=False, separators=(",",":"))
        w = sum(words(s) for s in secs)
        index.append({"id":slug, "t":title, "shelf":shelf, "w":w, "c":len(secs), "note":note, "tr":m['translation']})
        print(f"{slug:48s} {w:7d}w {len(secs):4d} sec  e.g. {[s[0][:40] for s in secs[:3]]}")
json.dump(index, open(f"{OUT}/index.json","w"), ensure_ascii=False, separators=(",",":"))
