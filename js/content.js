// Feasts, saints, texts, media, history. ev = evidence: "T" church tradition, "H" historical/scholarly, "S" scripture.

// Monthly commemorations (day of every Ethiopian month). Days not listed are unverified and left blank on purpose.
D.monthly = {
  5:{g:"ጴጥሮስ ወጳውሎስ · ገብረ መንፈስ ቅዱስ",en:"Peter & Paul; Abune Gebre Menfes Qidus",t:"monk",saint:"gmq"},
  7:{g:"ሥላሴ",en:"Holy Trinity",t:"trinity",d:"Monthly feast of the Holy Trinity, recalling Abraham's hospitality to the three visitors at Mamre (Gen 18)."},
  12:{g:"ቅዱስ ሚካኤል",en:"Archangel Michael",t:"michael",saint:"michael"},
  16:{g:"ኪዳነ ምሕረት",en:"Kidane Mihret (Covenant of Mercy)",t:"mary",d:"Marian feast of the covenant of mercy promised to the Theotokos for those who seek her intercession."},
  19:{g:"ቅዱስ ገብርኤል",en:"Archangel Gabriel",t:"gabriel",saint:"gabriel"},
  21:{g:"ቅድስት ማርያም",en:"St Mary",t:"mary",d:"Monthly feast of the Virgin Mary, Theotokos. Churches dedicated to Mary hold special services."},
  23:{g:"ቅዱስ ጊዮርጊስ",en:"St George",t:"martyr",saint:"george"},
  24:{g:"አቡነ ተክለ ሃይማኖት",en:"Abune Tekle Haymanot",t:"monk",saint:"tekle"},
  25:{g:"ቅዱስ መርቆሬዎስ",en:"St Mercurius",t:"martyr",saint:"mercurius"},
  26:{g:"ቅዱስ ቶማስ",en:"St Thomas the Apostle",t:"apostle",d:"Monthly memory of the apostle Thomas, who confessed 'My Lord and my God' (John 20:28)."},
  27:{g:"መድኃኔ ዓለም",en:"Medhane Alem (Saviour of the World)",t:"saviour",d:"Monthly feast of Christ the Saviour, recalling the Crucifixion, which tradition places on Megabit 27."},
  28:{g:"አማኑኤል",en:"Emmanuel",t:"emmanuel",d:"Monthly feast of Christ as Emmanuel, 'God with us' (Isa 7:14; Matt 1:23)."},
  29:{g:"በዓለ ወልድ",en:"Feast of the Son",t:"nativity",d:"Monthly feast of the Son, linked to the Nativity on Tahsas 29."},
  30:{g:"ቅዱስ ማርቆስ",en:"St Mark the Evangelist",t:"apostle",saint:"mark"}
};

