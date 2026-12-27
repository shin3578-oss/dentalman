// 武将の名簿（10家×25人）。全員が実在の人物（data/roster_sources.md で日本語版ウィキペディアの記事を確かめた）
// 1行＝1人：名前|よみ|短い名前|ほんとうの名前|性別|守る位置（/で候補）or SP/RP|型|看板度0-2|見た目|ひとこと|得意わざ|かたより
// 見た目の初期値：body=normal brow=normal eye=normal beard=none hair=mage hc=black head=none crest=none skin=0
const SRC = {
  oda: `
織田信長|おだ のぶなが|信長||m|CF/RF|power|2|brow=sharp eye=sharp beard=mustache hair=sohatsu crest=kuwagata|天下布武じゃ！|slugger,clutch|
柴田勝家|しばた かついえ|勝家||m|1B|power|2|body=big brow=thick beard=full crest=horns|かかれ！かかれ〜！|slugger|power+6
前田利家|まえだ としいえ|利家||m|3B/SS|balance|2|body=thin eye=big crest=blade|やりの又左、参る！|laser|arm+10
明智光秀|あけち みつひで|光秀||m|SS/2B|meet|2|eye=narrow beard=dojo crest=wheel|ときは いまだ！|stubborn|meet+6
丹羽長秀|にわ ながひで|長秀||m|2B/3B/SS|field|1|brow=droop|なんでも こなします|wall|
滝川一益|たきがわ かずます|一益||m|LF/CF|speed|1|body=thin eye=sharp head=hachi|すばやく いくぞ|dash|
佐久間信盛|さくま のぶもり|信盛||m|C|field|1|beard=chin brow=droop|しんがりは まかせよ||
森蘭丸|もり らんまる|蘭丸|森成利|m|2B/SS|speed|1|hair=long eye=big|おまかせください！|firstpitch|
九鬼嘉隆|くき よしたか|嘉隆||m|RF/LF|power|1|body=big beard=mustache head=hachi skin=2|海まで とばすぞ！|slugger|
森可成|もり よしなり|可成||m|C/1B|balance|0|beard=full|せめの三左だ！|guts|
池田恒興|いけだ つねおき|恒興||m|1B/LF|balance|0||いくさは まかせろ||
佐々成政|さっさ なりまさ|成政||m|CF/LF|speed|0|eye=sharp|雪山も こえるぞ|dash|
織田信忠|おだ のぶただ|信忠||m|3B/1B|balance|1|brow=sharp|父上に つづけ！||
河尻秀隆|かわじり ひでたか|秀隆||m|RF/LF|power|0||まっすぐ ふりぬく||
金森長近|かなもり ながちか|長近||m|2B/SS|meet|0||コツコツ あてるよ||
堀秀政|ほり ひでまさ|秀政||m|SP|fast|2|eye=sharp crest=sun|名人久太郎の 一球！|rising,pinch|
蒲生氏郷|がもう うじさと|氏郷||m|SP|fast|2|crest=fan hair=sohatsu|いざ、勝負！|starter|
稲葉一鉄|いなば いってつ|一鉄|稲葉良通|m|SP|stamina|1|beard=full hc=white|がんこ一徹、なげぬく|iron|
細川藤孝|ほそかわ ふじたか|藤孝||m|SP|tech|1|beard=dojo|うたも 野球も 名人|precise|
中川清秀|なかがわ きよひで|清秀||m|SP|fast|0||まだまだ いける！||
高山右近|たかやま うこん|右近||m|RP|tech|1|eye=big crest=star|しずかに なげます|calm|
坂井政尚|さかい まさひさ|政尚||m|RP|fast|0||ここは ふんばる||
塙直政|ばん なおまさ|直政||m|RP|tech|0||ていねいに いこう||
村井貞勝|むらい さだかつ|貞勝||m|RP|tech|0|hc=white|きっちり なげる|precise|
おつやの方|おつやのかた|おつや||f|RP|tech|1|hair=fhime|おしろは まもります|calm|
`,
  toyotomi: `
豊臣秀吉|とよとみ ひでよし|秀吉||m|CF/2B|speed|2|body=small eye=big crest=gourd|でっかく いくで〜！|dash,firstpitch|
加藤清正|かとう きよまさ|清正||m|3B/1B|power|2|body=big beard=full crest=eboshi|とらも こわくない！|slugger|
福島正則|ふくしま まさのり|正則||m|1B|power|1|brow=thick beard=mustache|かかってこい！|guts|
石田三成|いしだ みつなり|三成||m|2B/SS|meet|2|body=thin eye=narrow crest=star|義を つらぬく！|stubborn|meet+6
黒田官兵衛|くろだ かんべえ|官兵衛|黒田孝高|m|C|meet|2|head=zukin beard=chin|さくは ある！|stubborn|
竹中半兵衛|たけなか はんべえ|半兵衛|竹中重治|m|SS/2B|field|1|body=thin eye=narrow|しずかに 勝つ|wall|
大谷吉継|おおたに よしつぐ|吉継||m|LF/1B|meet|1|head=zukinW|友の ために！|clutch|
真田幸村|さなだ ゆきむら|幸村|真田信繁|m|SS/CF|speed|2|crest=rokumon eye=sharp|日本一の つわもの！|clutch,dash|
後藤又兵衛|ごとう またべえ|又兵衛|後藤基次|m|RF/LF|power|1|beard=full|一番のりだ！|slugger|
小西行長|こにし ゆきなが|行長||m|2B/SS|meet|0|crest=cross|うみも 陸も いける||
蜂須賀小六|はちすか ころく|小六|蜂須賀正勝|m|C/1B|balance|0|beard=full|ふるい なかまだ！||
片桐且元|かたぎり かつもと|且元||m|LF/RF|balance|0||がんばります！||
脇坂安治|わきざか やすはる|安治||m|RF/CF|speed|0||はしるぞ！||
加藤嘉明|かとう よしあき|嘉明||m|3B/2B|field|0||しずかに まもる||
増田長盛|ました ながもり|長盛||m|C/1B|field|0||そろばんも とくい||
宇喜多秀家|うきた ひでいえ|秀家||m|SP|fast|2|eye=big crest=sun|わかさで おす！|rising|
島左近|しま さこん|左近|島清興|m|SP|fast|1|beard=mustache eye=sharp|三成に すぎたるもの|pinch|
毛利勝永|もうり かつなが|勝永||m|SP|stamina|1||さいごまで なげる！|iron|
小早川秀秋|こばやかわ ひであき|秀秋||m|SP|tech|0|eye=big|どっちに しよう…||
浅野長政|あさの ながまさ|長政||m|SP|tech|0||ていねいが 一番||
立花誾千代|たちばな ぎんちよ|誾千代||f|RP|fast|1|hair=fpony|女城主の 力を みよ！|pinch|
甲斐姫|かいひめ|甲斐姫||f|RP|fast|1|hair=fbang|姫だって つよいのよ！||
前田玄以|まえだ げんい|玄以||m|RP|tech|0|hair=bozu|おちついて いこう||
長束正家|なつか まさいえ|正家||m|RP|tech|0||けいさん どおり||
仙石秀久|せんごく ひでひさ|秀久||m|RP|fast|0||まけても たちあがる|tough|
`,
  tokugawa: `
徳川家康|とくがわ いえやす|家康||m|1B|balance|2|body=big crest=fern beard=chin|まつのも しょうぶ！|stubborn,clutch|
本多忠勝|ほんだ ただかつ|忠勝||m|SS/3B|field|2|body=big brow=thick crest=antler|かすりきず ひとつ なし！|wall,laser|field+15,arm+15
井伊直政|いい なおまさ|直政||m|3B/RF|power|2|crest=horns eye=sharp|赤ぞなえ、とつげき！|slugger|
榊原康政|さかきばら やすまさ|康政||m|2B|meet|1|brow=sharp|むの こころで 打つ||
酒井忠次|さかい ただつぐ|忠次||m|C|field|1|beard=mustache|えびすくい おどるぞ！||
服部半蔵|はっとり はんぞう|半蔵|服部正成|m|CF/LF|speed|2|head=hachi eye=sharp|しのびの あしで！|dash|speed+10
鳥居元忠|とりい もとただ|元忠||m|LF/1B|balance|0|beard=full hc=white|さいごまで のこる||
大久保忠世|おおくぼ ただよ|忠世||m|RF/LF|power|0||どっしり 打つ||
大久保彦左衛門|おおくぼ ひこざえもん|彦左衛門|大久保忠教|m|1B/LF|meet|0|beard=dojo hc=white|天下の ご意見番じゃ！||
本多正信|ほんだ まさのぶ|正信||m|C/1B|meet|1|eye=narrow|はかりごとは おまかせ|stubborn|
水野勝成|みずの かつなり|勝成||m|RF/CF|power|1|body=big|あばれんぼう 参上！|guts|
渡辺守綱|わたなべ もりつな|守綱||m|SS/2B|field|0||やりの半蔵、まいる||
平岩親吉|ひらいわ ちかよし|親吉||m|2B/3B|field|0||まじめに まもる||
石川数正|いしかわ かずまさ|数正||m|LF/3B|balance|0||いろいろ あるのさ||
結城秀康|ゆうき ひでやす|秀康||m|1B/RF|power|1|body=big brow=thick|ちからくらべだ！|slugger|
徳川秀忠|とくがわ ひでただ|秀忠||m|SP|tech|1||まじめに なげます|precise|
松平信康|まつだいら のぶやす|信康||m|SP|fast|1|eye=sharp|わかき エースだ！|rising|
柳生宗矩|やぎゅう むねのり|宗矩||m|SP|tech|2|eye=narrow hair=sohatsu|けんの みちで なげる|sharp,calm|
奥平信昌|おくだいら のぶまさ|信昌||m|SP|stamina|0||しろは わたさぬ！|iron|
井伊直虎|いい なおとら|直虎||f|SP|tech|2|hair=fpony crest=sun|おんな城主 直虎！|precise,pinch|
本多重次|ほんだ しげつぐ|重次||m|RP|fast|0|beard=full brow=thick|鬼作左の 一球！||
小松姫|こまつひめ|小松姫||f|RP|fast|1|hair=fbang crest=antler|父上ゆずりの 力！|tough|
天海|てんかい|天海||m|RP|tech|1|hair=bozu beard=chin hc=white|なが生きの ひけつ|calm|
大須賀康高|おおすが やすたか|康高||m|RP|stamina|0||まかせて おけ||
鳥居強右衛門|とりい すねえもん|強右衛門||m|RP|fast|0||たすけは くるぞ！|tough|
`,
  takeda: `
武田信玄|たけだ しんげん|信玄|武田晴信|m|1B|power|2|body=big beard=full head=zukin brow=thick|うごかざること 山のごとし|clutch,slugger|
山本勘助|やまもと かんすけ|勘助||m|C|meet|2|eye=patchL beard=dojo|きつつき戦法じゃ！|stubborn|
山県昌景|やまがた まさかげ|昌景||m|CF/LF|speed|2|body=small eye=sharp|赤い 風に なれ！|dash|
馬場信春|ばば のぶはる|信春||m|3B/SS|field|2|beard=mustache|きず ひとつ うけぬ|wall|
高坂昌信|こうさか まさのぶ|昌信|春日虎綱|m|SS/2B|field|1|eye=big|まもりは まかせて||
内藤昌豊|ないとう まさとよ|昌豊||m|2B|meet|1||だまって 打つ||
真田昌幸|さなだ まさゆき|昌幸||m|C/1B|meet|2|eye=narrow beard=mustache crest=rokumon|ひと くせ あるぞ|clutch|
真田幸隆|さなだ ゆきたか|幸隆|真田幸綱|m|LF/1B|balance|0|beard=chin|ちえで 勝つ||
武田勝頼|たけだ かつより|勝頼||m|RF/3B|power|1|brow=thick|父を こえるぞ！|slugger|
武田信繁|たけだ のぶしげ|信繁||m|1B/LF|balance|1||兄上を ささえる||
板垣信方|いたがき のぶかた|信方||m|LF|balance|0|beard=full hc=white|ろうじんの ちえ||
甘利虎泰|あまり とらやす|虎泰||m|3B/1B|power|0||ちからで おす！||
秋山信友|あきやま のぶとも|信友|秋山虎繁|m|CF/RF|speed|0||もう牛の いきおい！||
飯富虎昌|おぶ とらまさ|虎昌||m|RF/LF|power|0||赤ぞなえの はじまり||
原虎胤|はら とらたね|虎胤||m|2B/SS|field|0|beard=full|鬼美濃だ！||
真田信之|さなだ のぶゆき|信之||m|SP|stamina|1||なが生きで いく|iron|
穴山信君|あなやま のぶただ|信君||m|SP|tech|0|hair=bozu|ていねいに いく||
小山田信茂|おやまだ のぶしげ|信茂||m|SP|fast|0||石なげの 名人！||
土屋昌続|つちや まさつぐ|昌続||m|SP|tech|0||きっちり いく||
仁科盛信|にしな もりのぶ|盛信||m|SP|stamina|1|eye=sharp|さいごまで あきらめない|tough|
諸角虎定|もろずみ とらさだ|虎定|室住虎光|m|RP|tech|0|hc=white beard=chin|ここが ふんばりどころ||
木曾義昌|きそ よしまさ|義昌||m|RP|fast|0||山の ちからで！||
武田信廉|たけだ のぶかど|信廉||m|RP|tech|0||えも かくよ||
三枝守友|さいぐさ もりとも|守友|三枝昌貞|m|RP|fast|0||いちばんやりだ！||
曽根昌世|そね まさただ|昌世||m|RP|tech|0||ちえで なげる||
`,
  uesugi: `
直江兼続|なおえ かねつぐ|兼続||m|2B/SS|meet|2|crest=ai|愛の 一字で 打つ！|stubborn,clutch|
前田慶次|まえだ けいじ|慶次|前田利益|m|RF/1B|power|2|hair=long crest=plume body=big|かぶいて いくぜ！|slugger,firstpitch|
柿崎景家|かきざき かげいえ|景家||m|1B|power|2|beard=full brow=thick|越後一の つわもの！|slugger|
宇佐美定満|うさみ さだみつ|定満||m|C|meet|1|hc=white beard=dojo|ぐんしの よみ||
甘粕景持|あまかす かげもち|景持||m|CF/LF|field|1||しんがりは まかせろ|wall|
本庄繁長|ほんじょう しげなが|繁長||m|3B/1B|power|2|eye=sharp|鬼神の ちから！|guts|
斎藤朝信|さいとう とものぶ|朝信||m|2B/3B|balance|0||越後の しょうき||
鬼小島弥太郎|おにこじま やたろう|弥太郎|小島弥太郎|m|LF/RF|power|1|body=big beard=full brow=thick|力じまんだ！|slugger|
山吉豊守|やまよし とよもり|豊守||m|SS/2B|field|0||まじめが いちばん||
色部勝長|いろべ かつなが|勝長||m|C/1B|field|0||どっしり かまえる||
中条藤資|なかじょう ふじすけ|藤資||m|1B/LF|balance|0||ふるつわもの！||
北条高広|きたじょう たかひろ|高広||m|RF/LF|power|0||思いきり いく！||
村上義清|むらかみ よしきよ|義清||m|CF/RF|speed|1|beard=mustache|信玄に 二度 勝った！||
河田長親|かわだ ながちか|長親||m|SS/3B|meet|0||すずしい かおで||
長尾政景|ながお まさかげ|政景||m|LF/1B|balance|0||いっしょに いこう||
上杉謙信|うえすぎ けんしん|謙信||m|SP|fast|2|head=zukinW body=thin eye=sharp|毘の 旗の もとに！|rising,pinch|velo+6
上杉景勝|うえすぎ かげかつ|景勝||m|SP|stamina|1|brow=thick|………（むごん）|iron|
新発田重家|しばた しげいえ|重家||m|SP|fast|0||まけん気で なげる||
千坂景親|ちさか かげちか|景親||m|SP|tech|0||しっかり いく||
安田顕元|やすだ あきもと|顕元||m|SP|tech|0||ていねいに||
上杉景虎|うえすぎ かげとら|景虎||m|RP|fast|1|eye=big hair=long|わかき 力を！||
鮎川盛長|あゆかわ もりなが|盛長||m|RP|tech|0||すいすい なげる||
安田能元|やすだ よしもと|能元||m|RP|stamina|0||まだまだ いけるぞ||
水原親憲|すいばら ちかのり|親憲||m|RP|fast|0||ゆうきを だせ！||
須田満親|すだ みつちか|満親||m|RP|tech|0||しずかに なげる||
`,
  mori: `
吉川元春|きっかわ もとはる|元春||m|3B/1B|power|2|body=big beard=full brow=thick|いくさで まけなし！|slugger,guts|
毛利輝元|もうり てるもと|輝元||m|1B|balance|2|eye=big|おじいさまに つづけ！||
村上武吉|むらかみ たけよし|武吉||m|CF/RF|power|2|head=hachi skin=2 beard=mustache|海の 王者だ！|slugger|
清水宗治|しみず むねはる|宗治||m|SS/2B|field|2||ぜったい あきらめぬ||
安国寺恵瓊|あんこくじ えけい|恵瓊||m|C/1B|meet|1|hair=bozu|よみは あたるよ||
毛利隆元|もうり たかもと|隆元||m|C|field|0||父上の ために||
吉川広家|きっかわ ひろいえ|広家||m|RF/LF|balance|0||家を まもる！||
児玉就忠|こだま なりただ|就忠||m|2B/SS|meet|0||コツコツ いこう||
冷泉元豊|れいぜい もととよ|元豊||m|LF/1B|balance|0|hc=white|おちついて いく||
口羽通良|くちば みちよし|通良||m|2B/3B|field|0||ささえるのが しごと||
宍戸隆家|ししど たかいえ|隆家||m|1B/LF|power|0||えんの したの 力||
熊谷信直|くまがい のぶなお|信直||m|RF/LF|power|1|beard=full|ちからの くまがい！||
桂元澄|かつら もとずみ|元澄||m|LF/CF|speed|0||すばやく まわる||
志道広良|しじ ひろよし|広良||m|C/1B|meet|0|hc=white|長老の ちえ||
乃美宗勝|のみ むねかつ|宗勝||m|CF/LF|speed|1|head=hachi|海を かけるぞ！|dash|
毛利元就|もうり もとなり|元就||m|SP|tech|2|beard=chin hc=white|3本の矢は おれぬ！|precise,calm|
小早川隆景|こばやかわ たかかげ|隆景||m|SP|tech|2|eye=narrow|よく 考えて なげる|sharp,precise|
杉原盛重|すぎはら もりしげ|盛重||m|SP|fast|0||いきおいで いく||
赤川元保|あかがわ もとやす|元保||m|SP|stamina|0||まだ なげられる||
国司元相|くにし もとすけ|元相||m|SP|tech|0||ていねいに いくよ||
穂井田元清|ほいだ もときよ|元清||m|RP|fast|0||兄上たちに つづく||
小早川秀包|こばやかわ ひでかね|秀包||m|RP|fast|1|eye=big|わかさで いく！||
天野隆重|あまの たかしげ|隆重||m|RP|stamina|0||しろを まもる||
桂広繁|かつら ひろしげ|広繁||m|RP|tech|0||ここは まかせて||
末次元康|すえつぐ もとやす|元康||m|RP|tech|0||コースを ねらう||
`,
  date: `
伊達政宗|だて まさむね|政宗||m|SS/CF|power|2|eye=patchR crest=moon brow=sharp|独眼竜、参上！|slugger,clutch|
片倉小十郎|かたくら こじゅうろう|小十郎|片倉景綱|m|C|meet|2|eye=narrow|殿、おまかせを！|stubborn|
伊達成実|だて しげざね|成実||m|3B/LF|power|2|crest=caterpillar body=big|けむしは さがらぬ！|guts|
支倉常長|はせくら つねなが|常長||m|CF/RF|speed|2|hair=sohatsu|海の むこうへ！|dash|
鬼庭綱元|おににわ つなもと|綱元||m|1B|balance|1|beard=chin|しっかり ささえる||
原田宗時|はらだ むねとき|宗時||m|RF/LF|power|0||いけいけ 伊達者！||
留守政景|るす まさかげ|政景||m|2B/SS|field|0||るすは まかせて！||
白石宗実|しろいし むねざね|宗実||m|LF/RF|balance|0||ねばり づよく||
伊達輝宗|だて てるむね|輝宗||m|1B/C|balance|1|beard=mustache hc=white|むすこを たのむ||
後藤信康|ごとう のぶやす|信康||m|LF/CF|speed|0||黄色い 旗で！||
遠藤基信|えんどう もとのぶ|基信||m|C|meet|0||よみきって いる||
屋代景頼|やしろ かげより|景頼||m|SS/2B|field|0||すばやく とる||
石川昭光|いしかわ あきみつ|昭光||m|2B/3B|meet|0||コツコツ 打つ||
亘理元宗|わたり もとむね|元宗||m|3B/1B|power|0||ちからを みせる||
片倉重長|かたくら しげなが|重長||m|RF/CF|power|2|eye=sharp|鬼小十郎だ！|slugger|
鈴木元信|すずき もとのぶ|元信||m|SP|tech|1||きっちり きめる|precise|
大内定綱|おおうち さだつな|定綱||m|SP|fast|0||いきおい まかせ！||
国分盛重|こくぶん もりしげ|盛重||m|SP|stamina|0||なげぬくぞ||
桑折宗長|こおり むねなが|宗長||m|SP|tech|0||しずかに いく||
黒川晴氏|くろかわ はるうじ|晴氏||m|SP|fast|0||まだまだ これから||
義姫|よしひめ|義姫||f|RP|fast|1|hair=fhime|母の 力を みよ！|pinch|
片倉喜多|かたくら きた|喜多||f|RP|tech|1|hair=fbang|おしえた とおりに！|calm|
中島宗求|なかじま むねもと|宗求||m|RP|tech|0||ここは しのぐ||
湯目景康|ゆのめ かげやす|景康||m|RP|fast|0||ずばっと いく||
伊東重信|いとう しげのぶ|重信||m|RP|stamina|0||ねばって なげる||
`,
  shimazu: `
島津義弘|しまづ よしひろ|義弘||m|3B/1B|power|2|body=big beard=full brow=thick crest=sun|鬼島津、参る！|slugger,guts|
島津家久|しまづ いえひさ|家久||m|CF/LF|speed|2|eye=sharp|つりのぶせ、成功！|dash,clutch|
島津豊久|しまづ とよひさ|豊久||m|SS/2B|power|2|eye=big|おじうえを まもる！|clutch|
島津歳久|しまづ としひさ|歳久||m|1B/LF|meet|1|beard=chin|すじは とおす||
新納忠元|にいろ ただもと|忠元||m|C|field|2|beard=full hc=white|鬼武蔵の まもり！|wall|
島津忠恒|しまづ ただつね|忠恒||m|RF/LF|power|0||いっきに いく！||
伊集院忠棟|いじゅういん ただむね|忠棟||m|2B/SS|meet|0||ちえを しぼる||
上井覚兼|うわい かくけん|覚兼||m|C/1B|meet|0||にっきに かくよ||
川上忠智|かわかみ ただとも|忠智||m|LF/RF|balance|0||まえへ まえへ！||
山田有信|やまだ ありのぶ|有信||m|1B/3B|power|0||しろを まもりぬく||
樺山久高|かばやま ひさたか|久高||m|LF/CF|speed|0||海を こえて！||
長寿院盛淳|ちょうじゅいん もりあつ|盛淳||m|2B/SS|field|0|hair=bozu|こころを しずめて||
北郷時久|ほんごう ときひさ|時久||m|RF/1B|power|0||どかんと いくぞ||
入来院重時|いりきいん しげとき|重時||m|SS/3B|field|0||ぜんりょくで まもる||
島津以久|しまづ もちひさ|以久||m|1B/LF|balance|0||一族の ちから！||
島津義久|しまづ よしひさ|義久||m|SP|tech|2|beard=mustache|兄として なげぬく|precise,calm|
鎌田政近|かまた まさちか|政近||m|SP|fast|0||ここ一番だ！||
平田増宗|ひらた ますむね|増宗||m|SP|stamina|0||ねばって いく||
種子島久時|たねがしま ひさとき|久時||m|SP|fast|1|eye=sharp|てっぽうの ような 球！|rising|
本田親貞|ほんだ ちかさだ|親貞||m|SP|tech|0||しっかり きめる||
喜入忠続|きいれ ただつぐ|忠続||m|RP|fast|0||がんばるぞ！||
比志島国貞|ひしじま くにさだ|国貞||m|RP|tech|0||いっぽ ずつ||
伊集院忠真|いじゅういん ただざね|忠真||m|RP|fast|0||まっすぐ 勝負！||
町田久倍|まちだ ひさます|久倍||m|RP|stamina|0||まだ いける！||
島津忠長|しまづ ただなが|忠長||m|RP|tech|0||ていねいに しめる||
`,  hojo: `
北条氏康|ほうじょう うじやす|氏康||m|1B/3B|power|2|beard=full|相模の 獅子、いざ！|slugger,clutch|
北条綱成|ほうじょう つなしげ|綱成||m|SS/3B|power|2|eye=big|勝った 勝った！|guts,clutch|
北条氏繁|ほうじょう うじしげ|氏繁||m|CF/LF|speed|2|hair=wild eye=sharp|黄八幡の いきおい！|dash|
北条氏照|ほうじょう うじてる|氏照||m|LF/RF|power|1||八王子の ちから！||
北条氏邦|ほうじょう うじくに|氏邦||m|2B/SS|meet|1||鉢形から まいる||
北条氏規|ほうじょう うじのり|氏規||m|C/1B|field|1||みんなを まもる|wall|
北条氏直|ほうじょう うじなお|氏直||m|RF/1B|balance|0||さいごまで たたかう||
大道寺政繁|だいどうじ まさしげ|政繁||m|3B/1B|meet|0||ねらって うつ||
松田憲秀|まつだ のりひで|憲秀||m|2B/LF|meet|0||よく かんがえて||
北条綱高|ほうじょう つなたか|綱高||m|LF/CF|speed|0||はしって かつ！||
多目元忠|ため もとただ|元忠||m|C|field|0||しっかり うけるぞ||
富永直勝|とみなが なおかつ|直勝||m|SS/2B|field|0||とんでも とる！||
北条幻庵|ほうじょう げんあん|幻庵||m|1B/3B|meet|1|hair=bozu beard=full hc=white|長生きの ちえじゃ||
成田氏長|なりた うじなが|氏長||m|RF/1B|balance|0||忍城を まもれ||
清水康英|しみず やすひで|康英||m|3B/SS|field|0||下田を まもる||
北条氏政|ほうじょう うじまさ|氏政||m|SP|stamina|2|beard=mustache|しるかけ めしで げんき！|starter,tough|
北条早雲|ほうじょう そううん|早雲||m|SP|tech|2|hair=bozu beard=chin|はじまりは ここから|precise,calm|
北条氏綱|ほうじょう うじつな|氏綱||m|SP|fast|1||ちちの あとを つぐ！|rising|
遠山綱景|とおやま つなかげ|綱景||m|SP|tech|0||江戸を まもる||
北条為昌|ほうじょう ためまさ|為昌||m|SP|fast|0||わかさで いく||
板部岡江雪斎|いたべおか こうせつさい|江雪斎||m|RP|tech|0|hair=bozu|ことばで せめる||
垪和康忠|はが やすただ|康忠||m|RP|fast|0||まかせて おけ||
間宮康俊|まみや やすとし|康俊||m|RP|stamina|0||さいごまで ねばる||
北条氏勝|ほうじょう うじかつ|氏勝||m|RP|fast|0||玉縄の いきおい！||
北条氏忠|ほうじょう うじただ|氏忠||m|RP|tech|0||しずかに しめる||
`,
  chosokabe: `
長宗我部元親|ちょうそかべ もとちか|元親||m|SS/3B|power|2|body=big brow=thick|土佐の 出来人、いくぞ！|slugger,clutch|
長宗我部信親|ちょうそかべ のぶちか|信親||m|CF/RF|speed|2|eye=big|ちちうえに つづく！|dash,guts|
香宗我部親泰|こうそかべ ちかやす|親泰||m|2B/SS|meet|1||兄上を ささえる||
吉良親貞|きら ちかさだ|親貞||m|3B/1B|power|1||ちからで おす！||
久武親信|ひさたけ ちかのぶ|親信||m|C/1B|field|1|beard=full|ここは まかせろ|wall|
福留儀重|ふくとめ よししげ|儀重||m|LF/RF|power|2|body=big beard=full|福留の あらぎり！|slugger|
谷忠澄|たに ただずみ|忠澄||m|1B/LF|meet|0||よく みて うつ||
長宗我部盛親|ちょうそかべ もりちか|盛親||m|RF/LF|balance|2||さいごまで あきらめない|clutch|
江村親家|えむら ちかいえ|親家||m|2B/3B|field|0||すばやく まもる||
長宗我部国親|ちょうそかべ くにちか|国親||m|1B/3B|power|0|beard=full|土佐を ひとつに||
久武親直|ひさたけ ちかなお|親直||m|LF/CF|speed|0||すきを ねらう||
福留親政|ふくどめ ちかまさ|親政||m|RF/1B|power|0||どんと こい！||
吉田孝頼|よしだ たかより|孝頼||m|C|field|0||しっかり ささえる||
吉田重俊|よしだ しげとし|重俊||m|SS/2B|field|0||ひろく まもる||
桑名吉成|くわな よしなり|吉成||m|CF/LF|speed|0||かけぬける！||
香川親和|かがわ ちかかず|親和||m|SP|fast|2|eye=sharp|わかい ちからで！|rising,starter|
津野親忠|つの ちかただ|親忠||m|SP|tech|1||ていねいに なげる|precise|
吉良親実|きら ちかざね|親実||m|SP|stamina|1||まっすぐ いきる||
中島可之助|なかじま べくのすけ|可之助||m|SP|tech|0||くちも うでも！||
非有|ひゆう|非有||m|SP|tech|0|hair=bozu|ちえの 一球||
本山茂辰|もとやま しげとき|茂辰||m|RP|fast|0||本山の いじ！||
比江山親興|ひえやま ちかおき|親興||m|RP|tech|0||しずかに きめる||
片岡光綱|かたおか みつつな|光綱||m|RP|stamina|0||まだまだ いける||
池頼和|いけ よりかず|頼和||m|RP|fast|0||いっきに いく！||
横山友隆|よこやま ともたか|友隆||m|RP|tech|0||ていねいに しめる||
`,
};

