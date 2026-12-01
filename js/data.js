// Course content. Spellings and paradigms follow Lambdin, Introduction to Classical Ethiopic (1978), and Leslau, Comparative Dictionary of Ge'ez (1987).
var D = {};

D.sections = [
  {name:"Foundations", g:"መሠረት", units:["u1","u2","u3","u4","u5","u6","u7"]},
  {name:"Grammar", g:"ሰዋስው", units:["u8","u9","u10","u11","u12","u13","u14"]},
  {name:"Church & Scripture", g:"ቤተ ክርስቲያን", units:["u15","u16","u17","u18"]}
];

D.units = [
 {id:"u1", name:"Holy Names", g:"ስመ ቅዱሳን", color:"#b8102a", art:"trinity",
  tip:"<p>Ge'ez is read left to right and has no capital letters. Each symbol is a consonant plus a vowel. Words are traditionally separated by the word divider <span class='gz'>፡</span>, and sentences end with <span class='gz'>።</span>.</p><p>Adjectives agree in gender: <span class='gz'>ቅዱስ</span> (holy, m.) and <span class='gz'>ቅድስት</span> (holy, f.), as in <span class='gz'>ቅድስት ማርያም</span>.</p>",
  items:[["እግዚአብሔር","God (the Lord)"],["ኢየሱስ ክርስቶስ","Jesus Christ"],["ማርያም","Mary"],["መንፈስ ቅዱስ","Holy Spirit"],["አብ","Father"],["ወልድ","Son"],["መልአክ","angel"],["ቅዱስ","holy (m.)"],["ቅድስት","holy (f.)"],["ሥላሴ","Trinity"],["አምላክ","God (deity)"],["እግዚእ","lord, master"]]},
 {id:"u2", name:"Pronouns", g:"ተውላጠ ስም", color:"#0b5e40", art:"apostle",
  tip:"<p>Ge'ez has separate pronouns for masculine and feminine 'you' and 'they'. There is no verb 'to be' in the present: <span class='gz'>አነ ውእቱ</span> means 'I am (he)', and a sentence like <span class='gz'>እግዚአብሔር ቅዱስ</span> already means 'God is holy'.</p>",
  items:[["አነ","I"],["አንተ","you (m. sg.)"],["አንቲ","you (f. sg.)"],["ውእቱ","he"],["ይእቲ","she"],["ንሕነ","we"],["አንትሙ","you (m. pl.)"],["አንትን","you (f. pl.)"],["እሙንቱ","they (m.)"],["እማንቱ","they (f.)"]]},
 {id:"u3", name:"People", g:"ሰብእ", color:"#c98a06", art:"monk",
  items:[["ብእሲ","man"],["ብእሲት","woman"],["ንጉሥ","king"],["ንግሥት","queen"],["ሰብእ","mankind, people"],["ካህን","priest"],["ሕዝብ","people, nation"],["ነቢይ","prophet"],["ሐዋርያ","apostle"],["ሰማዕት","martyr"],["መነኮስ","monk"],["ሕፃን","child"]]},
 {id:"u4", name:"Creation", g:"ፍጥረት", color:"#1f5fa8", art:"baptism",
  tip:"<p>Genesis in Ge'ez begins <span class='gz'>ቀዳሚ ገብረ እግዚአብሔር ሰማየ ወምድረ</span>: 'In the beginning God made heaven and earth.' Note the <b>-a</b> ending on <span class='gz'>ሰማየ</span> and <span class='gz'>ምድረ</span>: this is the accusative (object) case.</p>",
  items:[["ሰማይ","heaven, sky"],["ምድር","earth"],["ማይ","water"],["እሳት","fire"],["ብርሃን","light"],["ጽልመት","darkness"],["ዕለት","day"],["ሌሊት","night"],["ዓለም","world"],["ቤት","house"],["ባሕር","sea"],["ደብር","mountain, monastery"],["ፀሐይ","sun"],["ወርኅ","moon, month"],["ኮከብ","star"]]},
 {id:"u5", name:"Small Words", g:"ቃላት ንኡሳት", color:"#6d2c91", art:"apostle",
  tip:"<p><span class='gz'>ወ</span> ('and') is a prefix: <span class='gz'>አብ ወወልድ</span> = 'the Father and the Son'. <span class='gz'>ኢ</span> negates verbs: <span class='gz'>ኢሖረ</span> = 'he did not go'.</p>",
  items:[["መኑ","who?"],["ምንት","what?"],["አይቴ","where?"],["ማእዜ","when?"],["እፎ","how?"],["ለምንት","why?"],["ዝንቱ","this (m.)"],["ዛቲ","this (f.)"],["እሉ","these"],["እስመ","because"],["ከመ","as, like; that"],["አሜን","amen"],["ኦ","O (calling)"]]},
 {id:"u6", name:"Numbers", g:"ኍልቍ", color:"#b8102a", art:"general",
  tip:"<p>Ge'ez numerals have no zero. Units ፩–፱, tens ፲–፺, and ፻ (100). 2019 is written ፳፻፲፱: 20 × 100 + 19.</p>",
  items:[["አሐዱ","one ፩"],["ክልኤቱ","two ፪"],["ሠለስቱ","three ፫"],["አርባዕቱ","four ፬"],["ኀምስቱ","five ፭"],["ስድስቱ","six ፮"],["ሰብዐቱ","seven ፯"],["ሰመንቱ","eight ፰"],["ተስዐቱ","nine ፱"],["ዐሠርቱ","ten ፲"]]},
 {id:"u7", name:"Body & Soul", g:"ሥጋ ወነፍስ", color:"#0b5e40", art:"saviour",
  items:[["ርእስ","head"],["ዓይን","eye"],["እዝን","ear"],["አፍ","mouth"],["ልብ","heart"],["እድ","hand"],["እግር","foot"],["ገጽ","face"],["ሥጋ","flesh, body"],["ደም","blood"],["ነፍስ","soul"],["መንፈስ","spirit"]]},
 {id:"u8", name:"Words of Faith", g:"ቃለ ሃይማኖት", color:"#c98a06", art:"cross",
  items:[["ሃይማኖት","faith"],["ጸሎት","prayer"],["ፍቅር","love"],["ሰላም","peace"],["ምሕረት","mercy"],["ኪዳን","covenant"],["ወንጌል","gospel"],["መስቀል","cross"],["ትንሣኤ","resurrection"],["ኀጢአት","sin"],["ጽድቅ","righteousness"],["ሕይወት","life"],["ሞት","death"],["ጾም","fast"],["ቃል","word"],["ንስሓ","repentance"],["ስብሐት","glory, praise"],["ጸጋ","grace"]]},
 {id:"u9", name:"Time", g:"ጊዜ", color:"#1f5fa8", art:"nativity",
  tip:"<p>Days of the week: <span class='gz'>እኁድ ሰኑይ ሠሉስ ረቡዕ ሐሙስ ዓርብ ቀዳሚት</span> (Sunday to Saturday). Sunday is the Lord's Day; Saturday is <span class='gz'>ቀዳሚት ሰንበት</span>, the 'first Sabbath'.</p>",
  items:[["ዮም","today"],["ጌሠም","tomorrow"],["ትማልም","yesterday"],["ዓመት","year"],["ሰዓት","hour"],["ነግህ","morning"],["ሰርክ","evening"],["ሰንበት","sabbath; week"],["እኁድ","Sunday"],["ሰኑይ","Monday"],["ረቡዕ","Wednesday"],["ዓርብ","Friday"],["ቀዳሚት","Saturday"]]},
 {id:"u10", name:"First Verbs", g:"ግሥ", color:"#b8102a", art:"apostle",
  tip:"<p>Verbs are cited in the 3rd person masculine perfect: <span class='gz'>ቀተለ</span> means 'he killed', not 'to kill'. Most verbs have three root consonants, here q-t-l.</p>",
  items:[["ቀተለ","he killed"],["ነበረ","he sat, dwelt"],["ሖረ","he went"],["መጽአ","he came"],["ጸለየ","he prayed"],["ነገረ","he spoke"],["ሰምዐ","he heard"],["ርእየ","he saw"],["ገብረ","he made, did"],["ጸሐፈ","he wrote"],["አምነ","he believed"],["ተንሥአ","he rose"],["ተወልደ","he was born"],["ሰበከ","he preached"],["አፍቀረ","he loved"]]},
 {id:"u11", name:"Perfect Tense", g:"ኀላፊ ግሥ", color:"#0b5e40", art:"apostle",
  tip:"<p>The perfect (past) adds suffixes to the stem <span class='gz'>ቀተል-</span>:</p><div class='scroll'><table class='para'><tr><td>-ኩ</td><td>I</td><td>-ነ</td><td>we</td></tr><tr><td>-ከ</td><td>you m.</td><td>-ክሙ</td><td>you m. pl.</td></tr><tr><td>-ኪ</td><td>you f.</td><td>-ክን</td><td>you f. pl.</td></tr><tr><td>-ለ</td><td>he</td><td>-ሉ</td><td>they m.</td></tr><tr><td>-ለት</td><td>she</td><td>-ላ</td><td>they f.</td></tr></table></div>",
  items:[["ቀተልኩ","I killed"],["ቀተልከ","you (m.) killed"],["ቀተልኪ","you (f.) killed"],["ቀተለ","he killed"],["ቀተለት","she killed"],["ቀተልነ","we killed"],["ቀተልክሙ","you (m. pl.) killed"],["ቀተልክን","you (f. pl.) killed"],["ቀተሉ","they (m.) killed"],["ቀተላ","they (f.) killed"]]},
 {id:"u12", name:"Imperfect Tense", g:"ትንቢት ግሥ", color:"#c98a06", art:"apostle",
  tip:"<p>The imperfect (present/future) uses prefixes: <span class='gz'>እ-</span> I, <span class='gz'>ት-</span> you / she, <span class='gz'>ይ-</span> he / they, <span class='gz'>ን-</span> we, on the stem <span class='gz'>-ቀትል</span>.</p>",
  items:[["እቀትል","I kill"],["ትቀትል","you (m.) kill; she kills"],["ትቀትሊ","you (f.) kill"],["ይቀትል","he kills"],["ንቀትል","we kill"],["ትቀትሉ","you (m. pl.) kill"],["ይቀትሉ","they (m.) kill"],["ይቀትላ","they (f.) kill"]]},
 {id:"u13", name:"Prepositions", g:"መስተዋድድ", color:"#1f5fa8", art:"baptism",
  tip:"<p><span class='gz'>በ</span> (in, by) and <span class='gz'>ለ</span> (to, for) are prefixes: <span class='gz'>በስመ አብ</span> 'in the name of the Father', <span class='gz'>ስብሐት ለእግዚአብሔር</span> 'glory to God'. <span class='gz'>እም</span> 'from' also often attaches: <span class='gz'>እሙታን</span> 'from the dead'.</p>",
  items:[["ውስተ","into, in"],["ኀበ","to, at, toward"],["እም","from"],["ምስለ","with"],["ዲበ","upon"],["ታሕተ","under"],["ቅድመ","before"],["ድኅረ","after"],["በ","in, by (prefix)"],["ለ","to, for (prefix)"]]},
 {id:"u14", name:"My, Your, His", g:"ዝርዝር", color:"#6d2c91", art:"monk",
  tip:"<p>Possession is a suffix on the noun: <span class='gz'>ቤት</span> house → <span class='gz'>ቤትየ</span> my house, <span class='gz'>ቤቱ</span> his house. The same endings appear in <span class='gz'>ስምከ</span> 'your name' in the Lord's Prayer.</p>",
  items:[["ቤትየ","my house"],["ቤትከ","your (m.) house"],["ቤትኪ","your (f.) house"],["ቤቱ","his house"],["ቤታ","her house"],["ቤትነ","our house"],["ቤትክሙ","your (pl.) house"],["ቤቶሙ","their house"],["ስምከ","your name"],["አቡነ","our father"]]},
 {id:"u15", name:"Plurals", g:"ብዙኅ", color:"#b8102a", art:"michael",
  tip:"<p>Ge'ez has 'broken' plurals that change the inside of the word, like English man → men: <span class='gz'>መልአክ</span> → <span class='gz'>መላእክት</span>. Others add <b>-āt</b> or <b>-ān</b>.</p>",
  items:[["ነገሥት","kings"],["መላእክት","angels"],["አብያት","houses"],["ሐዋርያት","apostles"],["ካህናት","priests"],["ነቢያት","prophets"],["ሰማዕታት","martyrs"],["መጻሕፍት","books"],["ቃላት","words"],["አዕይንት","eyes"]]},
 {id:"u16", name:"Church & Worship", g:"ቤተ ክርስቲያን", color:"#0b5e40", art:"mary",
  tip:"<p>An Ethiopian church has three concentric parts: the outer ring <span class='gz'>ቅኔ ማኅሌት</span> where cantors sing, the <span class='gz'>ቅድስት</span> where communicants stand, and the inner <span class='gz'>መቅደስ</span> holding the tabot.</p>",
  items:[["ቤተ ክርስቲያን","church"],["መቅደስ","sanctuary"],["ታቦት","tabot (altar tablet)"],["ቅዳሴ","liturgy, Mass"],["ቍርባን","offering; Eucharist"],["ዕጣን","incense"],["ማኅሌት","night hymnody"],["ከበሮ","drum"],["ጸናጽል","sistrum"],["መቍሚያ","prayer staff"],["ዲያቆን","deacon"],["ጳጳስ","bishop"],["ምሥጢር","mystery, sacrament"],["መጽሐፍ","book"]]},
 {id:"u17", name:"Liturgical Phrases", g:"ቃለ ቅዳሴ", color:"#c98a06", art:"trinity",
  items:[["በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ","In the name of the Father and the Son and the Holy Spirit, one God"],["ክርስቶስ ተንሥአ እሙታን","Christ is risen from the dead"],["ስብሐት ለእግዚአብሔር","Glory to God"],["ሰላም ለኪ ማርያም","Peace to you, Mary"],["እግዚኦ ተሣሃለነ","Lord, have mercy on us"],["ቅዱስ ቅዱስ ቅዱስ እግዚአብሔር ጸባኦት","Holy, holy, holy, Lord of hosts"],["እግዚአብሔር ምስለ ኵልክሙ","The Lord be with you all"],["ምስለ መንፈስከ","And with your spirit"],["ተንሥኡ ለጸሎት","Arise for prayer"],["ሰላም ለኵልክሙ","Peace to you all"]]},
 {id:"u18", name:"Scripture", g:"መጽሐፍ ቅዱስ", color:"#1f5fa8", art:"nativity",
  tip:"<p>The Ge'ez Bible was translated from Greek between roughly the 5th and 7th centuries. The Garima Gospels from Tigray are among the oldest illuminated Christian books in existence.</p>",
  items:[["ቀዳሚ ገብረ እግዚአብሔር ሰማየ ወምድረ","In the beginning God made heaven and earth (Gen 1:1)"],["ቀዳሚሁ ቃል ውእቱ","In the beginning was the Word (John 1:1)"],["እግዚአብሔር ይሬዕየኒ ወአልቦ ዘየኀጥአኒ","The Lord shepherds me and I shall lack nothing (Ps 22/23:1)"],["ብፁዕ ብእሲ ዘኢሖረ በምክረ ረሲዓን","Blessed is the man who did not walk in the counsel of the wicked (Ps 1:1)"]]}
];