// Annual fixed feasts, key "month-day". s = story, r = scripture for the event.
D.annual = {
 "1-1":{g:"ዕንቍጣጣሽ",en:"Enkutatash: New Year & St John the Baptist",t:"baptism",major:1,
  s:"The Ethiopian year begins on Meskerem 1, after the rainy season, when the highlands turn yellow with Meskel daisies (Adey Abeba). Church: the feast of John the Baptist (Kidus Yohannes), forerunner of Christ, and the start of a new evangelist year. Popular tradition links the name ('gift of jewels') to the chiefs who welcomed the Queen of Sheba home with jewels.",r:"Luke 1:57–80; Matt 3:1–12",ev:"T"},
 "1-16":{g:"ደመራ",en:"Demera: eve of Meskel",t:"cross",major:1,
  s:"In the evening a tall pole bundle (demera), topped with a cross and decorated with Meskel daisies, is blessed and set alight. Tradition says Empress Helena (Eleni) was guided to the buried Cross by the smoke of a fire. The direction the burning pole falls is read as an omen for the year.",r:"John 3:14–15; 1 Cor 1:18",ev:"T"},
 "1-17":{g:"መስቀል",en:"Meskel: Finding of the True Cross",t:"cross",major:1,
  s:"Commemorates Helena's finding of the Cross in Jerusalem in the 4th century. Ethiopian tradition holds that a fragment of the True Cross was brought to Ethiopia and rests at Gishen Mariam monastery (Amba Gishen) in Wollo. Meskel was inscribed by UNESCO as Intangible Cultural Heritage in 2013.",r:"Gal 6:14; John 12:32",ev:"H"},
 "3-12":{g:"ኅዳር ሚካኤል",en:"Hidar Michael",t:"michael",major:1,s:"One of the two great annual feasts of the archangel Michael (with Sene 12). Pilgrims crowd Michael churches from the night vigil onward.",r:"Dan 10:13; Rev 12:7–9",ev:"T"},
 "3-21":{g:"ኅዳር ጽዮን",en:"Hidar Tsion: Feast of Zion",t:"mary",major:1,
  s:"Feast of St Mary of Zion. Tens of thousands of pilgrims travel to Aksum, where the Church holds that the Ark of the Covenant is kept in a chapel beside the cathedral of Mary of Zion. Mary is called Zion and Ark because she carried the Word, as the Ark carried the tablets of the Law.",r:"Ps 131/132:8; Rev 11:19–12:1",ev:"T"},
 "4-19":{g:"ታኅሣሥ ገብርኤል",en:"Tahsas Gabriel",t:"gabriel",major:1,
  s:"Annual feast of Gabriel, remembered for delivering the three youths from the fiery furnace (Dan 3). Large pilgrimage to Kulubi Gabriel near Dire Dawa.",r:"Dan 3:19–28; Luke 1:26–38",ev:"T"},
 "5-10":{g:"ከተራ",en:"Ketera: Eve of Timket",t:"baptism",major:1,
  s:"Tabots leave every church wrapped in brocade, carried on priests' heads under fringed umbrellas, and process to a river or pool. Clergy and faithful keep an all-night vigil in tents beside the water.",r:"Matt 3:13–17",ev:"H"},
 "5-11":{g:"ጥምቀት",en:"Timket: Theophany",t:"baptism",major:1,
  s:"The Baptism of Christ in the Jordan, where the Father's voice and the Spirit as a dove revealed the Trinity. At dawn the water is blessed and sprinkled on the crowd; people renew their baptismal vows. Famous at Fasilides' Bath in Gondar and Jan Meda in Addis Ababa. UNESCO inscribed Timket in 2019.",r:"Matt 3:13–17; Mark 1:9–11; John 1:29–34",ev:"H"},
 "5-12":{g:"ቃና ዘገሊላ",en:"Qana of Galilee",t:"baptism",major:1,s:"The wedding at Cana, Christ's first sign: water into wine. The tabots of most churches return home in procession, except Michael's, honoured the same day.",r:"John 2:1–11",ev:"S"},
 "6-16":{g:"ኪዳነ ምሕረት",en:"Kidane Mihret",t:"mary",major:1,s:"The Covenant of Mercy: Ethiopian Marian tradition holds that Christ promised his mother to show mercy to those who call on her intercession.",r:"John 19:25–27",ev:"T"},
 "7-29":{g:"በዓለ ትስብእት",en:"Annunciation (Incarnation)",t:"gabriel",major:1,s:"Gabriel's announcement to Mary and the conception of Christ. Megabit 29 is nine months before the Nativity on Tahsas 29.",r:"Luke 1:26–38",ev:"S"},
 "9-1":{g:"ልደታ ለማርያም",en:"Lideta: Nativity of Mary",t:"mary",major:1,s:"Birth of the Virgin Mary to Joachim (Iyaqem) and Anna (Hanna), known from the 2nd-century Protoevangelium of James.",r:"Ps 44/45:10–17",ev:"T"},
 "10-12":{g:"ሰኔ ሚካኤል",en:"Sene Michael",t:"michael",major:1,s:"Second great annual feast of the archangel Michael.",r:"Jude 9; Rev 12:7",ev:"T"},
 "11-5":{g:"ጴጥሮስ ወጳውሎስ",en:"Sts Peter & Paul",t:"apostle",major:1,s:"Martyrdom of the two chief apostles in Rome under Nero. Ends the Fast of the Apostles.",r:"Matt 16:13–19; 2 Tim 4:6–8",ev:"H"},
 "11-19":{g:"ሐምሌ ገብርኤል",en:"Hamle Gabriel",t:"gabriel",major:1,s:"Gabriel's rescue of the child martyr Qirqos (Cyriacus) and his mother Iyeluta (Julitta) from a boiling cauldron. Second pilgrimage to Kulubi.",r:"Ps 33/34:7",ev:"T"},
 "12-13":{g:"ደብረ ታቦር · ቡሄ",en:"Debre Tabor (Buhe): Transfiguration",t:"trinity",major:1,s:"Christ transfigured on Mount Tabor. Boys go house to house singing 'Hoya hoye' and receive mulmul bread; whips are cracked to recall the voice from the cloud.",r:"Matt 17:1–9",ev:"H"},
 "12-16":{g:"ፍልሰታ ለማርያም",en:"Filseta: Assumption",t:"mary",major:1,s:"Ends the two-week Fast of the Assumption (Nehase 1–15). Tradition says the apostles fasted and prayed and were shown the Virgin's body taken up. Girls' festivals Ashenda and Shadey are held around this time in the north.",r:"Ps 44/45:9; Song 2:10–13",ev:"T"}
};

