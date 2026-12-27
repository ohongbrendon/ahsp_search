/* Foto contoh per jenis bahan untuk tab Harga. Fotonya di folder gambar/, dari Wikimedia Commons (berlisensi bebas).
   Pencipta dan lisensi tiap foto ada di gambar/sumber.js; keduanya harus ikut bila foto dibagikan.
   Menambah jenis: taruh gambar/<id>.jpg, isi sumbernya di gambar/sumber.js, lalu tambah satu baris di JENIS. */
(function () {
  "use strict";

  // [id foto, nama jenis, pola nama barang, pola kelompok (opsional, dua-duanya harus cocok)]. Yang pertama cocok dipakai,
  // jadi yang khusus ditulis di atas yang umum. Nama yang meragukan sengaja dibiarkan tanpa foto.
  var JENIS = [
    // listrik
    ["kabel-nyfgby", "Kabel tanah berperisai", /\bnyfgby|\bnyfgbx|\bnyrgby|\bnyfby|\bnyrgbx/i],
    ["cable-tray", "Rak kabel (cable tray)", /kabel tray|cable tray|kabel ladder|cable ladder|\btray (horizontal|vertikal)|kabel leader/i],
    ["utp", "Kabel data UTP", /\butp\b|\bcat ?[56]e?\b/i],
    ["kabel-twisted", "Kabel udara pilin (twisted)", /kabel.*(twis|nfa2x|lvtc)|\bnfa ?2x/i],
    ["isolasi", "Isolasi listrik", /isolasi (kabel|listrik|tape|brocco)|isolasi ban/i],
    ["kabel-bc", "Kabel tembaga telanjang (BC)", /^(kabel )?bcc?\b|\bbare copper/i],
    ["kabel-nym", "Kabel NYM", /\bnym\b/i],
    ["kabel", "Kabel listrik", /^(kabel )?(nya|nyy|nyaf|nyyhy|nymhy|nyhy|nyz)\b|^kabel (listrik|power|\d)/i],
    ["mccb", "Pemutus sirkuit MCCB", /\bmccb\b/i],
    ["mcb", "Pemutus sirkuit MCB", /^mcb (?!box)|^mcb$/i],
    ["kontaktor", "Kontaktor magnet", /^(magnet(ic)? )?(contactor|kontaktor)/i],
    ["kwh-meter", "Meter listrik (kWh)", /^(kwh|kilo ?watt)[ -]?(hour )?meter/i],
    ["trafo", "Trafo distribusi", /^tra(f|ff|ns)o(rmator)?\b.*(kva|distribusi)/i],
    ["panel-listrik", "Panel listrik", /^(box panel|panel (power|kontrol|listrik|penerangan|lampu|lvmdp|sdp|mdp|distribusi)|control panel|box app)/i],
    ["stop-kontak", "Stop kontak", /^stop ?kontak/i],
    ["saklar", "Saklar", /^(saklar|grid switch)/i],
    ["balast", "Balast lampu", /^bal+ast\b(?!.*(batu|kricak))/i, /listrik|balast/i],
    ["fotosel", "Fotosel lampu jalan", /^(foto|photo) ?(cell|sel)/i],
    ["fitting-lampu", "Fitting lampu", /^(fitting (e ?\d|lampu|plafon|gantung)|vitting|dudukan lampu pijar)|^fitting$/i],
    ["solar-cell", "Panel surya", /^(solar ?(cell|panel|module?)|panel surya|modul surya|photovoltaic)/i],
    ["lampu-jalan", "Lampu jalan LED", /^(armatur\w* .*(pju|jalan|lengkap|opera|smart)|.*street ?light|lampu (pju|jalan|penerangan jalan)|luminer|lampu led (pju|jalan))/i],
    ["lampu-sodium", "Lampu sodium", /^lampu (sodium|son|hps)|^son-?t/i],
    ["lampu-sorot", "Lampu sorot", /^(lampu sorot|flood ?light|lampu flood)/i],
    ["downlight", "Lampu downlight", /down ?light/i],
    ["lampu-tl", "Lampu TL", /^(lampu )?(tl|tled)\b|^lampu neon/i],
    ["lampu-sl", "Lampu hemat energi (SL)", /^lampu sl\b|^lampu (hemat|esensial|pl\b)/i],
    ["lampu-pijar", "Lampu pijar", /^lampu pijar/i],
    ["lampu-led", "Lampu LED", /^lampu (led|bohlam led|bulb)|^bohlam led/i],
    ["tiang-lampu", "Tiang lampu jalan", /^tiang (okt|oct|pju|lampu|bulat|dekoratif)/i],
    ["tiang-listrik", "Tiang beton listrik", /^tiang (beton|listrik)/i],
    ["baterai", "Batu baterai", /^(batu )?bater(ai|y|e)\b.*(aa|ukuran|alkaline|kecil|besar|sedang)|^batu bater/i],
    ["accu", "Aki", /^(accu|aki)\b(?! zuur)/i],
    ["penangkal", "Penangkal petir", /^(air terminal|penangkal petir)/i],
    ["grounding", "Batang pembumian", /^(ground(ing)? rod|besi grounding)/i],
    ["smoke-detector", "Detektor asap", /smoke det/i],
    // pemadam, tata udara
    ["sprinkler", "Kepala sprinkler", /^(head )?sprin[gk]+ler/i],
    ["apar", "Alat pemadam api (APAR)", /^(refill )?(apar\b|tabung pemadam)|^refill (powder|co2)/i],
    ["hydrant", "Hidran", /^((pillar|box|fire) )?h[iy]drant/i],
    ["exhaust-fan", "Kipas buang (exhaust fan)", /^ex[h]?aust fan/i],
    ["grille", "Kisi udara (grille)", /(exhaust|intake|supply|return|air).*(grill|diffuser)|^gril+e/i],
    ["ducting", "Saluran udara BJLS", /^(bjls|ducting)/i],
    // sambungan, katup, saniter
    ["water-meter", "Meter air", /^water ?meter|^meter air/i],
    ["pressure-gauge", "Pengukur tekanan", /^pres+ure gau?ge/i],
    ["butterfly-valve", "Katup kupu-kupu", /butterfly valve/i],
    ["globe-valve", "Katup globe", /globe valve/i],
    ["check-valve", "Katup searah (check valve)", /check valve/i],
    ["foot-valve", "Klep kaki pompa (foot valve)", /foot valve/i],
    ["ball-valve", "Katup bola", /ball valve/i],
    ["gate-valve", "Katup gate", /gate valve/i],
    ["strainer", "Saringan pipa (strainer)", /^(y[ -]?)?strainer/i],
    ["flexible-joint", "Sambungan lentur karet", /^(flexible|rubber|expansion) joint(?!.*jembatan)/i],
    ["flange", "Flensa pipa", /^((loose|blind|weld\w*|steel) )?flange?s?\b(?!.*(socket|spigot|pvc|pe \d))/i],
    ["klem-pipa", "Klem pipa", /^klem (pipa|pralon)/i],
    ["elbow-pvc", "Siku pipa PVC (elbow, knee)", /pvc.*\b(elbow|knee|bend)\b|\b(elbow|knee|bend)\b.*pvc/i],
    ["tee-pvc", "Tee pipa PVC", /pvc.*\btee\b|\btee\b.*pvc/i],
    ["fitting-pvc", "Sambungan pipa PVC", /(fitting.*pvc|pvc.*(socket|soket|cap|dop|reduc|nipple|valve socket|faucet|clean ?out|plug|branch|increaser)|(socket|soket|dop|cap|reducer|sok|sock|valve socket|clean ?out)\b.*pvc)/i],
    ["pipa-ppr", "Pipa PPR dan sambungannya", /\bpp-?r\b/i],
    ["fitting-galvanis", "Sambungan pipa galvanis", /^(tee|knee|elbow|socket|soket|double nep+le|double nipple|water ?mur|union|bend|reducer|cap|dop|vlok sok|plug)\b.*\b(gi|gip|galv\w*)\b/i],
    ["pipa-hdpe", "Pipa HDPE", /^pipa (hdpe|pe\b)/i],
    ["pipa-tembaga", "Pipa tembaga", /^pipa (tembaga|copper)/i],
    ["pipa-dci", "Pipa besi ductile", /^pipa (dci|ductile|ci\b)/i],
    ["conduit", "Pipa conduit listrik", /^(pipa|flexible) conduit|^conduit/i],
    ["buis", "Pipa dan buis beton", /^(pipa beton|buis beton|gorong|buis)/i],
    ["buis", "Pipa dan buis beton", /^(1\/2 )?dia \d+ panj/i, /buis/i],
    ["pipa-pvc", "Pipa PVC", /^(pipa (pvc|paralon|pralon|upvc|limbah|air limbah)|paralon |pvc (kelas|sni|pipe))/i],
    ["pipa-galvanis", "Pipa galvanis", /^pipa (galv|gip|gi\b|gl\b|bs\b|medium)/i],
    ["pipa-baja", "Pipa baja", /^pipa (baja|besi|black|hitam)/i],
    ["selang", "Selang lentur", /^selang flek?x?s?ibel/i],
    ["closet-jongkok", "Kloset jongkok", /(kloset|closet).*jongkok/i],
    ["closet-duduk", "Kloset duduk", /(kloset|closet).*(duduk|monoblo[ck])/i],
    ["urinal", "Urinal", /^(urinal|urinoir)/i],
    ["wastafel", "Wastafel", /^(wastafel|washtafel|wash basin)/i],
    ["bak-cuci", "Bak cuci piring", /^(bak cuci(?!.*teraso)|kitchen ?z?s?ink|kitchen zinc)/i],
    ["bathtub", "Bak rendam", /^bath ?tub/i],
    ["shower", "Shower", /^(head )?shower/i],
    ["roof-drain", "Roof drain", /^roof ?drain/i],
    ["floor-drain", "Saringan lantai (floor drain)", /^floor drain/i],
    ["kran", "Kran air", /^(kran|keran|stop ?kran)\b/i],
    ["tangki-air", "Tangki air", /^(tangki (air|toren|fiber|plastik)|toren|water tank)/i],
    ["septic-tank", "Tangki septik", /^(sep[t]?ic ?tank|biotec|bio ?tech)/i],
    ["pompa", "Pompa air", /^(pompa air|submersible pump)/i],
    // pintu, jendela, kaca
    ["rolling-door", "Pintu gulung", /^rol+ing door/i],
    ["door-closer", "Penutup pintu otomatis", /^door closer/i],
    ["engsel", "Engsel", /^engsel/i],
    ["grendel", "Grendel", /^(grendel|slot pintu)/i],
    ["kunci", "Kunci pintu", /^kunci (tanam|silinder|pintu|slaag|slag)/i],
    ["handle", "Gagang pintu", /^(handle|handel|tarikan) (pintu|door)/i],
    ["pintu-pvc", "Pintu PVC", /^pintu.*(u?pvc)/i],
    ["pintu-besi", "Pintu besi", /^pintu(?!.*(sorong|air|folding)).*\b(besi|baja|plat|steel)\b/i],
    ["pintu-kayu", "Pintu kayu", /^(pintu (kayu|panil|panel|teakwood|dobel teak|double teak)|daun pintu)/i],
    ["nako", "Kaca nako", /\b(nako|naco)\b(?!.*\()/i, /kaca|bangunan/i],
    ["cermin", "Kaca cermin", /^(kaca )?cermin/i],
    ["kaca-tempered", "Kaca tempered", /^(kaca )?tempered/i, /kaca|bangunan|^$/i],
    ["kaca-buram", "Kaca buram / kaca es", /^(kaca (buram|es|sandblast)|es \d)/i, /kaca|bangunan|^$/i],
    ["kaca-patri", "Kaca patri", /^(kaca )?patri/i, /kaca|bangunan|^$/i],
    ["kaca", "Kaca lembaran", /^(kaca (polos|bening|tebal|rayben|\d|mati)|(polos|ray ?bend?) \d)/i, /^kaca$|bangunan|^$/i],
    ["acp", "Panel komposit aluminium (ACP)", /^acp\b|^al+umin?i?um composit/i],
    ["aluminium-profil", "Profil aluminium", /^(profil|kusen|list) al+um/i],
    ["kusen", "Kusen kayu", /^kusen (kayu|pintu)/i],
    // besi dan logam
    ["wiremesh", "Wiremesh", /^wire ?mesh|^jaring kawat baja/i],
    ["baja-ringan", "Rangka baja ringan", /^(baja ringan|(kaso|reng) baja ringan|rangka.*baja ringan|ringan [\d.,]+$)/i],
    ["besi-ulir", "Besi beton ulir", /^(besi beton (\d+ )?(ulir|sirip)|baja tulangan u.*ulir|besi ulir|baja tulangan (sirip|ulir)|tulangan u.*ulir|ulir \(?d|baja tulangan$)/i],
    ["besi-polos", "Besi beton polos", /^(besi beton( polos)?\b(?!.*(ulir|sirip))|baja tulangan polos|tulangan u.*polos|polos (diameter|u))/i],
    ["wf", "Baja profil WF / H-beam", /^(besi (baja )?wf|baja wf|wf \d|h[- ]?beam|besi baja wf|besi h\b|i[- ]?wf|baja profil$)/i],
    ["hollow", "Besi hollow", /^(besi )?(hollow|holo)\b(?!.*(wpc|alumin))/i],
    ["hollow", "Besi hollow", /^\d+x\d+ cm tbl/i, /hollow/i],
    ["siku", "Besi siku", /^(besi (baja profil )?siku|baja l\b|siku \d)/i],
    ["cnp", "Baja kanal", /^(besi kanal|besi (cnp|unp)|baja (cnp|unp|kanal)|cnp|unp)\b/i],
    ["strip", "Besi strip", /^((besi|baja|plat|pelat) strip)/i],
    ["seng-pelat", "Pelat seng / galvanis", /^(seng (plat|pelat)|plat seng|pelat seng)/i],
    ["plat-baja", "Pelat baja", /^(plat|pelat|besi) (plat |pelat )?(baja|besi|\(0)|^besi (plat|pelat)/i],
    ["kawat-duri", "Kawat duri", /^kawat duri/i],
    ["bronjong", "Bronjong", /bron?jong/i],
    ["kawat-harmonika", "Kawat harmonika", /^kawat harmonika/i],
    ["kawat-las", "Kawat las (elektroda)", /^(kawat las|las elektroda|elektroda(?! ekg))/i],
    ["kawat-kasa", "Kawat kasa", /^kawat (kas+a|nyamuk|ayam|ram)/i],
    ["kawat-bendrat", "Kawat bendrat", /^kawat (bendrat|beton|tali beton|ikat)/i],
    ["paku-payung", "Paku payung / paku seng", /^paku (payung|seng|asbes)/i],
    ["rivet", "Paku rivet", /^(paku )?(rivet|ripet|keling)(?!.*kabel)/i],
    ["sekrup-gypsum", "Sekrup gypsum", /^(paku |se?krup )gypsum/i],
    ["sekrup", "Sekrup", /^((paku )?se?krup|self drilling)/i],
    ["paku-jalan", "Paku jalan / mata kucing", /^(paku jalan|mata kucing|road stud)/i],
    ["paku", "Paku", /^paku( biasa| kayu| beton| tripleks?| usuk| reng)?($| \d|,? ukuran)|^\d[\d ,]*(s\/d [\d ,]+ ?cm|$)|^5 lokal/i, /paku|bangunan|^$/i],
    ["angkur", "Angkur dan dynabolt", /dynabolt|dinabolt|\bangkur baut|wedge anchor/i],
    ["anchor-bolt", "Baut angkur", /^(anchor bolt|besi ang[ck][ue]r|ang[ck][ue]r)/i],
    ["baut", "Baut dan mur", /^(baut|mur baut|mur dan baut)/i],
    // semen, beton, batu
    ["beton-ready", "Beton siap pakai", /^(ready ?mix|beton ready|material beton k|beton k ?-?\d)/i],
    ["semen", "Semen", /^(semen (portland|pc|abu|putih|instan|pcc|\d|\()|portland cement|semen$|pc \d* ?kg|pc$|\d+ kg \( ?pc)/i],
    ["kapur", "Kapur", /^kapur\b(?!.*(barus|tulis|besi))/i],
    ["bentonit", "Bentonit", /^bentonit/i],
    ["u-ditch", "Saluran beton U-ditch", /^(u ?-? ?ditch|saluran u)/i],
    ["box-culvert", "Gorong-gorong kotak (box culvert)", /^box culvert/i],
    ["kanstin", "Kanstin", /^kan?n?ste?ei?n/i],
    ["paving", "Paving block", /^paving/i],
    ["rooster", "Rooster / bata angin", /rooster/i],
    ["bata-ringan", "Bata ringan (hebel)", /^bata (beton )?ringan|^hebel/i],
    ["batako", "Batako", /^(batako|bata ko|conblock)/i],
    ["bata-merah", "Bata merah", /^bata (merah|bakar|ekspos)/i],
    ["batu-kali", "Batu kali", /^batu (kali|bulat|sungai)(?!.*(pecah|tempel|belah))/i],
    ["batu-belah", "Batu belah", /^batu (belah|gunung|kali belah)/i],
    ["batu-pecah", "Batu pecah / split", /^(batu (kali )?pecah|split|agregat (kasar|pecah|kelas|pokok|pengunci)|material (lpa|agregat)|batu split|pecah mesin)/i],
    ["kerikil", "Kerikil", /^(batu )?kerikil|^koral/i],
    ["pasir", "Pasir", /^pasir (beton|pasang|urug|uruk|cor|halus|kasar|teras|cimalaka|galunggung)|^pasir$/i],
    ["andesit", "Batu andesit", /^(batu )?andesit/i],
    ["batu-alam", "Batu alam tempel", /^batu (alam|tempel|templek|candi|paras|hias)/i],
    ["batu-gurinda", "Batu gerinda", /^(batu|mata) g[ue]rinda/i],
    ["aspal-cair", "Aspal cair / aspal emulsi", /^(aspal (cair|emulsi|curah|drum|minyak|keras|pen)|tack coat|prime coat|emulsi (crs|css)?)/i, /aspal|bangunan|^$/i],
    ["aspal", "Campuran aspal panas", /^(material (hotmix|laston|aspal|atb)|laston|hot ?mix|aspal hot)/i],
    ["tiang-pancang", "Tiang pancang beton", /^tiang pancang(?!.*baja)/i],
    ["barrier", "Pembatas jalan beton", /^(concrete barrier|barrier beton|movable concrete)/i],
    ["elastomer", "Bantalan elastomer jembatan", /elastomer/i],
    ["geotextile", "Geotekstil", /^geote[kx]s?til/i],
    ["geomembrane", "Geomembran", /^(?!lem).*geomembran/i],
    ["waterstop", "Waterstop", /water ?stop/i],
    ["manhole", "Tutup manhole", /(tutup|cover).*man ?hole|^man ?hole cover/i],
    // kayu
    ["bekisting", "Kayu bekisting", /^(kayu )?(acuan|bekisting|bekesting)/i],
    ["triplek", "Triplek / multiplek", /^(triple[kx]s?|multiple[kx]s?|plywood|kayu lapis)\b|^tebal \d+ ?mm|^t\w* ?\d+ mm uk/i, /triplek|multiplek|kayu|bangunan|^$/i],
    ["teakwood", "Teakwood", /^teak ?wood/i],
    ["dolken", "Kayu dolken", /^(kayu )?dolken/i],
    ["kaso", "Kaso dan reng kayu", /^((kayu|balok) )?(kaso|kaso-kaso|usuk)\b(?!.*baja)|^(kayu |papan )?reng\b(?!.*(baja|bambu|roof))|^kaso-kaso/i, /kayu|bangunan|^$/i],
    ["kayu-papan", "Papan kayu", /^(kayu papan|papan kayu|papan (borneo|kamper|jati|meranti|albasia|sengon|suren))/i],
    ["kayu-balok", "Balok kayu", /^(balok|kayu (balok|kelas|jati|kamper|meranti|borneo|terentang))/i, /kayu|bangunan|^$/i],
    ["anyaman-bambu", "Anyaman bambu / bilik", /^(anyaman bambu|bilik|gedek)/i],
    ["bambu", "Bambu", /^bambu/i, /^(?!.*tanaman)/i],
    // atap, plafon, dinding
    ["spandek", "Atap metal gelombang (spandek)", /^((atap )?(spande[ck]|zincalum)|atap alumunium gelombang)/i],
    ["genteng-aspal", "Genteng aspal", /^(genteng aspal|atap aspal|asphalt shingle)(?!.*(onduli|onduvi))/i],
    ["genteng-metal", "Genteng metal", /^(genteng|atap) metal/i],
    ["nok", "Nok / bubungan genteng", /^(nok|bubung\w*) (genteng(?! (metal|aspal))|palentong|plentong|morando|keramik)/i],
    ["genteng", "Genteng tanah liat", /^genteng (palentong|plentong|morando|tanah|kodok|biasa|jatiwangi|keramik|press)/i],
    ["asbes", "Atap serat semen gelombang (asbes)", /^(atap )?asbes gelombang|^gelombang uk/i],
    ["asbes", "Atap serat semen gelombang (asbes)", /^serat semen gel/i],
    ["seng", "Seng gelombang", /^(atap )?seng gelombang/i],
    ["sirap", "Atap sirap", /sirap/i],
    ["polycarbonate", "Polikarbonat", /^(atap )?poly ?carbon/i],
    ["fiberglass-atap", "Atap fiberglass tembus cahaya", /^atap (fib\w*glass|plastik)/i],
    ["aluminium-foil", "Aluminium foil peredam panas", /^al+um\w* foil/i],
    ["rockwool", "Rockwool", /rock ?wool/i],
    ["glasswool", "Glasswool", /glass ?wool/i],
    ["rangka-plafon", "Rangka plafon metal", /^rangka (metal|plafon|hollow)/i],
    ["plafon-pvc", "Plafon PVC", /pl?afond? u?pvc|u?pvc plafon/i],
    ["akustik", "Panel plafon akustik", /^(plafond? )?akustik/i, /^(?!.*(suara|studio))/i],
    ["list-profil", "List profil plafon", /^(list (profil|plafond?|gypsum)|lis (profil|gypsum))/i],
    ["gypsum", "Papan gypsum", /^(papan )?(gypsum|gipsum)( board)?\b(?!.*(compound|tape))/i],
    ["grc", "Papan semen serat (GRC)", /^(papan )?(grc|serat semen|kalsiboard|calsiboard|kalsi ?board|kalsi board)(?!.*gel)/i],
    ["wallpaper", "Wallpaper", /^wall ?paper/i],
    // lantai
    ["tactile", "Ubin pemandu (tactile)", /tactile|guiding block|difabel/i],
    ["ubin-semen", "Ubin semen", /^ubin (pc|abu|warna|semen|teralux|portland)/i],
    ["teraso", "Ubin teraso", /^ubin teras+o|^teras+o/i],
    ["granit", "Ubin granit (homogeneous tile)", /^(homogen\w+ tile|gran\w+ ?(tile|homogen\w+)|ubin granit|granito)/i],
    ["marmer", "Marmer", /^(ubin )?marmer/i],
    ["vinyl", "Lantai vinyl", /^(lantai )?vinyl/i, /^(?!.*cat)/i],
    ["parket", "Lantai parket", /par(k|qu)et/i],
    ["karpet", "Karpet", /^karpet/i],
    ["keramik-dinding", "Keramik dinding", /^(keramik )?dinding\b/i, /keramik|bangunan|^$/i],
    ["keramik", "Keramik lantai", /^(keramik\b(?!.*dinding)|lantai \d+|uk\. \d+x\d+ ?cm)/i, /keramik|bangunan|^$/i],
    // cat dan perekat
    ["marka", "Marka jalan termoplastik", /thermoplast|cat marka|^marka jalan/i],
    ["cat-anti-karat", "Cat dasar anti karat", /^(cat )?(meni|menie|zink?c?h?romat|zyncromate|anti karat|zinc ?chromate)/i],
    ["cat-tembok", "Cat tembok", /^cat (tembok|plafond?|dinding|penutup (eks|int))/i],
    ["cat-besi", "Cat kaleng (kayu/besi)", /^cat (kayu|besi|minyak|duco|penutup kayu|genteng|antara|dasar)/i],
    ["thinner", "Pengencer cat (thinner)", /^(thin+er|minyak cat)/i],
    ["rol-cat", "Rol cat", /^(rol+|kuas rol+) cat|^kuas rol/i],
    ["kuas", "Kuas cat", /^kuas/i],
    ["amplas", "Amplas", /^am(p|m)?e?las/i],
    ["dempul", "Dempul", /^(dempul|wood filler|plamir|plamur)/i],
    ["lem-kayu", "Lem kayu", /^lem (kayu|putih|fox|rajawali)/i],
    ["sealant", "Sealant", /^(silicon\w* )?seal[ae]nt/i],
    ["waterproofing", "Lapisan kedap air", /^(membran|waterproof\w*).*(bakar|membran|bitumen)|^waterproof/i],
    // jalan
    ["traffic-light", "Lampu lalu lintas", /^(traffic light$|lampu (lalu lintas|traffic))/i],
    ["traffic-cone", "Kerucut lalu lintas", /^traffic cone/i],
    ["delineator", "Delineator", /delineator/i],
    ["guardrail", "Pagar pengaman jalan", /guard ?rail/i],
    ["rambu", "Rambu lalu lintas", /^rambu\b/i],
    // bahan bakar, gas
    ["elpiji", "Tabung gas elpiji", /elpiji|\blpg\b/i],
    ["oksigen", "Tabung gas oksigen", /^(isi|gas|oksigen|oxygen|tabung).*(oksigen|oxygen)|^(oksigen|oxygen)/i, /^(?!.*(bahan kimia (cair|padat|lain)))/i],
    ["oli", "Oli mesin", /^(oli\b|minyak pelumas)/i],
    ["gemuk", "Gemuk pelumas", /^(stempet|gemuk|grease(?! trap))/i],
    ["bbm", "Bahan bakar minyak", /^(bensin|solar(?! ?(cell|panel|mod|power))|biosolar|pertamax|pertalite|premium$|bio ?solar|dexlite)/i],
    // bahan kimia laboratorium
    ["reagen", "Bahan kimia laboratorium", /^(reagen|standar solution|volumetric standar|buffer ph|crm)|\d ?(gram|ml|liter|l)$/i, /bahan kimia (cair|padat)/i],
    // tanah dan tanaman
    ["pupuk", "Pupuk butiran", /^pupuk (anorganik|npk|urea|kcl|tsp|sp|za)/i],
    ["kompos", "Kompos / pupuk organik", /^(kompos|pupuk (organik|kandang|kompos))/i],
    ["tanah", "Tanah subur", /^tanah (subur|humus|urug|uruk|merah)/i],
    ["rumput", "Rumput", /^(gebalan |lempengan |bibit )?rumput/i],
    ["benih-jagung", "Benih jagung", /^benih jagung/i],
    ["benih-padi", "Benih padi", /^benih padi/i],
    ["tabebuya", "Pohon tabebuya", /tabebu[yi]a/i],
    ["ketapang", "Pohon ketapang", /ketapang/i],
    ["pucuk-merah", "Pucuk merah", /pucuk merah/i],
    ["bougenville", "Bugenvil", /bou?gen?v|bugenv/i],
    ["kamboja", "Kamboja", /kamboja/i],
    ["palem", "Palem", /^palm|^palem/i],
    ["cemara", "Cemara", /^(pohon )?cemara/i],
    ["beringin", "Beringin", /beringin/i]
  ];

  var FOTO = window.GAMBAR_SUMBER || {};

  function cari(nama, kelompok) {
    for (var i = 0; i < JENIS.length; i++) {
      var j = JENIS[i];
      if (j[2].test(nama) && (!j[3] || j[3].test(kelompok || ""))) return FOTO[j[0]] ? { id: j[0], jenis: j[1], foto: FOTO[j[0]] } : null;
    }
    return null;
  }

  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function berkas(id) { return "gambar/" + id + ".jpg"; }
  function tautCari(nama) {
    return "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(nama.replace(/\+ material.*$|dan aksesoris.*$/i, "").trim());
  }

  // Isi kolom Gambar: foto contoh (klik untuk memperbesar), atau tautan pencarian foto bila jenisnya belum ada
  function sel(p) {
    if (p.cat !== "bahan") return '<td class="gb"></td>';
    var g = cari(p.name, p.group);
    if (!g) {
      return '<td class="gb"><a class="gbcari" href="' + esc(tautCari(p.name)) + '" target="_blank" rel="noopener noreferrer" title="Belum ada foto contoh. Cari di Google Gambar (perlu internet)">Cari foto</a></td>';
    }
    return '<td class="gb"><button type="button" class="gbtn" data-gambar="' + esc(g.id) + '" data-jenis="' + esc(g.jenis) + '" data-nama="' + esc(p.name) + '" title="Perbesar foto contoh: ' + esc(g.jenis) + '">' +
      '<img loading="lazy" width="64" height="64" src="' + esc(berkas(g.id)) + '" alt="Contoh: ' + esc(g.jenis) + '"></button></td>';
  }

  var dlg = null;
  function buka(id, jenis, nama) {
    var f = FOTO[id];
    if (!f) return;
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.className = "gbdlg";
      dlg.addEventListener("click", function (ev) { if (ev.target === dlg || ev.target.closest("[data-tutup]")) dlg.close(); });
      document.body.appendChild(dlg);
    }
    dlg.innerHTML = '<div class="gbisi"><img src="' + esc(berkas(id)) + '" alt="Contoh: ' + esc(jenis) + '">' +
      '<b>' + esc(jenis) + '</b><div>' + esc(nama) + '</div>' +
      '<div class="src">Foto contoh jenis bahannya. Merek, ukuran, dan warna barang sebenarnya bisa berbeda.</div>' +
      '<div class="src">Foto: ' + esc(f[0] || "tanpa nama") + ', <a href="' + esc(f[2]) + '" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, lisensi ' + esc(f[1]) + ' (diperkecil)</div>' +
      '<div class="gbaksi"><a class="btn" href="' + esc(tautCari(nama)) + '" target="_blank" rel="noopener noreferrer">Cari foto barang ini</a>' +
      '<button class="btn" type="button" data-tutup="1">Tutup</button></div></div>';
    dlg.showModal();
  }

  window.AHSPGambar = { cari: cari, sel: sel, buka: buka, JENIS: JENIS };
})();
