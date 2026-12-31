// Barbossa ERP - müşterinin seçebildikleri: sitemizdeki Tasarla sayfasının renkleri, ahşapları, kumaşları ve teklif sayfasının opsiyonları (fiyatsız)
// Tasarla sayfasına yeni kumaş ya da ahşap eklenince bu dosya site verisinden yeniden üretilir.
export const GOVDE = [['9016','Beyaz','#F1F2F0'],['5011','Çelik Mavi','#1A2B3C'],['7016','Antrasit Gri','#383E42'],['pb','Parlak Piano Black','#0A0A0A'],['5013','Kobalt Mavi','#193153'],['5003','Safir Mavi','#1F3855'],['5024','Pastel Mavi','#6093AC'],['5018','Turkuaz Mavi','#048B8C'],['6034','Pastel Turkuaz','#7AADAC'],['6019','Pastel Yeşil','#B9CEAC'],['1005','Bal Sarısı','#CB8F00'],['3003','Yakut Kırmızısı','#861A22']]; // kod, ad, renk
export const TEAK = [['cl','Klasik Kahverengi'],['lg','Açık Gri'],['gr','Gri'],['dg','Koyu Gri']];
export const ZEMIN = [['Z-01','Siyah Çizgili Tik'],['Z-02','Krem Çizgili Koyu Kiraz'],['Z-03','Siyah Çizgili Alman Meşe'],['Z-04','Siyah Çizgili Kül Meşe']];
export const TEZGAH = [['black','Siyah'],['5145','Beyaz Calacatta']];
export const RENK_AILESI = {beyaz:'Beyaz ve krem',bej:'Bej ve kahve',gri:'Gri',siyah:'Antrasit ve siyah',mavi:'Mavi',yesil:'Yeşil',sari:'Sarı',kirmizi:'Kırmızı ve turuncu',mor:'Mor ve pembe'};
export const TON = {a:'Açık',o:'Orta',k:'Koyu',g:'Gri'};
// GLM kodu | ad | ton | aramada tanınan öteki adı
export const AHSAP = `4597|Tik|o|teak
4396|Coco Bolo|a|
4514|Bambu|o|bamboo
4525|Indian Shesman|o|
4628|Africa Chestnut|k|kestane
4638|Kalahari|a|
4663|Sonoma Oak|a|meşe
4626|Australia Chestnut|o|kestane
4665||o|oak meşe
3244|Kestane|o|chestnut
maun|Maun|k|mahogany
4615||a|
4601|Marmara Maple|a|akçaağaç
4624|Asia Chestnut|a|kestane
4643|White Birch|a|huş beyaz
4634|Lagos|a|
4631|Daphne|a|
4637|Sahra|a|
4625|America Chestnut|a|kestane
4613|Sherwood|a|
4522|White Pine|a|çam beyaz
4543|Alba|a|
4208|White Oak|a|meşe beyaz
4681|Tropea|a|
4574|Grey Indian Shesham|a|gri
4609|Light Lennox Oak|a|meşe açık
4206|Akçaağaç|a|maple
4436|İKR Apple|a|elma
4659|Saratoga White|a|beyaz
4679|Montenegro|a|
24659||a|
4377|T.C.O Light Oak|a|meşe açık
4611|Textile|a|
4655|Manhattan|a|
4583|Soft Swisselm|a|karaağaç
4644|Brown Birch|a|huş kahve
4693|Village Oak|a|meşe
4690|Puccini Eiche|a|meşe oak
4603|Fineline Maple|a|akçaağaç
4662|Saratoga Cream|a|krem
4607|Twiglight Oak|a|meşe açık
4650|Vanilla Peanut|a|
4537|Kalungi|a|
4570|Colorado Oak|a|meşe
4646|Como|o|
4236|Siam Teak|o|tik
4664|Santana Oak|o|meşe
24392||o|
4509|Rustic Light Oak|o|meşe açık
4622|Iceland Oak 2|o|meşe
4565|Swiss Elm|o|karaağaç
4618|Virginia|o|
4392|Mustard Bubinga|o|
4598|Real Oak|o|meşe
4610|Dark Lennox Oak|o|meşe koyu
4694|Elegancia|o|
4633|Siena|o|
4612|Sun Beech|o|kayın
4635|Orkinos|o|
4620|Melange|o|
4596|Hut Oak|o|meşe
4696|Rovere Icon – 1|o|meşe oak
4456|İKR Oak|o|meşe
4482|Yapı Kredi Meşe|o|kızıl kırmızı oak
4692|Patinato Oak|o|meşe
4649|Vanilla Raspbery|o|
4630|Victoria|o|
4666|Vinterio Meşe|o|oak
4606|Chinchila Oak|o|meşe
4617|Nevada|o|
4691|Tiberino|o|
4629|Lavinya|o|
4212|Truva|o|
4397|Indian Teak|o|tik
4680|Canyon Palace Oak|o|meşe
4395|Real Teak|o|tik
4600|Sulawesi Teak|o|tik
4546|Pinus Alpi|o|çam pine
24534||o|
7532|Granite Rose|o|
24532||o|
4614|Maracaibo|o|
4273|Walnut Daniela|o|ceviz
4675|Maryland Oak|o|meşe
4274|Novacento|o|
4584|Brown Swisselm|o|karaağaç kahve
4654|Brown Walnut|o|ceviz kahve
4698|Lovis|o|
24657||o|
24279||o|
4585|Chocolate Swisselm|o|karaağaç
4695|Leander|o|
4510|Rustik Dark Oak|o|meşe koyu
24389||o|
4479|Amati|o|
9662|Canyon Walnut|o|ceviz
4657|Saratoga Brown|o|kahve
24292||o|
4653|Cream Walnut|o|ceviz krem
4389|Brown Bubinga|o|kahve
4632|Kestina|o|
4394|Rio Pelesenk|o|palisander rosewood gül
4605|Golden Oak|o|meşe
4279|Koleksiyon Teak|o|tik
4590|Isparta Ceviz|o|walnut
24533|Novacento|o|
24390||k|
4292|Palisander|k|pelesenk gül rosewood
4673|Siboney|k|
24530||k|
4390|Red Bubinga|k|kızıl kırmızı
4547|Sativa Alpi|k|
4428|Smoked Pine|k|çam
4588|Zeytin (Kelebek)|k|olive zeytin
4271|Walnut Wasari|k|ceviz
4627|Europe Chestnut|k|kestane
4652|Walnut|k|ceviz
4512|Anatolian Ceviz|k|walnut
4241|Koyu Ahşap|k|dark
4641|Taklamakan|k|
4619|Montana|k|
4484|Yeni Orion Ceviz|k|walnut
4544|Nigra|k|
4623|Outdoor Pine|k|çam
24391||k|
24658||k|
4399||k|
4685|Angelo|k|
4391|Cacao Bubinga|k|
4658|Saratoga Black|k|siyah
4636|Albatros|k|
4548|Coffee Alpi|k|
24241||k|
4642|Santhia|k|
4255|Dark Sevilla Olive|k|zeytin koyu
24248||k|
4378|T.C.O Dark Oak|k|meşe koyu
24290||k|
4290|Ebony|k|abanoz
4671|Köstence|k|
4621|Iceland Oak 1|g|meşe
4608|Gleam Oak|g|meşe
4648|Vanilla Cream|g|krem
4523|Patina Pine|g|çam
4604|Redden Wood|g|kızıl kırmızı
4672|Tibero|g|
4645|Grey Birch|g|huş gri
4699|Fedara|g|
4651|Vanilla Blues|g|
24535||g|
4677|Magma|g|
4521|Grey Pine|g|çam gri
24531||g|
4647|Bergamo|g|
4697|Rovere Icon – 2|g|meşe oak
4266|Tanganica|g|
4656|Chicago|g|`.split('\n').map((x) => x.split('|'));
// numara | ad | kod | renk ailesi | k: kumaş, v: vinil
export const KUMAS = `50965-36|Raffaello|50965/36|beyaz|k
pro-680|Beyaz|Morbern Prodigy PRO-680|beyaz|v
52079-2|Da Vinci|52079/2|beyaz|k
50963-7|Donatello|50963/7|beyaz|k
52079-1|Da Vinci|52079/1|beyaz|k
50964-12|Michelangelo|50964/12|beyaz|k
50964-11|Michelangelo|50964/11|beyaz|k
50965-1|Raffaello|50965/1|beyaz|k
50963-8|Donatello|50963/8|bej|k
52079-23|Da Vinci|52079/23|bej|k
50965-2|Raffaello|50965/2|bej|k
52079-34|Da Vinci|52079/34|bej|k
52079-30|Da Vinci|52079/30|bej|k
50964-22|Michelangelo|50964/22|bej|k
50965-9|Raffaello|50965/9|bej|k
pro-683|Krem|Morbern Prodigy PRO-683|bej|v
50963-16|Donatello|50963/16|bej|k
pro-687|Taba|Morbern Prodigy PRO-687|bej|v
52079-42|Da Vinci|52079/42|bej|k
50965-7|Raffaello|50965/7|bej|k
pro-695|Kahverengi|Morbern Prodigy PRO-695|bej|v
50964-13|Michelangelo|50964/13|gri|k
52079-27|Da Vinci|52079/27|gri|k
50963-9|Donatello|50963/9|gri|k
pro-699|Gri|Morbern Prodigy PRO-699|gri|v
50964-14|Michelangelo|50964/14|gri|k
50964-23|Michelangelo|50964/23|gri|k
50965-3|Raffaello|50965/3|gri|k
50963-17|Donatello|50963/17|gri|k
50963-10|Donatello|50963/10|gri|k
50965-10|Raffaello|50965/10|gri|k
52079-4|Da Vinci|52079/4|gri|k
50965-4|Raffaello|50965/4|gri|k
50963-11|Donatello|50963/11|gri|k
50965-5|Raffaello|50965/5|siyah|k
50964-18|Michelangelo|50964/18|siyah|k
50963-12|Donatello|50963/12|siyah|k
50965-8|Raffaello|50965/8|siyah|k
50964-19|Michelangelo|50964/19|siyah|k
50964-15|Michelangelo|50964/15|siyah|k
50964-17|Michelangelo|50964/17|siyah|k
50965-6|Raffaello|50965/6|siyah|k
50965-51|Raffaello|50965/51|siyah|k
52079-6|Da Vinci|52079/6|siyah|k
50964-16|Michelangelo|50964/16|siyah|k
50963-13|Donatello|50963/13|siyah|k
50964-20|Michelangelo|50964/20|siyah|k
50963-14|Donatello|50963/14|siyah|k
50963-6|Donatello|50963/6|siyah|k
pro-679|Siyah|Morbern Prodigy PRO-679|siyah|v
50965-18|Raffaello|50965/18|siyah|k
50965-16|Raffaello|50965/16|siyah|k
50964-7|Michelangelo|50964/7|mavi|k
50963-4|Donatello|50963/4|mavi|k
50964-6|Michelangelo|50964/6|mavi|k
50965-54|Raffaello|50965/54|mavi|k
52079-49|Da Vinci|52079/49|mavi|k
50964-21|Michelangelo|50964/21|mavi|k
50963-15|Donatello|50963/15|mavi|k
52079-53|Da Vinci|52079/53|mavi|k
pro-676|Lacivert|Morbern Prodigy PRO-676|mavi|v
50963-3|Donatello|50963/3|yesil|k
50964-4|Michelangelo|50964/4|yesil|k
pro-697|Yeşil|Morbern Prodigy PRO-697|yesil|v
50964-5|Michelangelo|50964/5|yesil|k
52079-47|Da Vinci|52079/47|yesil|k
sbd-146|Sarı|Morbern Seabrook SBD-146|sari|v
50964-3|Michelangelo|50964/3|sari|k
50963-2|Donatello|50963/2|sari|k
52079-35|Da Vinci|52079/35|sari|k
50964-2|Michelangelo|50964/2|kirmizi|k
50964-1|Michelangelo|50964/1|kirmizi|k
50963-1|Donatello|50963/1|kirmizi|k
52079-19|Da Vinci|52079/19|kirmizi|k
pro-693|Kırmızı|Morbern Prodigy PRO-693|kirmizi|v
52079-15|Da Vinci|52079/15|kirmizi|k
50965-13|Raffaello|50965/13|kirmizi|k
50964-10|Michelangelo|50964/10|mor|k
50964-8|Michelangelo|50964/8|mor|k
50964-9|Michelangelo|50964/9|mor|k`.split('\n').map((x) => x.split('|'));
// RAL Classic: dört haneli kod ve ekran karşılığı
export const RAL = new Map('1000CDBA88 1001D0B084 1002D2AA6D 1003F9A800 1004E49E00 1005CB8F00 1006E29000 1007E88C00 1011AF804F 1012DDAF27 1013E3D9C6 1014DDC49A 1015E6D2B5 1016F1DD38 1017F6A950 1018FACA30 1019A48F7A 1020A08F65 1021F6B600 1023F7B500 1024BA8F4C 1026FFFF00 1027A77F0E 1028FF9B00 1032E2A300 1033F99A1C 1034EB9C52 1035908370 103680643F 1037F09200 2000DD7907 2001BE4E20 2002C63927 2003FA842B 2004E75B12 2005FF2300 2007FFA421 2008F3752C 2009E15501 2010D4652F 2011EC7C25 2012DB6A50 2013954527 2017FA4402 3000AB2524 3001A02128 3002A1232B 3003861A22 3004701F29 30055E2028 3007402225 3009703731 30117E292C 3012CB8D73 30139C322E 3014D47479 3015E1A6AD 3016AC4034 3017D3545F 3018D14152 3020C1121C 3022D56D56 3024F70000 3026FF0000 3027B42041 3028E72512 3031AC323B 3032711521 3033B24C43 40018A5A83 4002933D50 4003D15B8F 4004691639 400583639D 4006992572 40074A203B 4008904684 4009A38995 4010C63678 40118773A1 40126B6880 5000384C70 50011F4764 50022B2C7C 50031F3855 50041D1F2A 5005154889 500741678D 5008313C48 50092E5978 501013447C 50111A2B3C 50123481B8 5013193153 50146C7C98 50152874B2 50170E518D 5018048B8C 50191A5784 50200B4151 502107737A 50222F2A5A 50234D668E 50246093AC 5025296478 5026102C54 6000327662 600128713E 6002276235 60034B573E 60040E4243 60050F4336 600640433B 6007283424 600835382E 600926392F 60103E753B 601168825B 601231403D 6013797C5A 6014444337 60153D403A 6016026A52 6017468641 601848A43F 6019B9CEAC 6020354733 602186A47C 60223E3C32 6024008754 602553753C 6026005D52 602781C0BB 60282D5546 6029007243 60320F8558 6033478A84 60347AADAC 60351B542C 6036005D4C 603725E712 603800F700 70007E8B92 70018F999F 7002817F68 70037A7B6D 70049EA0A1 70056B716F 7006756F61 7008746643 70095B6259 7010575D57 7011555D61 7012596163 7013555548 701551565C 7016383E42 70212E3234 70224B4D46 7023818479 7024474A50 7026374447 7030939388 70315D6970 7032B9B9A8 7033818979 7034939176 7035CBD0CC 70369A9697 70377C7F7E 7038B4B8B0 70396B695F 70409DA3A6 70428F9695 70434E5451 7044BDBDB2 704591969A 704682898E 7047CFD0CF 7048888175 8000887142 80019C6B30 80027B5141 800380542F 80048F4E35 80076F4A2F 80086F4F28 80115A3A29 8012673831 801449392D 8015633A34 80164C2F26 801744322D 80193F3A3A 8022211F20 8023A65E2F 802479553C 8025755C49 80284E3B2B 8029773C27 9001EFEBDC 9002DDDED4 9003F4F8F4 90042E3032 90050A0A0D 9006A5A8A6 90078F8F8C 9010F7F9EF 9011292C2F 9012FFFDE6 9016F1F2F0 90172A2D2F 9018CFD3CD 90229C9C9C 90237E8182'.split(' ').map((x) => [x.slice(0, 4), '#' + x.slice(4)]));
// Tasarla sayfasındaki fotoğrafların katman yerleri: [sol, üst, en, boy] yüzde
export const KATMAN = {side:{teak:[2.7083,52.037,88.125,27.1296],uph:[15.3125,47.6852,69.0625,20.7407]},top:{teak:[9.8958,15.3704,81.3542,68.3333],uph:[69.375,31.7593,17.9167,34.0741]},aft:{teak:[17.5,39.0741,58.2812,51.7593],floor:[50.0521,47.1296,18.3854,10.5556],uph:[47.0833,37.4074,25.2604,32.7778],wood:[48.3854,37.037,20.1042,12.963]},salon:{floor:[0.75,76.5698,57.5625,23.4302],uph:[0,38.5192,92.125,61.4808],wood:[9.625,0,53.0625,99.2502],glass:[16.9375,33.2709,23.5,42.8304]},galley:{floor:[23.1524,66.63,16.9746,33.37],counter:[44.6305,41.1894,55.3695,52.533],uph:[0,51.7621,12.4711,37.3348],wood:[0,0,100,100],glass:[11.2009,8.1498,51.5589,86.5639]},cabin:{wood:[0,0,100,100]},bath:{wood:[0,0,100,100]},'a8-cockpit':{teak:[16.276,41.2963,55.0781,58.7037],uph:[27.0833,39.8148,72.9167,60.1852],wood:[0,97.4074,26.6927,2.5926]},'a8-interior':{teak:[44.6615,60.6808,48.5026,39.3192],counter:[24.7396,43.0751,20.8984,21.4789],uph:[0,30.0469,72.2656,69.9531],wood:[24.8698,37.9108,54.9479,62.0892]},'a8-galley':{teak:[0,76.1068,100,23.8932],counter:[0,43.8151,90.2778,14.0625],wood:[0,44.987,89.1204,55.013]},'a8-helm':{teak:[0,61.1979,100,38.8021],uph:[27.5463,32.6823,17.9398,7.5521],wood:[2.4306,47.526,71.412,46.5495]},'a8-bath':{teak:[13.3464,68.3099,55.9245,31.6901],counter:[3.776,24.912,94.8568,23.2394],wood:[0,0,100,100]}};