// Movable feasts, offset in days from Ethiopian Easter (Fasika)
D.movable = [
 {o:-69,g:"ጾመ ነነዌ",en:"Fast of Nineveh",t:"fast",s:"Three-day fast (Mon–Wed) recalling the repentance of Nineveh at Jonah's preaching.",r:"Jonah 3",ev:"S"},
 {o:-55,g:"ዐቢይ ጾም",en:"Great Lent begins (Hudade)",t:"fast",s:"The 55-day Great Fast: no animal products, and no food until mid-afternoon on weekdays. Each Sunday has a name, from Zewerede to Hosanna.",r:"Matt 4:1–11",ev:"H"},
 {o:-28,g:"ደብረ ዘይት",en:"Debre Zeit: Mount of Olives",t:"fast",s:"Mid-Lent Sunday, on Christ's teaching about his Second Coming given on the Mount of Olives.",r:"Matt 24:3–31",ev:"S"},
 {o:-7,g:"ሆሣዕና",en:"Hosanna: Palm Sunday",t:"pascha",s:"Christ's entry into Jerusalem. Palm fronds are blessed and tied as rings and crosses worn on the head and finger.",r:"Matt 21:1–17",ev:"S"},
 {o:-2,g:"ስቅለት",en:"Siklet: Good Friday",t:"saviour",s:"The Crucifixion. Long services with repeated prostrations (sigdet) and the reading of the Passion.",r:"John 19",ev:"S"},
 {o:0,g:"ትንሣኤ · ፋሲካ",en:"Fasika: Resurrection",t:"pascha",major:1,s:"After the Saturday-night vigil the faithful proclaim the Resurrection and break the 55-day fast after midnight. Greeting: ክርስቶስ ተንሥአ እሙታን. Reply: በዐቢይ ኀይል ወሥልጣን.",r:"Matt 28; John 20",ev:"S"},
 {o:39,g:"ዕርገት",en:"Ascension",t:"pascha",major:1,s:"Christ ascends into heaven on the 40th day.",r:"Acts 1:1–11",ev:"S"},
 {o:49,g:"በዓለ ጰራቅሊጦስ",en:"Pentecost (Paraclete)",t:"trinity",major:1,s:"Descent of the Holy Spirit on the 50th day. The Fast of the Apostles begins the next day.",r:"Acts 2",ev:"S"}
];