export const LOOK_KEYS = ['body', 'brow', 'eye', 'beard', 'hair', 'hc', 'head', 'crest', 'skin'];
export const LOOK_DEFAULT = { body: 'normal', brow: 'normal', eye: 'normal', beard: 'none', hair: 'mage', hc: 'black', head: 'none', crest: 'none', skin: '0' };
export const LOOK_VALUES = {
  body: ['normal', 'big', 'thin', 'small'],
  brow: ['normal', 'thick', 'sharp', 'droop'],
  eye: ['normal', 'sharp', 'big', 'narrow', 'patchL', 'patchR'],
  beard: ['none', 'mustache', 'chin', 'full', 'dojo'],
  hair: ['mage', 'bozu', 'sohatsu', 'long', 'chasen', 'wild', 'fhime', 'fpony', 'fbang'],
  hc: ['black', 'brown', 'white'],
  head: ['none', 'hachi', 'zukin', 'zukinW'],
  crest: ['none', 'kuwagata', 'horns', 'blade', 'wheel', 'sun', 'fan', 'star', 'gourd', 'eboshi', 'rokumon', 'cross', 'fern', 'antler', 'moon', 'ai', 'plume', 'caterpillar'],
  skin: ['0', '1', '2', '3'],
};

export function parseLook(str) {
  const o = { ...LOOK_DEFAULT };
  for (const kv of (str || '').trim().split(/\s+/).filter(Boolean)) { const [k, v] = kv.split('='); o[k] = v; }
  return o;
}