// Feast-themed vocabulary sets
D.themes = {
  mary:   {items:[["ማርያም","Mary"],["ድንግል","virgin"],["ወላዲተ አምላክ","Mother (bearer) of God"],["ጽዮን","Zion"],["ታቦት","ark, tabot"],["ሰላም ለኪ","peace to you (f.)"],["ምሕረት","mercy"],["ኪዳን","covenant"]], phrase:["ሰላም ለኪ ማርያም","Peace to you, Mary"]},
  michael:{items:[["ሚካኤል","Michael"],["መልአክ","angel"],["መላእክት","angels"],["ሊቀ መላእክት","archangel (chief of angels)"],["ኀይል","power"],["ሰማይ","heaven"]], phrase:["ቅዱስ ቅዱስ ቅዱስ እግዚአብሔር ጸባኦት","Holy, holy, holy, Lord of hosts"]},
  gabriel:{items:[["ገብርኤል","Gabriel"],["መልአክ","angel"],["ብሥራት","good news, annunciation"],["ድንግል","virgin"],["ሰላም","peace"],["እሳት","fire"]], phrase:["ሰላም ለኪ ማርያም","Peace to you, Mary"]},
  trinity:{items:[["ሥላሴ","Trinity"],["አብ","Father"],["ወልድ","Son"],["መንፈስ ቅዱስ","Holy Spirit"],["አሐዱ","one"],["አምላክ","God"]], phrase:["በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ","In the name of the Father, Son and Holy Spirit, one God"]},
  saviour:{items:[["መድኃኔ ዓለም","Saviour of the world"],["መስቀል","cross"],["ዓለም","world"],["ሞት","death"],["ሕይወት","life"],["ኀጢአት","sin"],["ደም","blood"]], phrase:["እግዚኦ ተሣሃለነ","Lord, have mercy on us"]},
  emmanuel:{items:[["አማኑኤል","Emmanuel"],["ተወልደ","he was born"],["ወልድ","Son"],["ሥጋ","flesh"],["ቃል","word"]], phrase:["ስብሐት ለእግዚአብሔር","Glory to God"]},
  martyr: {items:[["ሰማዕት","martyr"],["ሰማዕታት","martyrs"],["ሃይማኖት","faith"],["ኀይል","power"],["ጽድቅ","righteousness"],["መስቀል","cross"]], phrase:["ስብሐት ለእግዚአብሔር","Glory to God"]},
  monk:   {items:[["መነኮስ","monk"],["ጸሎት","prayer"],["ጾም","fast"],["ገዳም","monastery"],["ደብር","mountain, monastery"],["ቅዱስ","holy"]], phrase:["እግዚኦ ተሣሃለነ","Lord, have mercy on us"]},
  apostle:{items:[["ሐዋርያ","apostle"],["ሐዋርያት","apostles"],["ወንጌል","gospel"],["ጸሐፈ","he wrote"],["ቃል","word"],["ሰበከ","he preached"]], phrase:["ስብሐት ለእግዚአብሔር","Glory to God"]},
  nativity:{items:[["ልደት","birth, nativity"],["ተወልደ","he was born"],["ቤተ ልሔም","Bethlehem"],["ኖላዊ","shepherd"],["ኮከብ","star"],["ሕፃን","child"]], phrase:["ስብሐት ለእግዚአብሔር","Glory to God"]},
  baptism:{items:[["ጥምቀት","baptism"],["ዮርዳኖስ","Jordan"],["ማይ","water"],["ዮሐንስ","John"],["መንፈስ ቅዱስ","Holy Spirit"],["ታቦት","tabot"]], phrase:["በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ","In the name of the Father, Son and Holy Spirit, one God"]},
  cross:  {items:[["መስቀል","cross"],["ብርሃን","light"],["እሳት","fire"],["ደመራ","Demera (bonfire)"],["ሕይወት","life"]], phrase:["እግዚኦ ተሣሃለነ","Lord, have mercy on us"]},
  pascha: {items:[["ትንሣኤ","resurrection"],["ተንሥአ","he rose"],["ሙታን","the dead"],["ሞት","death"],["ሕይወት","life"],["ፋሲካ","Pascha, Easter"]], phrase:["ክርስቶስ ተንሥአ እሙታን","Christ is risen from the dead"]},
  fast:   {items:[["ጾም","fast"],["ጸሎት","prayer"],["ምሕረት","mercy"],["ንስሓ","repentance"],["ኀጢአት","sin"]], phrase:["እግዚኦ ተሣሃለነ","Lord, have mercy on us"]},
  general:{items:[["ሰላም","peace"],["ፍቅር","love"],["ሃይማኖት","faith"],["ጸሎት","prayer"],["ቅዱስ","holy"]], phrase:["ስብሐት ለእግዚአብሔር","Glory to God"]}
};