D.saints = {
 michael:{n:"Archangel Michael",g:"ሊቀ መላእክት ሚካኤል",t:"michael",b:"Named in Daniel, Jude and Revelation as the leader of the heavenly host against the dragon. The EOTC venerates him as the protector of the faithful and the angel who guided Israel. His monthly feast (12th) is one of the most attended.",ev:"S"},
 gabriel:{n:"Archangel Gabriel",g:"ሊቀ መላእክት ገብርኤል",t:"gabriel",b:"The messenger to Daniel, Zechariah and Mary (Luke 1). Ethiopian tradition credits him with rescuing the three youths from the furnace (Tahsas 19) and Qirqos and Iyeluta (Hamle 19).",ev:"S"},
 george:{n:"St George",g:"ቅዱስ ጊዮርጊስ",t:"martyr",b:"A soldier from Cappadocia martyred around 303 under Diocletian. The dragon story is a later medieval addition. Patron of Ethiopia: tradition says Emperor Menelik II carried the tabot of St George to the battle of Adwa (1896). Bete Giyorgis at Lalibela, carved in the shape of a cross, is dedicated to him.",ev:"H"},
 tekle:{n:"Abune Tekle Haymanot",g:"አቡነ ተክለ ሃይማኖት",t:"monk",b:"Born in Shewa in the 13th century. Founded the monastery of Debre Libanos, the most influential monastic house of Ethiopia, and is credited with a role in the Solomonic restoration of 1270. Icons show him with wings and one leg: tradition says he prayed standing until a leg withered.",ev:"H"},
 gmq:{n:"Abune Gebre Menfes Qidus",g:"አቡነ ገብረ መንፈስ ቅዱስ",t:"monk",b:"A desert ascetic who, according to his Life, came from Egypt and lived on Mount Zuqualla among lions and leopards, wearing only his hair. Shown in icons surrounded by wild animals. Monthly memory on the 5th.",ev:"T"},
 mercurius:{n:"St Mercurius",g:"ቅዱስ መርቆሬዎስ",t:"martyr",b:"A Roman officer martyred in the 3rd century. In Coptic tradition called Abu Sayfayn, 'he of the two swords'.",ev:"T"},
 mark:{n:"St Mark the Evangelist",g:"ቅዱስ ማርቆስ",t:"apostle",b:"Author of the second Gospel and, by tradition, founder of the Church of Alexandria. Ethiopia received its bishops from Alexandria from the 4th century until 1959.",ev:"H"},
 yared:{n:"St Yared",g:"ቅዱስ ያሬድ",t:"apostle",b:"6th-century Aksumite priest who, by tradition, composed the whole cycle of Ethiopian church chant (zema) in three modes: Ge'ez, Ezel and Araray. Collected in the Deggwa hymnary. Legend says he learned perseverance watching a caterpillar climb a tree after failing six times.",ev:"T"},
 frumentius:{n:"Abba Selama (Frumentius)",g:"አባ ሰላማ ከሣቴ ብርሃን",t:"cross",b:"A Syrian Christian shipwrecked as a boy and brought to the Aksumite court. He was consecrated bishop by Athanasius of Alexandria and evangelised the court of King Ezana in the 4th century. Called Kesate Birhan, 'Revealer of Light'.",ev:"H"},
 aregawi:{n:"Abune Aregawi",g:"አቡነ አረጋዊ",t:"monk",b:"One of the Nine Saints, monks from the Roman and Syrian east who came in the late 5th century. Founded Debre Damo, a cliff-top monastery reached only by a leather rope.",ev:"H"},
 lalibela:{n:"King Lalibela",g:"ቅዱስ ላሊበላ",t:"martyr",b:"Zagwe king (c. late 12th – early 13th century) to whom tradition credits the rock-hewn churches of Lalibela, conceived as a New Jerusalem. Scholars debate whether the complex was built in several phases over centuries.",ev:"H"}
};

D.texts = [
 {id:"lp", g:"አቡነ ዘበሰማያት", en:"The Lord's Prayer", src:"Matt 6:9–13", lines:[
  ["አቡነ ዘበሰማያት","Our Father who is in heaven,"],["ይትቀደስ ስምከ","hallowed be your name."],["ትምጻእ መንግሥትከ","Your kingdom come."],["ወይኩን ፈቃድከ","And your will be done,"],["በከመ በሰማይ ከማሁ በምድር","as in heaven, so on earth."],["ሲሳየነ ዘለለ ዕለትነ ሀበነ ዮም","Give us today our bread for each day."],["ኅድግ ለነ አበሳነ ወጌጋየነ","Forgive us our trespasses and our faults,"],["ከመ ንሕነኒ ንኅድግ ለዘአበሰ ለነ","as we also forgive those who trespass against us."],["ወኢታብአነ እግዚኦ ውስተ መንሱት","And lead us not, Lord, into temptation,"],["አላ አድኅነነ ወባልሐነ እምኵሉ እኩይ","but save us and deliver us from all evil."]]},
 {id:"tr", g:"በስመ አብ", en:"The Trinitarian invocation", src:"Opening of EOTC prayers and books", lines:[["በስመ አብ","In the name of the Father"],["ወወልድ","and the Son"],["ወመንፈስ ቅዱስ","and the Holy Spirit,"],["አሐዱ አምላክ","one God."]]},
 {id:"pa", g:"ክርስቶስ ተንሥአ", en:"Paschal proclamation", src:"Sung from Easter to Pentecost", lines:[["ክርስቶስ ተንሥአ እሙታን","Christ is risen from the dead"],["በዐቢይ ኀይል ወሥልጣን","with great power and authority"],["አሰሮ ለሰይጣን","he bound Satan"],["አግዐዞ ለአዳም","he set Adam free"],["ሰላም እምይእዜሰ ኮነ ፍሥሐ ወሰላም","Peace: from now on there is joy and peace."]]},
 {id:"dl", g:"እግዚአብሔር ምስለ ኵልክሙ", en:"Liturgical dialogue", src:"Anaphora", lines:[["እግዚአብሔር ምስለ ኵልክሙ","Priest: The Lord be with you all."],["ምስለ መንፈስከ","People: And with your spirit."],["ተንሥኡ ለጸሎት","Deacon: Arise for prayer."],["እግዚኦ ተሣሃለነ","People: Lord, have mercy on us."],["ሰላም ለኵልክሙ","Priest: Peace to you all."]]},
 {id:"gen", g:"ኦሪት ዘፍጥረት", en:"Genesis 1:1, 1:3", src:"Gen 1:1, 3", lines:[["ቀዳሚ ገብረ እግዚአብሔር ሰማየ ወምድረ","In the beginning God made heaven and earth."],["ወይቤ እግዚአብሔር ለይኩን ብርሃን ወኮነ ብርሃን","And God said, Let there be light; and there was light."]]},
 {id:"jn", g:"ወንጌል ዘዮሐንስ", en:"John 1:1", src:"John 1:1", lines:[["ቀዳሚሁ ቃል ውእቱ","In the beginning was the Word,"],["ወውእቱ ቃል ኀበ እግዚአብሔር ውእቱ","and the Word was with God,"],["ወእግዚአብሔር ውእቱ ቃል","and the Word was God."]]},
 {id:"ho", g:"ቅዱስ ቅዱስ ቅዱስ", en:"The Sanctus", src:"Isa 6:3", lines:[["ቅዱስ ቅዱስ ቅዱስ","Holy, holy, holy"],["እግዚአብሔር ጸባኦት","Lord of hosts."]]}
];