import { makeRng } from './rng.js';
function parseRow(line, team) {
  const f = line.split('|');
  const [name, yomi, short, real, sex, pos, type, star, look, serif, skills, tilt] = f;
  const t = {};
  for (const kv of (tilt || '').split(',').filter(Boolean)) {
    const m = kv.match(/^(\w+)([+-]\d+)$/); if (m) t[m[1]] = Number(m[2]);
    const e = kv.match(/^(\w+)=(\w+)$/); if (e) t[e[1]] = e[2];
  }
  const role = pos === 'SP' || pos === 'RP' ? pos : null;
  return {
    team, name, yomi, short, real: real || null, sex, type, star: Number(star),
    role, pos: role ? ['P'] : pos.split('/'), look: parseLook(look), lookStr: look,
    serif, skills: (skills || '').split(',').filter(Boolean), tilt: t, fields: f.length,
  };
}

export const ROSTER = Object.fromEntries(Object.entries(SRC).map(([team, text]) =>
  [team, text.split('\n').map(s => s.trim()).filter(Boolean).map(l => parseRow(l, team))]));
export const ROSTER_TEAMS = Object.keys(SRC);

// ---- 見た目の割り当て ----
// 名簿に書いた部品はそのまま。書いていない部品だけを、種つき乱数で「250人で同じ組み合わせなし」
// 「同じチームの2人は 体・ひげ・かぶと飾り・髪型 のうち2つ以上ちがう」になるように選ぶ
export const LOOK_SIG = ['body', 'beard', 'crest', 'hair'];
export const lookKey = (L) => LOOK_KEYS.map(k => L[k]).join('/');
// りんかくから はみ出す目印（シルエットで分かる）
export function hasMark(L) {
  return L.crest !== 'none' || L.head === 'zukin' || L.head === 'zukinW' || ['long', 'fpony', 'chasen', 'wild'].includes(L.hair) || L.body === 'big';
}
const POOL = {
  body: ['normal', 'normal', 'big', 'thin', 'small'],
  brow: ['normal', 'thick', 'sharp', 'droop'],
  eye: ['normal', 'normal', 'sharp', 'big', 'narrow'],
  beardM: ['none', 'none', 'mustache', 'chin', 'full', 'dojo'],
  hairM: ['mage', 'mage', 'bozu', 'sohatsu', 'chasen', 'wild'],
  hairF: ['fhime', 'fpony', 'fbang'],
  hc: ['black', 'black', 'black', 'brown'],
  head: ['none', 'none', 'none', 'hachi'],
  crest: ['none', 'none', 'none', 'sun', 'star', 'fan', 'wheel', 'eboshi', 'blade', 'horns'],
  skin: ['0', '0', '1', '2', '3'],
};
function assignLooks() {
  const out = new Map(), used = new Set();
  for (const team of ROSTER_TEAMS) {
    const rng = makeRng([...team].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
    const fixedKeys = (p) => new Set((p.lookStr || '').trim().split(/\s+/).filter(Boolean).map(kv => kv.split('=')[0]));
    // 自由の少ない人から先に置く
    const order = [...ROSTER[team]].sort((a, b) => LOOK_SIG.filter(k => fixedKeys(b).has(k)).length - LOOK_SIG.filter(k => fixedKeys(a).has(k)).length);
    const placed = [];
    for (const p of order) {
      const fk = fixedKeys(p);
      let ok = null;
      for (let tries = 0; tries < 3000 && !ok; tries++) {
        const L = { ...p.look };
        const free = (k, arr) => { if (!fk.has(k)) L[k] = rng.pick(arr); };
        free('body', POOL.body); free('brow', POOL.brow); free('eye', POOL.eye);
        free('hc', POOL.hc); free('skin', POOL.skin);
        if (!fk.has('head') && !fk.has('crest') && tries > 0) free('head', POOL.head);
        if (p.sex === 'f') { L.beard = 'none'; free('hair', POOL.hairF); }
        else { free('beard', POOL.beardM); free('hair', POOL.hairM); }
        if (!fk.has('crest') && tries > 0) free('crest', POOL.crest);
        if (L.head === 'zukin' || L.head === 'zukinW') L.crest = fk.has('crest') ? L.crest : 'none';
        if (L.hair === 'bozu' && !fk.has('hc')) L.hc = 'black';
        if (p.star === 2 && !hasMark(L)) continue;
        if (used.has(lookKey(L))) continue;
        if (placed.some(q => LOOK_SIG.filter(k => q[k] !== L[k]).length < 2)) continue;
        ok = L;
      }
      if (!ok) throw new Error('見た目を 割り当てられない: ' + p.name);
      placed.push(ok); used.add(lookKey(ok)); out.set(p.name, ok);
    }
  }
  return out;
}
export const LOOKS = assignLooks();