D.months = ["መስከረም","ጥቅምት","ኅዳር","ታኅሣሥ","ጥር","የካቲት","መጋቢት","ሚያዝያ","ግንቦት","ሰኔ","ሐምሌ","ነሐሴ","ጳጉሜን"];
D.monthsEn = ["Meskerem","Tikimt","Hidar","Tahsas","Tir","Yekatit","Megabit","Miyazya","Ginbot","Sene","Hamle","Nehase","Pagume"];
D.weekdays = ["እኁድ","ሰኑይ","ሠሉስ","ረቡዕ","ሐሙስ","ዓርብ","ቀዳሚት"];
D.evangelists = [["ዘመነ ዮሐንስ","Year of John"],["ዘመነ ማቴዎስ","Year of Matthew"],["ዘመነ ማርቆስ","Year of Mark"],["ዘመነ ሉቃስ","Year of Luke"]]; // index = E.C. year % 4
D.letterNames = {"ሀ":"ሆይ","ለ":"ላዊ","ሐ":"ሐውት","መ":"ማይ","ሠ":"ሠውት","ረ":"ርእስ","ሰ":"ሳት","ቀ":"ቃፍ","በ":"ቤት","ተ":"ታው","ኀ":"ኀርም","ነ":"ነሐስ","አ":"አልፍ","ከ":"ካፍ","ወ":"ዋዌ","ዐ":"ዐይን","ዘ":"ዘይ","የ":"የመን","ደ":"ድንት","ገ":"ገምል","ጠ":"ጠይት","ጰ":"ጰይት","ጸ":"ጸደይ","ፀ":"ፀጳ","ፈ":"አፍ","ፐ":"ፐሳ"};