// Watch & listen: search links (opens YouTube), so nothing breaks if a single video is removed
D.media = [
 {t:"Zema: the chant of St Yared", d:"Hear the three modes and the drum and sistrum.", q:"Ethiopian Orthodox zema chant Yared", art:"apostle"},
 {t:"Timket at Fasilides' Bath, Gondar", d:"Tabots, umbrellas and the blessing of the water.", q:"Timket Gondar Fasilides bath", art:"baptism"},
 {t:"Meskel Demera in Addis Ababa", d:"The bonfire on Meskel Square.", q:"Meskel Demera Addis Ababa Meskel Square", art:"cross"},
 {t:"Genna at Lalibela", d:"Pilgrims and night chant at the rock churches.", q:"Genna Lalibela pilgrimage Christmas", art:"martyr"},
 {t:"Hidar Tsion in Aksum", d:"Pilgrimage to St Mary of Zion.", q:"Hidar Tsion Aksum pilgrimage", art:"mary"},
 {t:"Reading Ge'ez aloud", d:"Fidel pronunciation as read in church.", q:"Geez alphabet fidel pronunciation lesson", art:"general"},
 {t:"The Kidase (Divine Liturgy)", d:"The Ethiopian liturgy in Ge'ez.", q:"Ethiopian Orthodox Kidase Geez liturgy", art:"trinity"},
 {t:"Debre Damo monastery", d:"The cliff-top monastery of Abune Aregawi.", q:"Debre Damo monastery rope climb", art:"monk"}
];

D.timeline = [
 [330,"Conversion of King Ezana; Frumentius consecrated first bishop by Athanasius","H"],
 [480,"Nine Saints arrive; Bible translated into Ge'ez (c. 5th–7th c.)","H"],
 [550,"St Yared composes the chant cycle (traditional dating)","T"],
 [600,"Garima Gospels: radiocarbon dates c. 330–650","H"],
 [1200,"Rock churches of Lalibela (traditional date, Zagwe era)","H"],
 [1270,"Solomonic dynasty restored under Yekuno Amlak","H"],
 [1320,"Kebra Nagast compiled","H"],
 [1450,"Council of Debre Metmaq affirms both Sabbaths","H"],
 [1555,"Emperor Galawdewos' Confession of Faith","H"],
 [1622,"Emperor Susenyos accepts Catholicism; civil war; Jesuits expelled in 1630s","H"],
 [1878,"Council of Boru Meda settles the Christology dispute","H"],
 [1959,"Autocephaly: first Ethiopian Patriarch, Abuna Basilios","H"],
 [1979,"Patriarch Tewophilos killed by the Derg","H"]
];
