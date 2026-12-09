// ファントムシータ～紅蓮の人形館～ 段階1の数字の置き場所。
// 遊んでみて直すときは、このファイルの数字だけを変えます。
window.GUREN = {
  width: 960,
  height: 540,
  timeLimitSec: 300, // 1回の遊ぶ時間(5分。10分は長すぎたので半分に。2026-12-03 サトシさんの判断。敵や宝箱の出る時間も半分にそろえた)
  // 文字のフォント(assets/fonts/)。ファイルが無いときは、ふつうのフォントで出す
  fonts: {
    enTitle: 'assets/fonts/GypsyCurse.ttf', // 英字の大きな見出し(28以上)。どんな用途にも自由に使えるフリーフォント
    en: 'assets/fonts/Monsterama.ttf', // 英字のそのほか。商用でなければ自由に使えるフォント(公開するときは要確認)
    enSystem: 'Chiller', // パソコンに入っているフォント(Windows の Chiller)を使う(サトシさんの判断 2026-12-02。人に配るときは別のフォントにする)
    titleScale: 1.3, // 大きな見出しの英字(Level Up! など)の大きさの倍率(サトシさんの判断 2026-12-02)
    titleUpper: false, // true にすると、大きな見出しの英字(Level Up! など)を全部大文字にする
    enScale: 3.6, // 1.8→3.6(サトシさんの判断 2026-12-02) // 英字の大きさの倍率(28より小さい字)。Chiller は細く小さく見えるので大きめに
    // 日本語：焔明朝(SIL Open Font License 1.1)。ゲームで使う字だけに絞った軽い版(tools/art/subset_fonts.py で作る。文を足したら作り直す)
    ja: 'assets/fonts/game/HomuraM-Medium-game.otf', // 説明・セリフなど(24より小さい字)。太すぎたので Medium に
    jaTitle: 'assets/fonts/game/HomuraM-SemiBold-game.otf', // 物語の字幕など、大きな字(24以上)。太すぎたので SemiBold に
  },
  selectBubbleMs: 1000, // 選んで決定したときに、セリフの吹き出しを出しておく時間(1秒)
  // 途中でキャラを変える(ポーズ画面の CHANGE DOLL)。リリース版は false にして、1回クリアしたら出るようにする
  changeDollAnytime: true,
  // 敵が落とすアイテム(chance は1体倒したときに落とす割合)
  items: {
    heal: { chance: 0.012, amount: 30, scale: 0.16 }, // ベーグル：体力を30回復
    vacuum: { chance: 0.004, scale: 1 }, // 魔性の磁石：画面じゅうの宝石を全部引き寄せる
    guard: { chance: 0.006, scale: 1, ms: 15000 }, // 守りの護符：15秒、守る力アップ(受けるダメージ半分)
    soul: { chance: 0.006, scale: 1, amount: 40 }, // 紅い魂：必殺技のゲージ(スキルポイント)が40%たまる
    chest: { scale: 0.22, everySec: 80, executionerChance: 0.25 }, // 宝箱：75秒ごとに近くに出る。火刑の執行者も4回に1回落とす。開けると武器が1段階上がる
    lifeMs: 30000, // 拾われないまま30秒たつと消える
  },

  // 難しさ：全部の武器・必殺技の威力にかける倍率(1で元どおり。小さいほど難しい)。2026-12-02 に全体を下げた(サトシさんの判断)
  playerDamageMul: 0.75,

  // 4人に共通の決まり
  player: {
    maxHp: 100,
    scale: 0.5, // 絵は表示の2倍の大きさで作ってあるので、半分で表示するとなめらか
    invincibleMs: 600, // 当たったあと、少しのあいだ無敵
  },

  // 4人。強さは構想ノートの5段階の表どおり(speed=動く速さ, attack=攻撃の回数, defense=守る力, power=攻撃の力)
  // 画面の表記は英語。説明(desc)とセリフは日本語
  characters: [
    {
      key: 'mona', nameEn: 'MONA', nameJa: 'もな', role: 'THE DOLL', element: 'WIND', color: 0xe8c3cc, // パールピンク(案A)
      profile: '家族の崩壊と呪いのドールハウスの果てに、自らも人形となった器。静かな夜と小さな聖域を侵すものを、冷たい風と縫い針で遠ざける。様々な人の手にわたってきた、フランス人形のアンティーク。自分が可愛らしいことを、自分が一番よく知っている。見た目は小さいが、一番落ち着いていて、裏表が激しい。',
      frame: { w: 86, h: 144 },
      speedLv: 5, attackLv: 2, defenseLv: 2, powerLv: 3, // 守る力1→2、攻撃の回数3→2(サトシさんの判断 2026-12-02)
      special: '無邪気な縫合遊戯',
      specialDesc: '糸が16方向へ縫い進み、敵をしびれさせて出血させる',
      desc: '一番速く動けます。守る力はうすいので、よけながら戦います。',
      elementDesc: '風：武器が敵を押し返します',
      selectLine: 'あそんでくれるの？　ずっと、いっしょにいてね♡',
      clearLine: 'まだ、あそびたりないな♡',
      sortieLine: '私の運命の糸は、もう誰にもさわらせないよ。',
      endingLine: 'もう誰からも縛られない。ほら、この世界は、わたしのもの。',
      loseLine: 'あー、冗談ぽい。糸が切れちゃった。',
    },
    {
      key: 'miu', nameEn: 'MIU', nameJa: '美雨', role: 'THE NURSE', element: 'FIRE', color: 0xf4f0f0,
      profile: '看護師。喜怒哀楽が激しく、職場ではムードメーカー。しかし、感情移入が激しく、取り憑かれたような様子に周囲を驚かせることも珍しくない。かつて人間だったが、快楽殺人鬼の外科医に解剖され人形となった器。押し付けられる聖なる救済を拒み、熱い毒と炎で秩序を静かに焼き尽くす。',
      frame: { w: 87, h: 144 },
      speedLv: 3, attackLv: 5, defenseLv: 2, powerLv: 2, // 速さと守る力を凛花と入れかえ(サトシさんの判断)
      special: '慈愛仮面の劇薬発狂',
      specialDesc: '前方の扇形に、注射が3秒間降りそそぐ',
      desc: '攻撃の回数が一番多く、何度も当てて削ります。',
      elementDesc: '炎：武器が敵を燃やし続けます',
      selectLine: 'はーい、お注射の時間ですよ♪',
      clearLine: 'はーい、治療おしまい。いい子にしてた？',
      sortieLine: '救ってあげる。そんな偽りの言葉は、あの手術台で聞き飽きたわ。',
      endingLine: 'やっぱり夜はいいね。私の嫌いなところを、もう隠さなくていいから。',
      loseLine: 'うう……泣いてないもん……。',
    },
    {
      key: 'rinka', nameEn: 'RINKA', nameJa: '凛花', role: 'THE ONI CHILD', element: 'EARTH', color: 0xa060ff,
      profile: '口数は多くなく、気まぐれ。親の顔を知らずに育ち、純真無垢でだまされやすい。芯が強く、家族や仲間にやさしいが、キレたら最後、誰にも止められない。愛のために角を折り、裏切りと処刑の火の果てに人形となった「鬼の子」。大地を砕く拳と巨大な金棒で、偽りの秩序と祈りを粉々に打ち砕く。',
      frame: { w: 76, h: 144 },
      speedLv: 2, attackLv: 2, defenseLv: 3, powerLv: 5, // 速さと守る力を美雨と入れかえ(サトシさんの判断)
      special: '轟震の羅刹棒',
      specialDesc: '金棒を3回つづけて振り下ろし、大地を揺らす一撃',
      desc: '攻撃の力が一番強く、重い一撃で倒します。',
      elementDesc: '大地：当たった所から岩の破片が飛び散ります',
      selectLine: 'よし、そろそろ行こっか。',
      clearLine: 'ふぁああ……もう朝か。それでは、おやすみ。',
      sortieLine: 'いい加減にして。いじめられたり、だまされるのは、もうたくさんだ。',
      endingLine: 'あのとき裏切られた痛みは忘れない。絶対に許さない。',
      loseLine: 'ふぁああ、もう眠いから、おしまい。',
    },
    {
      specialImage: 'special_moka_dark.jpg', // カットインの画像(白い背景を黒にした写し。元の special_moka.jpg は残す)
      key: 'momoka', nameEn: 'MOKA', nameJa: '百花', role: 'THE SINGER', element: 'WATER', color: 0x7fd8ff,
      profile: 'SNSのフォロワー数万人を誇る人気の歌姫。普段の軽い口調は自信のなさが影響しているが、一度ステージに立つと、その迫力に圧倒され、どの観客も凍りつく。元は歌手だったが、撮影で訪れた古いホテルで霊に取り憑かれ溺死し人形となった器。冷たい雨と雷を纏う叫びで、祈りの声ごとすべてを凍りつかせる。',
      frame: { w: 92, h: 144 },
      speedLv: 3, attackLv: 3, defenseLv: 4, powerLv: 2, // 守る力5→4、攻撃の力1→2(サトシさんの判断 2026-12-02)
      special: '金切り声の絶叫狂詩曲',
      specialDesc: '音の雷が16方向へ飛び、跳ね返る。当たった敵は5秒止まる',
      desc: '守る力が一番高く、敵に囲まれても倒れにくいです。',
      elementDesc: '水：武器が敵を凍らせて止めます',
      selectLine: '待った？しっかり準備しておいたよ。',
      clearLine: 'ちゃんと、最後まで歌えたよ。',
      sortieLine: '追い詰められるのは苦手。怖くて苦しかったあのときを思い出しちゃうから。',
      endingLine: '…ふうっ、つくづく運がないと思ってたけど、これで少しは大丈夫かな。',
      loseLine: 'ごめんね……本当は怖かったんだ。',
    },
  ],

  // 5段階の強さを、ゲームの数字に直すときの決まり
  stat: {
    speedBase: 60, speedPerLv: 30, // 動く速さ = 60 + 30 × 段階
    attackPerLv: 0.07, // 攻撃の回数が1段階上がるごとに、投げる間かくが7%短くなる(3が基準)
    powerPerLv: 0.15, // 攻撃の力が1段階上がるごとに、ダメージが15%上がる(3が基準)
    defensePerLv: 0.1, // 守る力が1段階上がるごとに、受けるダメージが10%減る(3が基準)
  },

  // 最初の武器：キャラクターごとの固有武器(近接攻撃)。LV1〜LV5で進化する
  signature: {
    mona: { nameJa: '縫い針', intervalMs: 300, range: 55, damage: 5 }, // もっと短く・弱く・速く(2026-12-02) // 短く速く(届く長さ75、0.45秒ごと) // 糸を引いた針を、一番近い敵へ突き刺す(通り道の敵にも当たる)
    miu: { nameJa: '注射器', intervalMs: 900, range: 100, damage: 9, hits: 2 }, // 威力5→9(2026-12-02 測定のあと) // 近くの敵に、2回すばやく刺す
    rinka: { nameJa: 'ナックル', intervalMs: 1000, range: 65, damage: 16, splash: 45 }, // 届く長さ90→65(長すぎたため) // 素手で殴る。当たった所の衝撃が、まわりの敵にも当たる
    momoka: { nameJa: '絶叫', intervalMs: 1600, range: 190, damage: 6 }, // 前の扇形に音の波。段階が上がるほど広がり、最終進化で全方向。扇になった分、届く長さを140→170に
  },

  // ナイフ(魔性少女)：レベルアップの3択で手に入る。一番近い敵へ投げる
  knife: {
    intervalMs: 1300, // 1.3秒ごとに投げる(LV1 で強すぎたので 1.1→1.3)
    rangePx: 320, // 画面の3分の1の長さ
    speed: 460,
    pierce: 1, // 敵に当たったら消える(遠くまで届く武器なので。2026-12-03)
    damage: 12, // 15→12(LV1 で強すぎたため)
    count: 1, // 一度に投げる本数
    scale: 0.5,
  },

  // 武器：喰らいの包丁(botばっか)。投げずに、すぐ近くの敵をすばやく3回切りつける。レベルアップの3択で手に入る
  cleaver: {
    // 2026-12-02：威力がいちばん高く、回数も多く、まっすぐ突き通す武器にした(サトシさんの判断)
    intervalMs: 1000, // 1秒ごと
    rangePx: 170, // 突きの届く長さ
    pierce: 5, // まっすぐの線の上の敵を、5体まで突き通す(最終進化は evoPierce 体)
    evoPierce: 8,
    stabs: 1, // 3回切りつけるのをやめて、強い一撃1回(サトシさんの判断)
    stabGapMs: 100,
    damage: 45, // いちばん高い威力(ギロチン25・斧20より上)
    healOnKill: 1, // 倒した敵を「食べて」体力が戻る量
    scale: 0.5,
  },

  // 武器：亡霊君主の剣(ホラークイーン)。前の向きを扇形になぎ払う範囲攻撃。レベルアップの3択で手に入る
  sword: {
    intervalMs: 1500, // 1.5秒ごと
    radius: 235, // 届く長さ(170では狭かったので広げた。三日月は太くして、キャラの近くから範囲いっぱいを覆う 2026-12-02)
    arcDeg: 150, // 扇形の広さ(120→150)
    damage: 12,
    scale: 0.5,
  },

  // 必殺技。敵を倒すとゲージがたまり、満タンでスペースキー(か、ゲージのクリック)で使う
  special: {
    max: 100, // 1回分のゲージ
    stock: 3, // ためておける回数(今のゲージを入れて3回分まで。それより先はたまらない)
    chargePerKill: 4, // 25体倒すと満タン
    cutinMs: 1000, // カットイン(技の名前と大きな絵)のあいだは、ゲームの時間を止める
    moonColor: 0xb01020, // 使うと、画面が赤い満月の色に染まる
    moonAlpha: 0.32,
    moonImageAlpha: 0.42,
    moonScale: 1.75, // 月が画面の高さいっぱいになる大きさ // 赤い満月の写真を、戦いの画面全体に透かして重ねる濃さ
    // もな：無邪気な縫合遊戯。桃色のリボン12本が四方八方に伸び、ゆっくり半周回る
    // もな：桃色の糸が8方向へ、ジグザグに縫い進む。1.5秒後に、向きをずらした2回目が出る(3秒)
    // もな(案A)：ミシン目の糸が8方向へ縫い進む。先頭で針が上下する。縫われた敵は、しびれて止まり、出血する
    mona: { threads: 16, durationMs: 4000, fadeMs: 900, maxLen: 380, speed: 300, stitch: 12, gap: 7, hitWidth: 16, tickMs: 450, damage: 4,
      stunMs: 1500, bleedMs: 3000, bleedTick: 500, bleedDamage: 1.5 }, // 威力10→4・当たる間かく0.2→0.45秒(強すぎたため)
    // 美雨：慈愛仮面の劇薬発狂。前の向きの扇形(90度・画面の3分の1)に、注射が降りそそぐ
    miu: { durationMs: 3000, range: 320, halfAngleDeg: 45, tickMs: 100, damage: 2 },
    // 凛花：轟震の羅刹棒。0.5秒ためて振り下ろす。前の半円(画面の半分)と、衝撃の円(画面の3分の1)
    // 凛花：金棒をかついで力をため、3回つづけて振り下ろす(どん・どん・どん)。前の半円と、振り下ろした所の地響き
    rinka: { chargeMs: 400, slams: 3, slamGapMs: 380, radius: 480, shockRadius: 250, shockOffset: 170, clubScale: 1.1, damage: 25 }, // 金棒を2倍に、地響きを広く(サトシさんの依頼)
    // 百花：金切り声の絶叫狂詩曲。音の雷が8方向へ飛び、画面の端で3回まで跳ね返る。当たった敵は5秒止まる
    momoka: { bolts: 16, waves: 2, waveGapMs: 1500, durationMs: 4000, speed: 320, bounces: 3, freezeMs: 5000, damage: 4 }, // 威力1→4(弱かったため) // 16方向(サトシさんの判断で8→16)
  },
  // 最終進化(LV5)したときの倍率。scale＝絵の大きさ、area＝当たる範囲、rate＝間かく(0.5で回数2倍)、duration＝続く時間
  evo: { scale: 1.6, area: 1.5, rate: 0.5, duration: 1.6 },
  // そのほかの武器(レベルアップの3択で手に入る)。持てる武器は、最初のナイフを入れて6つまで
  maxWeapons: 6,
  shufflesPerRun: 3, // 武器の3択を引き直せる回数(1回の遊びで)
  weapons: {
    axe: { intervalMs: 2200, damage: 20, scale: 0.85, hitRadius: 55 }, // 亡霊君主の斧：上へ放り、回りながら弧を描いて落ちる
    pentagram: { intervalMs: 5000, durationMs: 4000, radius: 96, tickMs: 500, damage: 2, curseMs: 3000, evoDurationMul: 2.2, pullRadius: 260, pullSpeed: 150 }, // 狐狗狸の五芒陣。最終進化は回数そのまま、2.2倍長く続き、まわりの敵を吸い込む
    rope: { intervalMs: 3000, durationMs: 1600, length: 210, bindMs: 2000, damage: 14 }, // 威力2→10→14(2026-12-02 測定のあと) // 真紅の縛り縄：敵に巻きついて渡っていく毛糸(Unravel のような糸の動き)。3体まで、最終進化は6体
    rose: { intervalMs: 4000, durationMs: 2000, radius: 120, tickMs: 250, damage: 2, evoDurationMul: 2.5 }, // 人喰い薔薇の渦。最終進化は回数そのまま、2.5倍長く続く
    umbrella: { intervalMs: 2000, range: 320, flightMs: 1500, damage: 8, scale: 0.5, maxHits: 3, evoHitsMul: 1.5 }, // 1回で5体まで、最終進化は1.5倍(2026-12-02 測定のあと) // 月下美人の扇子。3秒→2秒ごと、1回で当たるのは3体まで(行き帰り合わせて。サトシさんの判断)
    guillotine: { intervalMs: 3000, area: 240, width: 156, height: 70, damage: 25, scale: 0.5, widthScale: 0.6 }, // 横幅を前の6割に(サトシさんの判断) // 首刈り姫のギロチン：横に長い四角形の刃(当たる範囲も横長の四角)
    // 毒入りの本命チョコ(すき、きらい)：前に置くと、まわりの敵を誘い寄せ、少したつと毒をまき散らす。毒だまりがしばらく残る
    bloodpetal: { intervalMs: 4000, place: 140, lureRadius: 260, lureMs: 1800, burstRadius: 135, damage: 12, poolMs: 7000, poolTick: 400, poolDamage: 3 }, // 毒だまりは7秒残る。毒が広がる範囲 burstRadius は 90→135(2026-12-03 サトシさんの依頼)
  },
  // 属性の効果(武器が当たったときにつく)
  element: {
    // 2026-12-02：弱かったので強くした。さらに固有武器の段階が1つ上がるごとに25%強くなる(最終進化でさらに25%)
    perSigLv: 0.5, // 2026-12-03：1段ごとに25%→50%(LV5で3倍、最終進化で3.5倍。サトシさんの判断)
    WIND: { knockback: 240, knockMs: 220 }, // もな：敵を押し返す(押し返す時間が、段階で伸びる)。強すぎたので押す速さを320→240に(2026-12-03 サトシさんの依頼)
    FIRE: { durationMs: 3000, tickMs: 500, tickDamage: 2.5 }, // 美雨：3秒のあいだ、0.5秒ごとに燃えるダメージ(燃える強さが段階で上がる)
    EARTH: { radius: 70, ratio: 0.6 }, // 凛花：当たった所から岩の破片。まわりの敵に6割のダメージ(範囲と割合が段階で上がる)
    WATER: { freezeMs: 1000 }, // 百花：1秒凍らせて止める(止める時間が段階で伸びる。強すぎたので1.5→1秒。2026-12-03 サトシさんの判断)
  },

  // 敵：審問の天使(2種類目)。近づくと、まっすぐ突っこみ、通りすぎたら離れて、また来る
  angel: {
    startSec: 30, // 出はじめる時間(30秒から)
    share: 0.25, // 出てくる敵のうち、天使の割合
    hp: 20,
    speed: 55,
    dashSpeed: 320, // 突っこむ速さ
    dashMs: 700,
    retreatMs: 700,
    damage: 8,
    scale: 0.5,
  },

  // 敵：火刑の執行者(3種類目)。近づくと立ち止まり、たいまつの火の玉を投げる
  // 敵：光翼騎士団の重騎士(4種類目)。遅いが硬い。盾で受けるダメージを半分にする(しびれ・凍る・しばられているあいだは盾を下ろす)
  knight: { startSec: 120, share: 0.1, hp: 90, speed: 32, damage: 14, scale: 0.55, shieldMul: 0.5, knockMul: 0.3 },

  // 中ボス：大審問官。1分15秒と2分30秒に出る。体力は900→600(5分にして強すぎたため。2026-12-03 サトシさんの判断)。燃える香炉の火の玉を扇形に投げ、ときどき修道士を呼び、体力が半分を切ると速くなる
  inquisitor: { atSec: [75, 150], hp: 600, speed: 34, damage: 18, scale: 0.6, volleyMs: 2600, volley: 5, spread: 0.9, fireSpeed: 190, fireDamage: 12, summonMs: 7000, summon: 6 },
  // 大ボス：清き無貌の神。3分30秒に出る(4分30秒では倒しきれなかったので早めた。2026-12-03)。光の弾を輪のように放ち、ときどき光の柱を落とす。倒すとその場でクリア
  god: { atSec: 210, hp: 6000, speed: 22, damage: 30, scale: 0.75, ringMs: 2200, ring: 18, ringSpeed: 150, shotDamage: 14, pillarMs: 5000, pillars: 4, pillarDamage: 25 },

  executioner: {
    startSec: 60, // 1分から
    share: 0.15, // 出てくる敵のうち、執行者の割合
    hp: 28,
    speed: 40,
    keepDist: 240, // この近さまで来たら止まる
    throwMs: 2600, // 火の玉を投げる間かく
    fireSpeed: 210,
    fireDamage: 10,
    damage: 8, // ぶつかったときのダメージ
    scale: 0.5,
  },

  // 敵：聖衣の修道士(名前を「灰衣」から変更)
  monk: {
    hp: 8,
    speed: 46,
    damage: 6, // 当たったときに受けるダメージ(守る力で減る)
    scale: 0.5,
    hpGrowthPerMin: 0.36, // 1分ごとに体力が36%ずつ増える(5分にしたので、10分のときと同じ強さで終わるよう倍に)
  },

  // 敵の出かた：時間がたつほど、どんどん増える(1秒あたりの数が、終わるころに約55倍になる)
  spawn: {
    startPerSec: 1.0, // はじめは1秒に約1体(難しさを上げた 2026-12-02)
    endPerSec: 55, // 終わるころ(5分)は1秒に約55体
    maxEnemies: 400, // 画面に同時に出る数の上限
  },

  // 経験の玉とレベル
  exp: {
    firstLevelExp: 3,
    growth: 1.32, // レベルが上がるたびに、次に要る経験が32%増える(序盤の宝石は2点のまま。2026-12-03：最終進化が2分ごろに重なって早すぎたので、4分少し前になるよう調整。宝石の点数・宝箱の間かくも一緒に変えた)
    magnetPx: 70, // この近さに入ると、玉が寄ってくる
    crystalScale: 0.5,
    // 宝石の段階：時間がたつほど大きく、点数が高くなる(後半もレベルが上がりやすいように)
    tiers: [{ fromSec: 0, value: 2, scale: 1, tint: 0xffffff }, { fromSec: 120, value: 2, scale: 1.3, tint: 0xff90e0 }, { fromSec: 210, value: 2.5, scale: 1.6, tint: 0xffe070 }],
    kindMul: { angel: 2, executioner: 3, knight: 4, inquisitor: 40, god: 100 }, // 強い敵は、点数も大きさも上がる
  },

  floorTileScale: 0.5,

  // ステージ(キャラごと)。floor＝床の絵、props＝散らばる小物(assets/stage/props/)、glow＝光る小物と光の色
  stages: {
    mona: { nameEn: 'Doll House', floor: 'floor_dollhouse', tint: 0x7a6a76, props: ['doll_head', 'teddy', 'doll_chair', 'candelabra', 'black_hair'] },
    miu: { nameEn: 'Hospital', floor: 'floor_hospital', tint: 0x6e786c, props: ['scalpel_tray', 'bandages', 'red_lamp', 'eye_jar', 'iv_stand'] },
    rinka: { nameEn: 'Forest Village', floor: 'floor_forest', tint: 0x8a8a8a, props: ['bear_trap', 'noh_oni', 'noh_okina', 'noh_woman', 'bones', 'stone_lantern'] },
    momoka: { nameEn: 'Flooded Hotel', floor: 'floor_hotel', tint: 0x8a92a8, props: ['hockey_mask', 'wet_hair', 'mirror', 'candle_plate', 'room_key', 'black_hair'], puddles: true },
  },
  stageChunk: 360, // 小物を散らす区画の大きさ
  stagePropsPerChunk: [1, 3], // 1区画あたりの小物の数(最小・最大)
  propGlow: { candelabra: 0xffb050, red_lamp: 0xff2020, stone_lantern: 0xff9040, candle_plate: 0xffb050 },

  // 暗さの演出(ダークホラーの雰囲気)
  look: {
    charTint: 0xb4a4b4, // 4人の絵を少し暗く、紫がかった色に
    // 4人の明るさをそろえる倍率(暗いほうの凛花・百花に合わせる。絵そのものの明るさ：もな161・美雨151・凛花66・百花54 を測って決めた 2026-12-02)
    charShade: { mona: 0.638, miu: 0.612, rinka: 0.88, momoka: 0.811 }, // 顔の肌の明るさで決めた。もな・美雨は今より-45(79.5)、凛花・百花は-15(109.5)。サトシさんの判断 2026-12-02
    blood: true, // 血しぶき(ポーズ画面で切りかえ。切りかえた結果はブラウザに覚えさせる)
    monkTint: 0xffffff, // 修道士の色(絵そのものを、くすませて汚した版 *_grim.png にしたので、色は足さない 2026-12-02)
    floorTint: 0x8a7880, // 床を少し暗く
    darkness: 0.9, // 画面のふちの暗さ(0〜1)
    lightRadius: 150, // 主人公のまわりの明るい円の大きさ
  },
};
