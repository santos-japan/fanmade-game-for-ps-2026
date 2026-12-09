// ファントムシータ～紅蓮の人形館～
// 段階1：遊べる骨組み(喰らいの包丁・聖衣の修道士・経験の玉・3択・10分の時計・体力0で負け)
// 追加：タイトル画像、4人から選ぶ画面、画面の表記を英語に(説明とセリフは日本語)
/* global Phaser */
const C = window.GUREN;
// 画面を2倍の細かさで描く(文字や絵をくっきりさせる)。ゲームの中の座標は VIEW(960×540)のまま使う
const RES = 2;
const VIEW = { width: C.width, height: C.height };
const FONT_EN = C.fonts.enSystem ? `"${C.fonts.enSystem}", "GurenEN", Georgia, serif` : '"GurenEN", Georgia, "Times New Roman", serif';
const FONT_EN_TITLE = '"GurenENTitle", "GurenEN", Georgia, serif'; // 大きな見出し用
const FONT_JA_TITLE = '"GurenJATitle", "GurenJA", "Yu Gothic UI", "Yu Gothic", sans-serif'; // 大きな字
const FONT_JA = '"GurenJA", "Yu Gothic UI", "Yu Gothic", "Meiryo", "Hiragino Kaku Gothic ProN", sans-serif'; // 日本語は焔明朝(読みこめないときはゴシック体)
const bloodOn = () => { const v = localStorage.getItem('guren_blood'); return v === null ? C.look.blood : v === '1'; };
const STAT_LABELS = [['speedLv', 'SPEED'], ['attackLv', 'RATE'], ['defenseLv', 'DEFENSE'], ['powerLv', 'POWER']];

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function charByKey(key) { return C.characters.find((c) => c.key === key) || C.characters[0]; }
// 英語の表記は、すべて大文字ではなく「語頭だけ大文字」にする(クラシカルな雰囲気のため)。
// 全部大文字の単語だけを直す。[ESC] のようなキー表記と、WASD などは大文字のまま
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'no']);
const KEEP_UPPER = new Set(['WASD', 'ESC', 'HP', 'XP']);
// タッチ端末では、キーボード前提の操作案内は出さない（入口まわりで足したタッチUIが代わりをする。Muse が公開版用に足した出し分け）
const IS_TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
function classicCase(str) {
  return String(str).replace(/\[[^\]]*\]|[A-Za-z][A-Za-z']*/g, (m, off) => {
    if (m[0] === '[' || m.length < 2 || m !== m.toUpperCase() || KEEP_UPPER.has(m)) return m;
    const w = m.toLowerCase();
    return off === 0 || !SMALL_WORDS.has(w) ? w[0].toUpperCase() + w.slice(1) : w;
  });
}
// extra.max：字の大きさの上限(px)。extra.fit：この幅に収まるよう、字を小さくする(英字を大きくしたので、混んだ場所で使う)
function en(scene, x, y, str, size, color = '#f0e0c0', extra = {}) {
  const { max, fit, title, ...rest } = extra; // title：小さな字でも見出しの書体(Gypsy Curse)にする
  let px = size >= 28 ? Math.round(size * (C.fonts.titleScale || 1)) : Math.round(size * (C.fonts.enScale || 1)); // 大きな見出しは titleScale 倍
  if (max) px = Math.min(px, max);
  const cc = (v) => (size >= 28 && C.fonts.titleUpper ? String(v).toUpperCase() : classicCase(v)); // 大きな見出しは、設定で全部大文字にできる
  const t = scene.add.text(x, y, cc(str), { fontFamily: size >= 28 || title ? FONT_EN_TITLE : FONT_EN, fontSize: px, color, stroke: '#000', strokeThickness: Math.max(2, size / 8), resolution: RES, ...rest });
  const set = t.setText.bind(t);
  const shrink = () => { if (fit) { t.setFontSize(px); if (t.width > fit) t.setFontSize(Math.max(8, Math.floor(px * fit / t.width))); } };
  t.setText = (v) => { set(cc(v)); shrink(); return t; }; // あとから文字を変えるときも同じ書き方にする
  shrink();
  if (size >= 28 && t.setLetterSpacing) t.setLetterSpacing(Math.round(size * 0.08)); // 大きな見出しは、字と字の間を少しあける
  return t;
}
// 効果音を鳴らす(同じ音は gapMs より短い間かくでは鳴らさない)。音を切っているときは鳴らさない
const soundOn = () => localStorage.getItem('guren_sound') !== '0';
const sfxLast = {};
function sfx(scene, key, vol = 0.5, gapMs = 60) {
  const now = performance.now();
  if (!soundOn() || !scene.cache.audio.exists(key) || now - (sfxLast[key] || 0) < gapMs) return;
  sfxLast[key] = now;
  scene.sound.play(key, { volume: vol });
}
// 武器が最終進化したときに流す曲(その武器のもとになった曲の、パイプオルガン版)。固有武器(sig)は曲なし
// 並びは曲の発売順(図鑑の並びにも使う)：おともだち→キミと××××したいだけ→魔性少女→花喰み→乙女心中→ゾクゾク→すき、きらい→botばっか→ホラークイーン
const EVO_SONG = { pentagram: 'otomodachi', rope: 'batsu_batsu', knife: 'mashou', rose: 'hanabami', umbrella: 'otome_shinju',
  guillotine: 'zokuzoku', bloodpetal: 'suki_kirai', cleaver: 'bot_bakka', sword: 'horror_queen', axe: 'horror_queen' };
const SONG_NAME = { mashou: '魔性少女', bot_bakka: 'botばっか', otomodachi: 'おともだち', batsu_batsu: 'キミと××××したいだけ', hanabami: '花喰み',
  otome_shinju: '乙女心中', zokuzoku: 'ゾクゾク', suki_kirai: 'すき、きらい', horror_queen: 'ホラークイーン' };
// 曲を流す(同じ曲が流れていれば、そのまま)
// 同じ曲の「入れもの」が何個もできると、止めたつもりの曲が裏で鳴り続けて混ざる。曲ごとに1つだけにする
function bgmOf(scene, key) { const all = scene.sound.getAll(key); return all.find((x) => x.isPlaying) || all.find((x) => x.isPaused) || null; }
// 画面のデザインの共通の色(図鑑・キャラ選択・ポーズでそろえる)
const DS = { bg: 0x0a0607, panel: 0x120a0b, line: 0x3a2622, pri: '#f2e4d2', sec: '#a8988a', ter: '#6e6258', gold: '#b08a60', red: '#e0594a', redN: 0xe0594a };
// 曲の音量を、from から to へ少しずつ変える。曲の「今の音量」は変えた直後に正しく読めないことがあるので、自分で数えた値を毎回入れる
function fadeSound(scene, snd, from, to, ms, onDone) {
  const o = { v: from }; snd.setVolume(from);
  return scene.tweens.add({ targets: o, v: to, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => snd.setVolume(o.v), onComplete: () => { snd.setVolume(to); if (onDone) onDone(); } });
}
function playBgm(scene, key, vol = 0.4) {
  const cur = bgmOf(scene, key);
  scene.sound.getAllPlaying().forEach((s) => { if (s.key.startsWith('bgm_') && s.key !== key) s.stop(); });
  if (!scene.cache.audio.exists(key)) return;
  if (cur && cur.isPlaying) return;
  scene.sound.removeByKey(key); // 止まっている古い入れものを消してから、新しく流す
  scene.sound.play(key, { loop: true, volume: vol });
}

// 文字の大きさの段階(見出し1〜極小)。全部の画面で、この段階だけを使う
const TYPE = { h1: 40, h2: 28, h3: 20, body: 16, small: 13, tiny: 11 };
const LINE = 0.3; // 行の間：1.3行(字の大きさの0.3倍をあける)
// 日本語の折り返し：句点や閉じかっこ、小さい「っ」などが行の頭に来ないようにする
const NO_HEAD = '、。，．,.）」』】〕！？!?…‥ーゃゅょっぁぃぅぇぉャュョッァィゥェォ・：；';
const BREAK_AFTER = '、。，．,.！？!?　 ）」』】〕…‥'; // この字の直後は、折り返してよい場所
const measureCtx = document.createElement('canvas').getContext('2d');
function jaWrap(str, size, family, maxW, bold) {
  // 折り返しの決まり(上ほど優先)：①句読点・閉じかっこの直後 ②ひらがなの後ろに漢字・カタカナ・英数字が来る所(言葉の区切り)
  // ③それ以外の所。どれも、次の行の頭に句読点や小さい字(NO_HEAD)が来ない所に限る。①②は、行が短くなりすぎない範囲(幅の40%以上)で選ぶ
  measureCtx.font = `${bold ? 'bold ' : ''}${size}px ${family}`;
  const W = (arr, i, j) => measureCtx.measureText(arr.slice(i, j).join('')).width;
  const hira = (c) => /[ぁ-ゖ]/.test(c), word = (c) => /[一-龯々〆ァ-ヴｦ-ﾟA-Za-z0-9０-９]/.test(c);
  const score = (a, b) => { // a と b のあいだで切るときの良さ(0は切ってはいけない)
    if (!b || NO_HEAD.includes(b) || '「『（【〔'.includes(a)) return 0;
    if (BREAK_AFTER.includes(a) || '「『（【〔'.includes(b)) return 3;
    if (hira(a) && word(b)) return 2;
    return 1;
  };
  const out = [];
  for (const para of String(str).split('\n')) {
    const arr = [...para]; let start = 0; const startLines = out.length;
    while (start < arr.length) {
      let end = start + 1;
      while (end < arr.length && W(arr, start, end + 1) <= maxW) end++;
      if (end >= arr.length) { out.push(arr.slice(start).join('').replace(/^[　 ]+/, '')); break; }
      // arr[start..end) が1行に入る。切る位置 k (k字目の前で切る) を、start+1..end の中から選ぶ
      let best = -1, bestS = 0;
      for (let k = end; k > start; k--) {
        const sc = score(arr[k - 1], arr[k]); if (!sc) continue;
        const enough = W(arr, start, k) >= maxW * 0.4;
        if (sc >= 2 && enough && sc > bestS) { best = k; bestS = sc; if (sc === 3) break; }
        if (best < 0 && sc === 1) { best = k; bestS = 0.5; } // いちばん後ろの「切ってよい所」を、予備として覚えておく
      }
      if (best < 0) { // 切ってよい所がない(句読点が続くなど)：入るだけ入れて、次の字を行の最後にぶら下げる
        best = end; while (best < arr.length && NO_HEAD.includes(arr[best])) best++;
      }
      out.push(arr.slice(start, best).join('').replace(/[　 ]+$/, '').replace(/^[　 ]+/, ''));
      start = best;
    }
    // 最後の行が1〜2文字だけになるときは、前の行から2文字送る(ぽつんと残らないように)
    if (out.length - startLines >= 2 && [...out[out.length - 1]].length <= 2 && [...out[out.length - 2]].length > 6) { const last = out.pop(), prev = [...out.pop()]; out.push(prev.slice(0, -2).join(''), prev.slice(-2).join('') + last); }
  }
  return out.join('\n');
}

// 吹き出し：角ばった四角に黒いふち。文字のまわりの余白は上下左右とも同じ(pop：ぽんと出る動き)
function drawBubble(scene, x, tipY, line, depth, pop, below = false) { // below：しっぽを上にして、指す所の下に出す
  const { width } = VIEW, PAD = 14;
  const txt = ja(scene, 0, 0, line, TYPE.body, '#2a1418', { wordWrap: { width: 260 }, align: 'center' }).setOrigin(0.5).setDepth(depth + 1);
  const w = Math.ceil(txt.width) + PAD * 2, h = Math.ceil(txt.height) + PAD * 2;
  const camX = scene.cameras.main.scrollX; // 戦いの画面ではカメラが動くので、見えている範囲の中に寄せる(前は画面の左上を基準にしていて、位置がずれた)
  const bx = Phaser.Math.Clamp(x, camX + w / 2 + 8, camX + width - w / 2 - 8), by = below ? tipY + 14 + h / 2 : tipY - 14 - h / 2;
  const edge = below ? by - h / 2 : by + h / 2, inset = below ? 2 : -2; // しっぽがつく辺
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0xf4ead8, 1).fillRect(bx - w / 2, by - h / 2, w, h).lineStyle(3, 0x000000, 1).strokeRect(bx - w / 2, by - h / 2, w, h);
  g.fillStyle(0xf4ead8, 1).fillTriangle(x - 9, edge + inset, x + 9, edge + inset, x, tipY); // しっぽ
  g.lineStyle(3, 0x000000, 1).lineBetween(x - 9, edge, x, tipY).lineBetween(x + 9, edge, x, tipY);
  txt.setPosition(bx, by);
  if (pop) {
    [g, txt].forEach((o) => { o.setScale(0.6); scene.tweens.add({ targets: o, scale: 1, duration: 120, ease: 'Back.easeOut' }); });
    g.setPosition(bx * 0.4, by * 0.4); // 拡大の中心を吹き出しの中心に合わせる
    scene.tweens.add({ targets: g, x: 0, y: 0, duration: 120, ease: 'Back.easeOut' });
  }
}

// キャラの色：共通の色に、キャラごとの明るさの倍率をかける(4人の明るさをそろえる)
function charTintOf(key) {
  const k = (C.look.charShade && C.look.charShade[key]) || 1, t = C.look.charTint;
  const ch = (v) => Math.min(255, Math.round(v * k));
  return (ch((t >> 16) & 255) << 16) | (ch((t >> 8) & 255) << 8) | ch(t & 255);
}

// 札の絵用：まわりに白いぼかしの光をつけた絵を作る。ぼかしが切れないよう、キャンバスを広げてから描く
// scale：札に出すときの倍率。ぼかしの広がりと濃さを、画面の上で同じに見えるようにそろえる
function glowTexture(scene, key, scale = 1) {
  const gk = `${key}__glow${Math.round(scale * 100)}`;
  if (scene.textures.exists(gk) || !scene.textures.exists(key)) return scene.textures.exists(gk) ? gk : key;
  const fr = scene.textures.getFrame(key, 0) || scene.textures.getFrame(key);
  const blur = 9 / scale; // 画面の上で約9ピクセルの広がり
  const w = fr.cutWidth, h = fr.cutHeight, pad = Math.ceil(blur * 2.2) + 4;
  const c = scene.textures.createCanvas(gk, w + pad * 2, h + pad * 2), ctx = c.getContext();
  ctx.shadowColor = 'rgba(255, 244, 232, 0.42)'; // 薄めの白い光
  ctx.shadowBlur = blur;
  for (let i = 0; i < 1; i++) ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, w, h, pad, pad, w, h); // 重ねて光を強める
  ctx.shadowBlur = 0; ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, w, h, pad, pad, w, h); // 最後に、くっきりした絵
  if (key.startsWith('chocolate')) c.setFilter(Phaser.Textures.FilterMode.NEAREST); // 小さなドット絵は、ぼかさずに拡大する
  c.refresh();
  return gk;
}

function ja(scene, x, y, str, size, color = '#d8c8a8', extra = {}) {
  const family = size >= 24 ? FONT_JA_TITLE : FONT_JA; // 大きな字は太い焔明朝
  const wrapW = extra.wordWrap && extra.wordWrap.width;
  const style = { fontFamily: family, fontSize: size, color, lineSpacing: Math.round(size * LINE), resolution: RES, ...extra };
  if (wrapW) delete style.wordWrap; // 折り返しは、行頭の句点を防ぐ自前の折り返しで行う
  const t = scene.add.text(x, y, wrapW ? jaWrap(str, size, family, wrapW, extra.fontStyle === 'bold') : str, style);
  if (wrapW) { const set = t.setText.bind(t); t.setText = (v) => set(jaWrap(v, size, family, wrapW, extra.fontStyle === 'bold')); }
  return t;
}

// ---------------------------------------------------------------- 読みこみ
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    const { width, height } = VIEW;
    // 直した絵を毎回読みこむように、名前のうしろに時刻をつける
    const v = `?v=${window.GUREN_BUILD || Date.now()}`;
    const orig = this.load.image.bind(this.load), origSheet = this.load.spritesheet.bind(this.load);
    this.load.image = (k, p) => orig(k, p + v);
    this.load.spritesheet = (k, p, cfg) => origSheet(k, p + v, cfg);
    const origAudio = this.load.audio.bind(this.load);
    this.load.audio = (k, p, cfg) => origAudio(k, typeof p === 'string' ? p + v : p, cfg); // 曲と効果音も、直したものを毎回読みこむ(前はブラウザが古い曲を使い続けていた)
    this.cameras.main.setOrigin(0, 0).setZoom(RES); // 読みこみ中はまだカメラが2倍になっていないので、ここで2倍にして画面の中央に出す
    const txt = en(this, width / 2, height / 2, 'LOADING...', 24).setOrigin(0.5);
    // 数字は、読みこみが速くても約2秒かけて0→100%へ進める(一瞬で消えないように)。読みこみ中は場面の時計が動かないので、ブラウザのタイマーを使う
    this.realP = 0; this.shownP = 0; this.shownDone = false;
    this.load.on('progress', (p) => { this.realP = p * 100; });
    this.loadTimer = setInterval(() => {
      this.shownP = Math.min(this.realP, this.shownP + 1.5); // 30ミリ秒ごとに最大1.5%ずつ
      if (txt.active) txt.setText(`LOADING... ${Math.floor(this.shownP)}%`);
      if (this.shownP >= 100) { clearInterval(this.loadTimer); setTimeout(() => { this.shownDone = true; if (this.onShown) this.onShown(); }, 300); } // 100%を少し見せてから
    }, 30);
    // タイトル画像は、assets/ui/title.png か title.jpg。無いときは文字のタイトルを出す
    this.load.on('loaderror', () => {});
    this.load.image('titleArtPng', 'assets/ui/title.png');
    this.load.image('titleArtJpg', 'assets/ui/title.jpg');
    this.load.image('book_icon', 'assets/ui/book_icon.png'); // 武器の図鑑の見出しの本
    this.load.image('ask_bg', 'assets/ui/ask_bg.jpg'); // 全画面を選ぶ小窓の背景(廃墟の壁)
    this.load.image('ask_panel', 'assets/ui/ask_panel.png'); // 小窓(さびた鉄板に貼られた古い羊皮紙)
    for (const ch of C.characters) {
      this.load.image(`knife_${ch.key}`, `assets/weapons/knife2_${ch.key}.png`); // 元の形のまま、刃を少し本物らしくした包丁(元の絵は knife_*.png に残してある)
    }
    // 歩く絵(横・下向き・上向き)。コマの大きさは src/sprites.js
    for (const [key, s] of Object.entries(window.GUREN_SPRITES)) {
      this.load.spritesheet(key, s.file, { frameWidth: s.w, frameHeight: s.h });
    }
    // 斧・ギロチン・短剣・剣は、毒入りチョコの画風で作り直した絵(_v2)。元の絵もフォルダに残してある
    this.load.image('sword', 'assets/weapons/sword_v2.png');
    for (const w of ['axe', 'guillotine']) this.load.image(w, `assets/weapons/${w}_v2.png`);
    for (const w of ['fan', 'kanabo']) this.load.image(w, `assets/weapons/${w}.png`);
    // メンバーカラーを少し入れた4パターン(tools/art/member_variants.py で作ったもの)
    for (const w of ['axe', 'guillotine', 'dagger', 'sword', 'fan', 'chocolate', 'axe_evo', 'fan_evo', 'guillotine_evo', 'sword_evo', 'dagger_evo']) {
      for (const ch of C.characters) this.load.image(`${w}_${ch.key}`, `assets/weapons/members/${w}_${ch.key}.png`);
    }
    // 最終進化版(LV5)の絵
    for (const w of ['dagger', 'cleaver', 'sword', 'axe', 'fan', 'guillotine', 'needle', 'syringe']) this.load.image(`${w}_evo`, `assets/weapons/${w}_evo.png`);
    // 必殺技のカットインに出す画像(assets/ui/special/<名前>.png。無いときは歩く絵を出す)
    for (const ch of C.characters) this.load.image(`special_${ch.key}`, `assets/ui/special/${ch.specialImage || `special_${ch.nameEn.toLowerCase()}.jpg`}`); // special_mona.jpg など
    this.load.image('crystal', 'assets/items/exp_gem.png'); // 経験値の宝石(赤い宝石)
    this.load.image('bagel', 'assets/items/bagel.png'); // 回復アイテム
    this.load.image('chest', 'assets/items/treasure_chest.png'); // 宝箱
    this.load.image('dagger', 'assets/weapons/dagger.png'); // 魔性の短剣は元の絵に戻した(サトシさんの判断)
    this.load.image('studio_logo', 'assets/ui/logo/studio_logo.png'); // ゲームスタジオのロゴ
    // 曲と効果音(tools/music/ のプログラムで作ったもの)
    this.load.audio('bgm_title', 'assets/audio/bgm_title.ogg'); // オルゴール風
    this.load.audio('bgm_battle', 'assets/audio/bgm_battle.ogg'); // パイプオルガン風
    for (const song of new Set(Object.values(EVO_SONG))) this.load.audio(`bgm_evo_${song}`, `assets/audio/${song}_organ_grand.ogg`); // 最終進化の曲
    for (const song of new Set(Object.values(EVO_SONG))) this.load.audio(`bgm_dict_${song}`, `assets/audio/${song}_musicbox_loop.ogg`); // 図鑑で流すオルゴールのループ版
    for (const k of ['slash', 'hit', 'gem', 'item', 'levelup', 'special', 'chest', 'hurt']) this.load.audio(k, `assets/audio/sfx/${k}.ogg`);
    this.load.image('blood_moon', 'assets/ui/special/blood_moon.jpg'); // 必殺技のときの赤い満月(写真風)
    this.load.image('fist', 'assets/weapons/fist.png'); // 凛花の拳(ナックル)
    this.load.image('scream', 'assets/weapons/scream.png'); // 百花の絶叫(叫ぶ口)
    this.load.image('chocolate', 'assets/weapons/chocolate.png'); // 毒々しい本命チョコ(作り直し 2026-12-02)
    // 作り直した札・武器の絵
    this.load.image('rose_card', 'assets/weapons/rose.png');
    this.load.image('rope_card', 'assets/weapons/rope.png');
    this.load.image('syringe_v2', 'assets/weapons/syringe_v2.png');
    this.load.image('cleaver_real', 'assets/weapons/cleaver_real.png');
    for (const k of ['stat_speed', 'stat_hp', 'stat_magnet']) this.load.image(k, `assets/ui/${k}.png`); // 強化の札の絵
    for (const s of ['op_mansion', 'op_case', 'op_procession', 'ed_moonset', 'ed_godfall']) this.load.image(`st_${s}`, `assets/story/${s}.jpg`); // 物語の場面の背景
    this.load.image('floor', 'assets/map/floor_hall.png');
    // ステージの床と小物
    for (const st of Object.values(C.stages)) {
      this.load.image(st.floor, `assets/stage/${st.floor}.png`);
      for (const p of st.props) this.load.image(`prop_${p}`, `assets/stage/props/${p}.png`);
    }
  }
  create() {
    for (const ch of C.characters) {
      // 1→2→3→4→3→2 と行って戻る順で再生する(4コマ目から1コマ目へ動きが飛ばないように)
      // 開く→そろう→開く→そろう の順(脚の開きを測って決めた順番。src/sprites.js の order)
      const ord = (k) => (window.GUREN_SPRITES[k] && window.GUREN_SPRITES[k].order) || [0, 1, 2, 3];
      this.anims.create({ key: `${ch.key}-walk`, frames: this.anims.generateFrameNumbers(ch.key, { frames: ord(ch.key) }), frameRate: 7, repeat: -1 });
      for (const dir of ['down', 'up']) {
        this.anims.create({ key: `${ch.key}-walk-${dir}`, frames: this.anims.generateFrameNumbers(`${ch.key}_${dir}`, { frames: ord(`${ch.key}_${dir}`) }), frameRate: 7, repeat: -1 });
      }
    }
    this.anims.create({ key: 'inquisitor-walk', frames: this.anims.generateFrameNumbers('inquisitor', { start: 0, end: 3 }), frameRate: 4, repeat: -1 });
    this.anims.create({ key: 'god-float', frames: this.anims.generateFrameNumbers('god', { start: 0, end: 3 }), frameRate: 3, repeat: -1 });
    this.anims.create({ key: 'knight-walk', frames: this.anims.generateFrameNumbers('knight', { start: 0, end: 3 }), frameRate: 4, repeat: -1 });
    this.anims.create({ key: 'executioner-walk', frames: this.anims.generateFrameNumbers('executioner', { start: 0, end: 3 }), frameRate: 4, repeat: -1 });
    // 火の玉(火刑の執行者が投げる)
    const fg = this.add.graphics();
    fg.fillStyle(0xff5010, 0.35).fillCircle(12, 12, 12).fillStyle(0xff8a20, 0.9).fillCircle(12, 12, 8).fillStyle(0xffe080, 1).fillCircle(12, 12, 4);
    fg.generateTexture('fireball', 24, 24); fg.destroy();
    this.anims.create({ key: 'angel-fly', frames: this.anims.generateFrameNumbers('angel', { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
    this.anims.create({ key: 'monk-walk', frames: this.anims.generateFrameNumbers('monk', { start: 0, end: 3 }), frameRate: 5, repeat: -1 });
    // 薔薇の花びら(短剣で刺したときに散る)
    const gfx = this.add.graphics();
    gfx.fillStyle(0xa01830, 1).fillEllipse(6, 4, 12, 7).fillStyle(0xd03048, 1).fillEllipse(5, 3, 6, 3);
    gfx.generateTexture('petal', 12, 8);
    // 岩の破片(凛花の大地の効果)
    gfx.clear().fillStyle(0x6a5a48, 1).fillTriangle(0, 7, 4, 0, 9, 6).fillStyle(0x8a7860, 1).fillTriangle(2, 6, 4, 2, 7, 5);
    gfx.generateTexture('rock', 10, 8);
    // 注射(美雨の必殺技)
    gfx.clear().fillStyle(0xe8e8f0, 1).fillRect(4, 0, 8, 22).fillStyle(0xc01020, 1).fillRect(5, 6, 6, 12).fillStyle(0xc0c0d0, 1).fillRect(7, 22, 2, 8).fillRect(2, 0, 12, 2);
    gfx.generateTexture('syringe', 16, 30);
    // 音の雷(百花の必殺技)：右を向いた稲妻の形。外側は水色の光、中心は白
    const boltShape = (s, ox, oy) => [[0, 9], [20, 3], [17, 10], [36, 2], [31, 12], [56, 8], [33, 16], [37, 9], [18, 17], [21, 11]]
      .map(([x, y]) => new Phaser.Geom.Point(ox + (x - 28) * s + 28, oy + (y - 9) * s + 12));
    gfx.clear().fillStyle(0x2a9fff, 0.35).fillPoints(boltShape(1.25, 0, 0), true); // 外側の光
    gfx.fillStyle(0x7fd8ff, 1).fillPoints(boltShape(1.0, 0, 0), true); // 水色の稲妻
    gfx.fillStyle(0xffffff, 1).fillPoints(boltShape(0.55, 0, 0), true); // 白い中心
    gfx.generateTexture('soundbolt', 60, 24);
    // 3択の札に出す、武器の小さな絵(プログラムで描く)
    const star = (cx, cy, r) => { const p = []; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); p.push(new Phaser.Geom.Point(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); } return p; };
    gfx.clear().lineStyle(3, 0x9a1a38, 1).strokeCircle(32, 32, 28).strokePoints(star(32, 32, 26), true); // ワインレッド(紫は凛花の色)
    gfx.generateTexture('pentagram_icon', 64, 64);
    // 水たまり(ホテルのステージ)
    // 水たまり(ホテルのステージ)：ふちが不規則で、床にしみた暗いふち・にぶい照り返し・細かな濡れの粒がある、写実的な水たまり。形のちがう3枚
    for (let v = 0; v < 3; v++) {
      const W = 220, H = 96, tex = this.textures.createCanvas(`puddle${v}`, W, H), cx = tex.getContext();
      const seed = [1.7, 3.1, 5.3][v], cxm = W / 2, cym = H / 2;
      const rad = (a) => 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 2) + 0.05 * Math.sin(a * 9 + seed * 3); // ふちのでこぼこ
      const shape = (k) => { cx.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, r = rad(a) * k; const x = cxm + Math.cos(a) * r * 92, y = cym + Math.sin(a) * r * 34; if (i) cx.lineTo(x, y); else cx.moveTo(x, y); } cx.closePath(); };
      cx.filter = 'blur(3px)'; shape(1.04); cx.fillStyle = 'rgba(2,3,6,0.7)'; cx.fill(); // 床にしみた、暗いふち
      cx.filter = 'blur(1px)'; shape(0.96);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(12,18,28,0.8)'); g.addColorStop(1, 'rgba(4,6,12,0.86)'); cx.fillStyle = g; cx.fill(); // 暗い水面
      cx.save(); shape(0.96); cx.clip(); cx.filter = 'blur(6px)';
      const hl = cx.createRadialGradient(cxm - 30, cym - 10, 2, cxm - 30, cym - 10, 60); hl.addColorStop(0, 'rgba(120,140,170,0.14)'); hl.addColorStop(1, 'rgba(120,140,170,0)'); cx.fillStyle = hl; cx.fillRect(0, 0, W, H); // 天井の明かりの、にぶい照り返し
      cx.filter = 'none';
      for (let i = 0; i < 3; i++) { cx.strokeStyle = `rgba(170,190,215,${0.10 - i * 0.025})`; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(cxm + 10, cym + 4, 30 + i * 18, 9 + i * 6, 0, 0, Math.PI * 2); cx.stroke(); } // かすかな波紋
      cx.restore();
      for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, r = rad(a) * (1.02 + Math.random() * 0.25); cx.fillStyle = `rgba(10,14,22,${0.25 + Math.random() * 0.3})`; cx.beginPath(); cx.arc(cxm + Math.cos(a) * r * 92, cym + Math.sin(a) * r * 34, 0.6 + Math.random() * 1.8, 0, Math.PI * 2); cx.fill(); } // まわりに散った、濡れの粒
      tex.refresh();
    }
    // 最終進化の火花：金色の4つの光の筋
    gfx.clear().fillStyle(0xffe080, 1).fillTriangle(8, 0, 10, 8, 6, 8).fillTriangle(8, 16, 10, 8, 6, 8).fillTriangle(0, 8, 8, 6, 8, 10).fillTriangle(16, 8, 8, 6, 8, 10).fillStyle(0xffffff, 1).fillCircle(8, 8, 2);
    gfx.generateTexture('spark', 16, 16);
    // 選ぶ印の炎(4コマ)：外側は深紅、内側は橙、芯は黄。コマごとに形を少しずつ変えて、メラメラ揺らす
    for (let f = 0; f < 4; f++) {
      const sway = [0, 1.5, -1, 0.8][f], tall = [0, 2, -1, 1][f];
      const flame = (w, h, c, a) => { gfx.fillStyle(c, a).fillEllipse(12, 26 - h * 0.35, w, h * 0.7).fillTriangle(12 - w / 2, 26 - h * 0.35, 12 + w / 2, 26 - h * 0.35, 12 + sway, 26 - h - tall); };
      gfx.clear(); flame(16, 22, 0xa01010, 0.9); flame(11, 16, 0xff5a10, 0.95); flame(6, 9, 0xffe070, 1);
      gfx.generateTexture(`flame${f}`, 24, 32);
    }
    this.anims.create({ key: 'flame', frames: [0, 1, 2, 3].map((f) => ({ key: `flame${f}` })), frameRate: 10, repeat: -1 }); // 選ぶ印の炎(絵を描いたあとに作る)
    // 魔性の磁石(宝石を全部引き寄せるアイテム)：深紅のU字に銀の先、まわりに赤い光
    gfx.clear().fillStyle(0xff3040, 0.25).fillCircle(20, 20, 20).lineStyle(9, 0x9a0a20, 1).beginPath().arc(20, 18, 10, Math.PI, 0, true).strokePath()
      .lineStyle(5, 0xd8203a, 1).beginPath().arc(20, 18, 10, Math.PI, 0, true).strokePath()
      .fillStyle(0xd8d8e0, 1).fillRect(5.5, 10, 9, 8).fillRect(25.5, 10, 9, 8);
    gfx.generateTexture('vacuum', 40, 40);
    // 守りの護符：金のふちの、紫の盾に十字の飾り
    gfx.clear().fillStyle(0xffd060, 0.25).fillCircle(20, 20, 20).fillStyle(0xc89a30, 1).fillPoints([{ x: 6, y: 6 }, { x: 34, y: 6 }, { x: 34, y: 20 }, { x: 20, y: 36 }, { x: 6, y: 20 }], true)
      .fillStyle(0x4a1a5a, 1).fillPoints([{ x: 9, y: 9 }, { x: 31, y: 9 }, { x: 31, y: 19 }, { x: 20, y: 32 }, { x: 9, y: 19 }], true).fillStyle(0xffd060, 1).fillRect(18.5, 12, 3, 14).fillRect(13, 16, 14, 3);
    gfx.generateTexture('guard_item', 40, 40);
    // 紅い魂：赤く光る、炎のような玉
    gfx.clear().fillStyle(0xff2040, 0.25).fillCircle(20, 22, 18).fillStyle(0xc01030, 1).fillCircle(20, 24, 11).fillTriangle(10, 22, 30, 22, 20, 2).fillStyle(0xff6070, 1).fillCircle(18, 23, 6).fillStyle(0xffffff, 0.9).fillCircle(16, 21, 2.5);
    gfx.generateTexture('soul_item', 40, 40);
    // 縄の札の絵：うねる2本の赤い縄。より合わせた筋(ななめのすじ)と、ほつれた先で「縄」に見せる
    gfx.clear();
    const ropePath = (x0, y0, x1, y1, ph) => { const pts = []; for (let i = 0; i <= 44; i++) { const t = i / 44, w = Math.sin(t * Math.PI * 2 + ph) * 4;
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); pts.push({ x: x0 + dx * t - dy / len * w, y: y0 + dy * t + dx / len * w }); } return pts; };
    const drawRope = (pts) => {
      gfx.lineStyle(10, 0x4a0510, 1).beginPath().moveTo(pts[0].x, pts[0].y); pts.forEach((q) => gfx.lineTo(q.x, q.y)); gfx.strokePath(); // ふちどり
      gfx.lineStyle(7, 0xb01830, 1).beginPath().moveTo(pts[0].x, pts[0].y); pts.forEach((q) => gfx.lineTo(q.x, q.y)); gfx.strokePath(); // 縄の本体
      for (let i = 1; i < pts.length - 1; i++) { // より合わせた筋：ななめに、明るい筋と暗い筋を交互に
        const a = pts[i - 1], c = pts[i + 1], tl = Math.hypot(c.x - a.x, c.y - a.y) || 1, tx = (c.x - a.x) / tl, ty = (c.y - a.y) / tl, nx = -ty, ny = tx;
        const q = pts[i], hi = i % 4 < 2;
        gfx.lineStyle(1.6, hi ? 0xe85a72 : 0x5a0818, 1).lineBetween(q.x + nx * 3.2 - tx * 1.6, q.y + ny * 3.2 - ty * 1.6, q.x - nx * 3.2 + tx * 1.6, q.y - ny * 3.2 + ty * 1.6);
      }
      [[pts[0], pts[2]], [pts[pts.length - 1], pts[pts.length - 3]]].forEach(([e, n]) => { // ほつれた先
        const ux = e.x - n.x, uy = e.y - n.y, ul = Math.hypot(ux, uy) || 1;
        for (let k = -1; k <= 1; k++) gfx.lineStyle(1.5, 0xd8384e, 1).lineBetween(e.x, e.y, e.x + ux / ul * 5 + -uy / ul * k * 3, e.y + uy / ul * 5 + ux / ul * k * 3);
      });
    };
    // 札の絵：真紅の毛糸の玉と、ほどけて伸びる1本の糸(縄が毛糸の動きになったので、絵も合わせた)
    gfx.clear().fillStyle(0x6a0a14, 1).fillCircle(30, 28, 20).fillStyle(0xb81c30, 1).fillCircle(29, 27, 17);
    // 巻いた糸の筋：玉の中を横切る線を、3つの向きで重ねる(玉の外にははみ出さない)
    [[0.5, 0xe04a60], [2.1, 0x8a0e20], [3.6, 0xf07080]].forEach(([rot, col], q) => {
      const ux = Math.cos(rot), uy = Math.sin(rot), nx = -uy, ny = ux;
      for (let k = -3; k <= 3; k++) { const d = k * 4 + q, hl = Math.sqrt(Math.max(0, 16 * 16 - d * d)); if (hl < 3) continue;
        gfx.lineStyle(1.5, col, 0.95).lineBetween(29 + nx * d - ux * hl, 27 + ny * d - uy * hl, 29 + nx * d + ux * hl, 27 + ny * d + uy * hl); }
    });
    gfx.lineStyle(2, 0x4a0610, 1).strokeCircle(29, 27, 17);
    gfx.lineStyle(2.5, 0xc81828, 1).beginPath().moveTo(44, 40).lineTo(50, 48).lineTo(46, 54).lineTo(56, 60).strokePath();
    gfx.generateTexture('rope_icon', 64, 64);
    gfx.clear(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; gfx.fillStyle(i % 2 ? 0xa01830 : 0xd03048, 1).fillEllipse(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18, 16, 10); } gfx.fillStyle(0x601020, 1).fillCircle(32, 32, 8);
    gfx.generateTexture('rose_icon', 64, 64);
    // 薔薇の花びら：丸く大きく、ふちが反った深紅の花びら(桜のような切れこみは無し)
    gfx.clear().fillStyle(0x330005, 1).fillEllipse(12, 11, 22, 18).fillStyle(0x510007, 1).fillEllipse(12, 10, 19, 15)
      .fillStyle(0x6c0009, 1).fillEllipse(11, 8, 14, 9).lineStyle(2, 0x930309, 0.9).beginPath().arc(12, 12, 9, Math.PI * 1.1, Math.PI * 1.9).strokePath();
    gfx.generateTexture('rosepetal', 24, 22);
    // 薔薇の札の絵：花びらを重ねた、真上から見た薔薇
    gfx.clear();
    for (let ring = 3; ring >= 0; ring--) {
      const n = 5 + ring, r = 6 + ring * 7;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + ring * 0.5; gfx.fillStyle(ring % 2 ? 0x9a0a20 : 0xc81a34, 1).fillEllipse(32 + Math.cos(a) * r * 0.6, 32 + Math.sin(a) * r * 0.6, r * 0.9 + 6, r * 0.7 + 5); }
    }
    gfx.fillStyle(0x5a0010, 1).fillCircle(32, 32, 5);
    gfx.generateTexture('rose_icon', 64, 64);
    gfx.clear().fillStyle(0x900010, 1).fillEllipse(16, 10, 30, 18).fillStyle(0xe02040, 1).fillEllipse(14, 9, 16, 8);
    gfx.generateTexture('bloodpetal', 32, 20);
    // 縫い針(もな)：右上向き。銀の針と、針の穴
    gfx.clear().lineStyle(4, 0xd8d8e0, 1).lineBetween(6, 58, 56, 8).lineStyle(2, 0xffffff, 1).lineBetween(8, 55, 52, 11).lineStyle(2, 0x606070, 1).strokeEllipse(12, 52, 6, 4);
    gfx.generateTexture('needle', 64, 64);
    // 拳(凛花)：衝撃の星
    gfx.clear().fillStyle(0xffe0a0, 1);
    { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 12 : 28; p.push(new Phaser.Geom.Point(32 + Math.cos(a) * r, 32 + Math.sin(a) * r)); } gfx.fillPoints(p, true); }
    gfx.fillStyle(0xffffff, 1).fillCircle(32, 32, 9);
    gfx.generateTexture('fist_icon', 64, 64);
    // 絶叫(百花)：水色の音の輪
    gfx.clear().lineStyle(4, 0x7fd8ff, 1).strokeCircle(32, 32, 26).lineStyle(3, 0x7fd8ff, 0.7).strokeCircle(32, 32, 17).lineStyle(2, 0xffffff, 1).strokeCircle(32, 32, 9);
    gfx.generateTexture('scream_icon', 64, 64);
    // 毒入りチョコは小さなドット絵(54×64)なので、拡大してもぼけないよう、ドットをそのまま大きくする
    for (const k of ['chocolate', ...C.characters.map((c) => `chocolate_${c.key}`)]) if (this.textures.exists(k)) this.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    gfx.destroy();
    this.onShown = () => { this.onShown = null; this.scene.start('Ask'); }; // 表示が100%になってから、全画面にするかを聞く小窓へ
    if (this.shownDone) this.onShown(); // 表示がもう100%になっていれば、すぐロゴへ
  }
}

// ---------------------------------------------------------------- 起動直後：全画面で遊ぶかを選ぶ小窓(ホラー調)
// ブラウザの決まりで、全画面はクリックやキーを押したときにしか切りかえられない。そこで最初に選んでもらう(ここで音も鳴らせるようになる)
class AskScene extends Phaser.Scene {
  constructor() { super('Ask'); }
  create() {
    const { width: W, height: H } = VIEW, cx = W / 2, cy = H / 2;
    // 背景：廃墟の館の、ひび割れて血の垂れた壁(暗く沈める)
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);
    if (this.textures.exists('ask_bg')) this.add.image(cx, cy, 'ask_bg').setDisplaySize(W, H).setTint(0x8a7a7a);
    this.add.rectangle(0, 0, W, H, 0x000000, 0.45).setOrigin(0);
    const vig = this.add.graphics(); // ふちを闇に溶かす
    for (let i = 0; i < 24; i++) vig.lineStyle(10, 0x000000, 0.045).strokeRect(i * 5, i * 4, W - i * 10, H - i * 8);
    // 小窓：さびた鉄板に貼られた、破れて焼けた古い羊皮紙
    const box = this.add.container(0, 0);
    const pw = 560, ph = 260, py = cy - 6;
    if (this.textures.exists('ask_panel')) box.add(this.add.image(cx, py, 'ask_panel').setDisplaySize(pw, ph).setTint(0xc8b8b0));
    else box.add(this.add.rectangle(cx, py, pw, ph, 0x1a1210));
    const title = en(this, cx, py - 78, 'Enter the Night', TYPE.h2, '#d8b8a8', { title: true, max: 50, shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 6, fill: true } }).setOrigin(0.5);
    box.add(title);
    box.add(ja(this, cx, py - 26, '全画面で、夜の館へ入りますか？', TYPE.h3, '#ece0cc', { stroke: '#000', strokeThickness: 4 }).setOrigin(0.5));
    box.add(ja(this, cx, py + 4, 'あとからでも、ポーズ画面の Settings で切りかえられます', TYPE.tiny, '#b0a090', { stroke: '#000', strokeThickness: 3 }).setOrigin(0.5));
    // 選んでいる方の下に、指でこすったような血のあと
    this.smear = this.add.graphics(); box.add(this.smear);
    this.choices = [{ label: '全画面で入る', full: true, x: cx - 118 }, { label: 'このまま入る', full: false, x: cx + 118 }];
    this.btns = this.choices.map((c, i) => {
      const t = ja(this, c.x, py + 62, c.label, TYPE.h3, '#cfc2b2', { stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.pick(i));
      t.on('pointerup', () => this.choose(i)); // 全画面は pointerup で切りかえる(ブラウザに断られにくい)
      box.add(t);
      return t;
    });
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 900 });
    // 古いフィルムの質感：粒子のざらつき・縦の傷・明かりのちらつき
    const nz = this.textures.createCanvas('ask_noise', 256, 256), nc = nz.getContext(), id = nc.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    nc.putImageData(id, 0, 0); nz.refresh();
    this.grain = this.add.tileSprite(0, 0, W, H, 'ask_noise').setOrigin(0).setAlpha(0.07).setBlendMode(Phaser.BlendModes.SCREEN);
    this.scratch = this.add.graphics();
    this.flicker = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0);
    this.title = title;
    this.pick(0);
    // キーは、ブラウザに直接つなぐ(全画面の切りかえを、キーを押したその場で行うため)
    this.onKey = (ev) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') this.pick(0);
      else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') this.pick(1);
      else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.choose(this.cursor); }
    };
    window.addEventListener('keydown', this.onKey);
    this.events.once('shutdown', () => { window.removeEventListener('keydown', this.onKey); if (this.textures.exists('ask_noise')) this.textures.remove('ask_noise'); });
  }

  update() {
    const { width: W, height: H } = VIEW;
    this.grain.setTilePosition(Math.random() * 256, Math.random() * 256);
    this.flicker.setFillStyle(0x000000, Math.random() < 0.06 ? 0.22 : 0.04);
    this.scratch.clear();
    if (Math.random() < 0.25) { const x = Math.random() * W; this.scratch.lineStyle(1, 0xd8d0c0, 0.08 + Math.random() * 0.12).lineBetween(x, 0, x + (Math.random() - 0.5) * 8, H); }
    this.title.setX(VIEW.width / 2 + (Math.random() < 0.03 ? (Math.random() - 0.5) * 6 : 0)); // ときどき、文字が一瞬ぶれる
  }

  pick(i) {
    this.cursor = i;
    this.btns.forEach((t, j) => t.setColor(j === i ? '#e8453a' : '#cfc2b2'));
    const t = this.btns[i], w = t.width + 40, x = t.x - w / 2, y = t.y + 4;
    this.smear.clear();
    for (let k = 0; k < 9; k++) { // かすれた、にじんだ血のすじ
      const yy = y + (Math.random() - 0.5) * 10, xx = x + Math.random() * 14, ww = w - Math.random() * 30;
      this.smear.fillStyle(0x4a0608, 0.18 + Math.random() * 0.2).fillRect(xx, yy, ww, 2 + Math.random() * 5);
    }
    for (let k = 0; k < 5; k++) this.smear.fillStyle(0x3a0406, 0.5).fillCircle(x + w * (0.1 + Math.random() * 0.85), y + 6 + Math.random() * 8, 1 + Math.random() * 2);
  }

  choose(i) {
    if (this.chosen) return;
    this.chosen = true;
    if (this.choices[i].full && !this.scale.isFullscreen) this.scale.startFullscreen();
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(620, () => this.scene.start('Logo'));
  }
}

// ---------------------------------------------------------------- スタジオのロゴ(起動して最初に、2秒ほど出す)
class LogoScene extends Phaser.Scene {
  constructor() { super('Logo'); }
  create() {
    const { width: W, height: H } = VIEW;
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);
    const logo = this.add.image(W / 2, H / 2, 'studio_logo').setAlpha(0);
    logo.setScale(Math.min(W, H) * 0.95 / Math.max(logo.width, logo.height)); // 新しいロゴは黒い余白が広いので、大きめに出す
    this.tweens.add({ targets: logo, alpha: 1, duration: 500 });
    let gone = false;
    const next = () => { if (gone) return; gone = true; this.cameras.main.fadeOut(400, 0, 0, 0); this.time.delayedCall(420, () => this.scene.start('Title')); };
    this.time.delayedCall(2000, next);
    this.input.once('pointerdown', next); // クリックかキーで飛ばせる
    this.input.keyboard.once('keydown', next);
  }
}

// ---------------------------------------------------------------- はじめの画面
class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    const { width, height } = VIEW;
    const artKey = ['titleArtPng', 'titleArtJpg'].find((k) => this.textures.exists(k));
    if (artKey) {
      // タイトル画像を、画面いっぱいに(はみ出た分は切る)
      const img = this.add.image(width / 2, height / 2, artKey);
      img.setScale(Math.max(width / img.width, height / img.height));
    } else {
      this.add.tileSprite(0, 0, width, height, 'floor').setOrigin(0).setTileScale(C.floorTileScale).setTint(0x775555);
      this.add.rectangle(0, 0, width, height, 0x000000, 0.45).setOrigin(0);
      en(this, width / 2, 130, 'PHANTOM SIITA', 56, '#f0e0c0').setOrigin(0.5);
      en(this, width / 2, 195, '~ GUREN NO NINGYOKAN ~', 28, '#e04040').setOrigin(0.5);
    }
    // 文字の配置：まん中にロゴ(絵)、その下に「始める」の案内を1つだけ。小さな操作(テスト・全画面)は、いちばん下の左右にそろえて置く
    const shade = this.add.graphics(); for (let k = 0; k < 8; k++) shade.fillStyle(0x000000, 0.06 + k * 0.04).fillRect(0, height - 64 + k * 8, width, 8); // 下を少し暗くして、小さな文字を読みやすく
    const prompt = en(this, width / 2, 452, (IS_TOUCH ? 'TAP TO START' : 'CLICK OR PRESS SPACE TO START'), TYPE.h3, '#f2e4d2', { max: 40, title: true, shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 8, fill: true } }).setOrigin(0.5); // ロゴのすぐ下
    this.sound.mute = !soundOn();
    playBgm(this, 'bgm_title', 0.45); // オルゴール風の曲
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // ゆっくり明滅
    // 全画面：右上の文字をクリックか F キーで切りかえ。始めるときに全画面でなければ、全画面にしてから始める
    // (ブラウザの決まりで、ページを開いただけでは全画面にできない。クリックやキーを押したときだけ切りかえられる)
    const fsLabel = () => `Fullscreen : ${this.scale.isFullscreen ? 'On' : 'Off'}${IS_TOUCH ? '' : '  [F]'}`;
    const fsText = en(this, width - 24, height - 22, fsLabel(), TYPE.tiny, '#c8b8a8', { max: 22, title: true }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true }); // いちばん下の右
    const toggleFs = () => { this.scale.toggleFullscreen(); this.time.delayedCall(150, () => fsText.setText(fsLabel())); };
    fsText.on('pointerdown', (p, x, y, ev) => { ev.stopPropagation(); toggleFs(); });
    this.input.keyboard.on('keydown-F', toggleFs);
    const onLeave = () => fsText.setText(fsLabel()); // Esc で全画面をぬけたときも、文字を合わせる
    this.scale.on('leavefullscreen', onLeave); this.events.once('shutdown', () => this.scale.off('leavefullscreen', onLeave));
    const go = () => { this.scene.start('Story', { cuts: STORY.opening(), next: { key: 'Select' } }); }; // オープニングを見てから選ぶ画面へ
    // テストステージ(武器のつり合いを試す場所)：T キーか、左下の文字をクリック
    const test = en(this, 24, height - 22, (IS_TOUCH ? 'Test Stage' : 'Test Stage [T]'), TYPE.tiny, '#c8b8a8', { max: 22, title: true }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true }); // いちばん下の左
    const goTest = () => this.scene.start('Select', { test: true });
    test.on('pointerdown', (p, x, y, ev) => { ev.stopPropagation(); goTest(); });
    this.input.keyboard.once('keydown-T', goTest);
    this.input.once('pointerdown', go);
    this.input.keyboard.once('keydown-SPACE', go);
    this.input.keyboard.once('keydown-ENTER', go);
  }
}

// ---------------------------------------------------------------- キャラクターを選ぶ画面
class SelectScene extends Phaser.Scene {
  constructor() { super('Select'); }
  // デザイン：札は「絵と名前」だけにしてすっきりさせ、性能や人物の説明は下の欄にまとめる。余白は8の倍数でそろえる
  create(data) {
    this.testMode = !!(data && data.test); // テストステージへ行くとき
    const { width, height } = VIEW;
    this.add.tileSprite(0, 0, width, height, 'floor').setOrigin(0).setTileScale(C.floorTileScale).setTint(0x664444);
    this.add.rectangle(0, 0, width, height, DS.bg, 0.78).setOrigin(0);
    // 見出し：左そろえ＋細い線。右上に小さく Back
    en(this, 64, 44, 'SELECT YOUR DOLL', TYPE.h2, DS.pri, { max: 40 }).setOrigin(0, 0.5);
    this.add.rectangle(64, 76, width - 128, 1, DS.line).setOrigin(0, 0.5);
    const back = en(this, width - 64, 46, 'BACK', TYPE.small, DS.sec, { max: 20 }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor(DS.pri)).on('pointerout', () => back.setColor(DS.sec)).on('pointerdown', () => this.scene.start('Title'));
    this.starting = false; // 前に選んだときの状態を消す
    this.input.enabled = true;
    this.index = this.registry.get('lastChar') ?? 0;
    this.cards = C.characters.map((ch, i) => this.makeCard(ch, i));
    // 下の欄：左に人物(独り言・説明)、右に性能(能力・必殺技・属性)
    // 欄の高さは、4人のうちいちばん長い文(独り言2行・人物の説明5行・必殺技の説明2行・属性の説明2行)が収まり、さらに余裕が残るように決めた
    const px = 64, py = 312, pw = width - 128, ph = 202; // 折り返しを言葉の区切りにしたら説明が5行になったので、余裕をとって高くした
    this.add.rectangle(px, py, pw, ph, DS.panel, 0.96).setOrigin(0).setStrokeStyle(1, DS.line);
    this.add.rectangle(px + 496, py + 24, 1, ph - 48, DS.line).setOrigin(0.5, 0); // 左右を分ける細い線(右の欄を広めに)
    this.infoMono = ja(this, px + 32, py + 20, '', TYPE.body, '#e6c4d4', { wordWrap: { width: 432 } }); // 独り言(出撃前の心の声)。長いときは折り返す
    this.infoProfile = ja(this, px + 32, py + 56, '', TYPE.tiny + 1, DS.sec, { wordWrap: { width: 432 }, lineSpacing: 7 }); // 人物の説明
    const rx = px + 520; // 右の欄：幅は約290
    this.statRows = STAT_LABELS.map(([k, label], r) => {
      const yy = py + 22 + r * 16;
      en(this, rx, yy, label, TYPE.tiny, DS.gold, { max: 14, fit: 70 }).setOrigin(0, 0.5);
      return Array.from({ length: 5 }, (_, p) => this.add.rectangle(rx + 84 + p * 22, yy, 18, 6, 0x2a1e1e).setOrigin(0, 0.5));
    });
    this.add.rectangle(rx, py + 86, 288, 1, DS.line).setOrigin(0, 0.5);
    en(this, rx, py + 102, 'SPECIAL', TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5);
    this.infoSpecial = ja(this, rx + 84, py + 102, '', TYPE.small, '#f08070').setOrigin(0, 0.5);
    this.infoSpecialDesc = ja(this, rx, py + 114, '', TYPE.tiny, DS.sec, { wordWrap: { width: 288 } });
    this.infoElementLabel = en(this, rx, py + 160, 'ELEMENT', TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5);
    this.infoElement = ja(this, rx + 84, py + 152, '', TYPE.tiny + 1, DS.pri, { wordWrap: { width: 204 } }); // 長いときは折り返す
    ja(this, width / 2, height - 14, (IS_TOUCH ? 'タップで選んで、もう一度タップで決定　　Back：タイトルへ戻る' : '左右キーで選んで、Enter かスペースで決定（カードをもう一度クリックしても始まります）　　Backspace：タイトルへ戻る'), TYPE.tiny, DS.ter).setOrigin(0.5);

    this.input.keyboard.on('keydown-LEFT', () => this.select((this.index + 3) % 4));
    this.input.keyboard.on('keydown-RIGHT', () => this.select((this.index + 1) % 4));
    this.input.keyboard.on('keydown-A', () => this.select((this.index + 3) % 4));
    this.input.keyboard.on('keydown-D', () => this.select((this.index + 1) % 4));
    this.input.keyboard.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard.on('keydown-SPACE', () => this.startGame());
    this.input.keyboard.on('keydown-BACKSPACE', () => this.scene.start('Title'));
    this.select(this.index);
  }

  makeCard(ch, i) {
    const w = 196, gap = 16, x0 = 64 + i * (w + gap), y0 = 96, h = 200, cx = x0 + w / 2; // 札は上96〜下296
    const bg = this.add.rectangle(x0, y0, w, h, DS.panel, 0.96).setOrigin(0).setStrokeStyle(1, DS.line).setInteractive({ useHandCursor: true });
    const accent = this.add.rectangle(cx, y0, 48, 3, DS.redN).setOrigin(0.5, 0).setAlpha(0); // 選んでいる札の上の赤い印
    const glow = this.add.ellipse(cx, y0 + 132, 64, 10, ch.color, 0.12).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD); // 選んだキャラの足元の光
    const spr = this.add.sprite(cx, y0 + 80, ch.key).setScale(0.74).setTint(charTintOf(ch.key));
    const name = en(this, cx, y0 + 160, ch.nameEn, TYPE.h3, DS.sec, { max: 30, fit: 180 }).setOrigin(0.5);
    en(this, cx, y0 + 184, `${ch.role}  /  ${ch.element}`, TYPE.tiny, DS.gold, { max: 14, fit: 180 }).setOrigin(0.5);
    bg.on('pointerdown', () => (this.index === i ? this.startGame() : this.select(i)));
    bg.on('pointerover', () => { if (this.index !== i) bg.setStrokeStyle(1, 0x6a4a3a); });
    bg.on('pointerout', () => { if (this.index !== i) bg.setStrokeStyle(1, DS.line); });
    return { ch, bg, spr, glow, accent, name };
  }

  select(i) {
    this.index = i;
    this.cards.forEach((c, j) => {
      const on = j === i;
      c.bg.setStrokeStyle(on ? 2 : 1, on ? DS.redN : DS.line);
      c.accent.setAlpha(on ? 1 : 0); c.glow.setAlpha(on ? 1 : 0); c.name.setColor(on ? DS.pri : DS.sec);
      if (on) c.spr.play(`${c.ch.key}-walk`, true); else { c.spr.anims.stop(); c.spr.setFrame(0); }
    });
    const ch = C.characters[i];
    this.infoMono.setText(ch.sortieLine);
    this.infoProfile.setText(ch.profile).setY(this.infoMono.y + this.infoMono.height + 10); // 独り言の長さに合わせて、説明を下げる
    this.statRows.forEach((cells, r) => cells.forEach((cell, p) => cell.setFillStyle(p < ch[STAT_LABELS[r][0]] ? ch.color : 0x2a1e1e)));
    this.infoSpecial.setText(ch.special);
    this.infoSpecialDesc.setText(ch.specialDesc || '');
    this.infoElement.setText(ch.elementDesc);
    const ey = this.infoSpecialDesc.y + this.infoSpecialDesc.height + 16; // 必殺技の説明の長さに合わせて、属性の行を下げる
    this.infoElementLabel.setY(ey); this.infoElement.setY(ey - 8);
  }

  // 決定したら、選んだ人のセリフを吹き出しで1秒出してから、戦う画面へ
  startGame() {
    if (this.starting) return;
    this.starting = true;
    const ch = C.characters[this.index];
    const card = this.cards[this.index];
    this.registry.set('lastChar', this.index);
    this.input.enabled = false; // 吹き出しのあいだは、ほかの操作を受けつけない
    this.showBubble(card.spr.x, card.spr.y + 56, ch.selectLine); // 吹き出しは足元の下に出す(上だと画面からはみ出すことがあったため)
    this.time.delayedCall(C.selectBubbleMs, () => this.scene.start('Game', { charKey: ch.key, test: this.testMode }));
  }

  showBubble(x, tipY, line) { drawBubble(this, x, tipY, line, 30, true, true); }
}

// ---------------------------------------------------------------- 戦う画面
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create(data) {
    const ch = charByKey(data && data.charKey);
    const S = C.stat;
    this.ch = ch;
    this.testMode = !!(data && data.test); // テストステージ
    this.elapsed = 0;
    this.kills = 0;
    this.level = 1;
    this.exp = 0;
    this.nextExp = C.exp.firstLevelExp;
    this.over = false;
    this.lastHitAt = -9999;
    this.spawnTimer = 0;
    this.spawnBudget = 0;
    this.knifeTimer = 0;

    // 強さ(5段階)をゲームの数字に直す
    this.stats = {
      speed: S.speedBase + S.speedPerLv * ch.speedLv,
      maxHp: C.player.maxHp,
      hp: C.player.maxHp,
      damageTakenMul: Math.max(0.3, 1 - S.defensePerLv * (ch.defenseLv - 3)),
      knifeInterval: C.knife.intervalMs * Math.max(0.3, 1 - S.attackPerLv * (ch.attackLv - 3)),
      knifeDamage: C.knife.damage * (1 + S.powerPerLv * (ch.powerLv - 3)),
      knifeCount: C.knife.count,
      knifePierce: C.knife.pierce,
      magnet: C.exp.magnetPx,
      hasCleaver: false,
      cleaverDamage: C.cleaver.damage * (1 + S.powerPerLv * (ch.powerLv - 3)),
      cleaverInterval: C.cleaver.intervalMs * Math.max(0.3, 1 - S.attackPerLv * (ch.attackLv - 3)),
      hasSword: false,
      swordDamage: C.sword.damage * (1 + S.powerPerLv * (ch.powerLv - 3)),
      swordInterval: C.sword.intervalMs * Math.max(0.3, 1 - S.attackPerLv * (ch.attackLv - 3)),
      swordRadius: C.sword.radius,
    };
    this.cleaverTimer = 0;
    this.swordTimer = 0;
    this.shufflesLeft = C.shufflesPerRun; // 3択の引き直しの残り回数
    this.extra = {}; // そのほかの武器(名前 → 強さ)
    this.wlv = { sig: 1 }; // 武器の段階(LV1〜LV5)。最初はキャラクターの固有武器だけ(LV1)
    this.evo = {}; // 最終進化(LV5)した武器
    this.enemyShots = new Set(); // 敵の弾(火の玉など)。消す武器がある
    this.lures = []; // 敵を誘い寄せる場所(毒入りの本命チョコ)
    this.guardUntil = 0; // 守る力アップのバフが続く時刻
    this.sig = { timer: 0, dmgMul: 1, rateMul: 1, rangeMul: 1 }; // 固有武器の強さ
    this.extraObjs = []; // 飛んでいる斧や番傘など、毎フレーム動かすもの
    this.cutin = false;
    this.special = 0; // 必殺技のゲージ
    this.specialFx = null;
    this.facing = 0; // 前の向き(最後に動いた向き)

    const { width, height } = VIEW;
    // 床：画面に固定し、カメラの動きに合わせて模様をずらす(どこまで行っても続く)
    this.stage = this.testMode ? null : C.stages[ch.key]; // テストステージは今の広間
    const floorKey = this.stage && this.textures.exists(this.stage.floor) ? this.stage.floor : 'floor';
    this.floorScale = floorKey === 'floor' ? C.floorTileScale : 1;
    this.floor = this.add.tileSprite(0, 0, width, height, floorKey).setOrigin(0).setScrollFactor(0).setTileScale(this.floorScale).setTint(this.stage ? this.stage.tint : C.look.floorTint);
    this.propChunks = new Map(); // 小物を散らした区画

    this.player = this.physics.add.sprite(0, 0, ch.key).setScale(C.player.scale).setDepth(10).setTint(charTintOf(ch.key));
    // 守る力アップのしるし：黄色い円をやめて、キャラのまわりに淡い光をまとわせ、浮き上がらせる(サトシさんの判断)
    this.guardGlow = this.player.preFX ? this.player.preFX.addGlow(0xfff0d0, 0, 0, false, 0.1, 10) : null;
    this.dir = 'side';
    this.fitPlayerBody();
    this.cameras.main.setScroll(this.player.x - VIEW.width / 2, this.player.y - VIEW.height / 2); // キャラを画面のまん中に(追いかけは update で)

    this.enemies = this.physics.add.group();
    this.knives = this.physics.add.group();
    this.crystals = this.physics.add.group();
    this.pickups = this.physics.add.group(); // 回復・磁石のアイテム

    this.physics.add.overlap(this.knives, this.enemies, (k, e) => this.onKnifeHit(k, e));
    this.physics.add.overlap(this.player, this.enemies, (p, e) => this.onTouchEnemy(e));
    this.physics.add.overlap(this.player, this.crystals, (p, c) => this.onPickCrystal(c));
    this.physics.add.overlap(this.player, this.pickups, (p, it) => this.onPickItem(it));

    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.makeDarkness();
    this.makeHud();
    if (this.testMode) this.setupTest();
    if (this.stage) { const t = en(this, VIEW.width / 2, 170, `Stage : ${this.stage.nameEn}`, 30, '#e8c8a8').setOrigin(0.5).setScrollFactor(0).setDepth(101).setAlpha(0); this.tweens.add({ targets: t, alpha: 1, duration: 600, yoyo: true, hold: 1400, onComplete: () => t.destroy() }); }
    this.sound.mute = !soundOn();
    playBgm(this, 'bgm_battle', 0.35); // パイプオルガン風の曲
    // P で、ポーズ画面を開く(Esc は使わない。全画面のときブラウザが「全画面をやめる」に使い、ポーズと重なってしまうため)
    this.input.keyboard.on('keydown-P', () => this.openPause());
    // スペースか K で必殺技
    this.input.keyboard.on('keydown-SPACE', () => this.useSpecial());
    this.input.keyboard.on('keydown-K', () => this.useSpecial());
    this.input.keyboard.on('keydown-F', () => this.scale.toggleFullscreen()); // F でフル画面の切りかえ
    this.input.keyboard.on('keydown-X', () => this.cycleSpeed()); // X で 1倍・2倍・4倍の切りかえ
    // テスト用：F2 で、9つの武器を全部持つ(斧や五芒陣などを、すぐ見たいとき用)
    this.input.keyboard.on('keydown-F2', () => {
      for (const [id, d] of Object.entries(WEAPON_DEFS)) if (!this.wlv[id]) { if (d.obtain) d.obtain(this); this.wlv[id] = 1; } // 固有武器は最初から持っている
      const t = en(this, VIEW.width / 2, 140, 'TEST : ALL WEAPONS', 20, '#ffe080').setOrigin(0.5).setScrollFactor(0).setDepth(101);
      this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
    });
  }

  // ステージの小物：カメラのまわりの区画に、決まった並びで散らす(同じ場所には、いつも同じ小物)。遠い区画は片づける
  updateStageProps() {
    if (!this.stage) return;
    const S = C.stageChunk, cam = this.cameras.main, ccx = Math.floor((cam.scrollX + cam.width / 2) / S), ccy = Math.floor((cam.scrollY + cam.height / 2) / S);
    for (let gx = ccx - 2; gx <= ccx + 2; gx++) for (let gy = ccy - 2; gy <= ccy + 2; gy++) {
      const k = `${gx},${gy}`;
      if (this.propChunks.has(k)) continue;
      let seed = (gx * 73856093) ^ (gy * 19349663) ^ 0x5bd1e995; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      const objs = [], [mn, mx] = C.stagePropsPerChunk, n = mn + Math.floor(rnd() * (mx - mn + 1));
      for (let i = 0; i < n; i++) {
        const p = this.stage.props[Math.floor(rnd() * this.stage.props.length)], x = (gx + rnd()) * S, y = (gy + rnd()) * S;
        if (Math.abs(x) < 80 && Math.abs(y) < 80) continue; // 始まりの場所には置かない
        const img = this.add.image(x, y, `prop_${p}`).setDepth(1).setScale(0.5 + rnd() * 0.25).setTint(0x403840).setFlipX(rnd() < 0.5); // 暗くして、床になじませる
        objs.push(img);
        const gc = C.propGlow[p];
        if (gc) { const gl = this.add.circle(x, y - 6, 36, gc, 0.12).setDepth(1).setBlendMode(Phaser.BlendModes.ADD); this.tweens.add({ targets: gl, alpha: 0.08, scale: 0.85, duration: 260 + rnd() * 300, yoyo: true, repeat: -1 }); objs.push(gl); } // ゆらめく光
      }
      if (this.stage.puddles) for (let i = 0; i < 2; i++) objs.push(this.add.image((gx + rnd()) * S, (gy + rnd()) * S, `puddle${Math.floor(rnd() * 3)}`).setDepth(0.5).setScale(0.55 + rnd() * 0.6).setFlipX(rnd() < 0.5)); // 水たまり(形のちがう3枚から)
      this.propChunks.set(k, objs);
    }
    for (const [k, objs] of this.propChunks) { const [gx, gy] = k.split(',').map(Number); if (Math.abs(gx - ccx) > 3 || Math.abs(gy - ccy) > 3) { objs.forEach((o) => { this.tweens.killTweensOf(o); o.destroy(); }); this.propChunks.delete(k); } }
  }

  // 画面のふちを暗くし、主人公のまわりだけろうそくのように明るく見せる
  makeDarkness() {
    const { width, height } = VIEW;
    const key = 'darkness';
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, width, height);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(width / 2, height / 2, C.look.lightRadius * 0.4, width / 2, height / 2, Math.hypot(width, height) / 2);
      g.addColorStop(0, 'rgba(10,4,8,0)');
      g.addColorStop(0.35, `rgba(10,4,8,${C.look.darkness * 0.45})`);
      g.addColorStop(1, `rgba(10,4,8,${C.look.darkness})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      tex.refresh();
    }
    const dark = this.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(50);
    // ろうそくの火のように、明るさが少しゆらぐ
    this.tweens.add({ targets: dark, alpha: 0.9, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // デザイン：入る文を洗い出して決めた(名前5字・体力「1000000 / 1000000」・必殺技「Special Ready x3 [Space]」・属性の説明21字・時間「4:59 / 5:00」・倒した数5けた)。
  // 左上＝自分のこと(名前・属性・体力・必殺技)、まん中＝時間、右上＝成績と操作。字の大きさは3段階、色は図鑑と同じ決まり
  makeHud() {
    const { width, height } = VIEW;
    const fix = (o) => o.setScrollFactor(0).setDepth(100);
    // 上のふちの経験値の線(細く、金色)
    fix(this.add.rectangle(0, 0, width, 5, 0x1a1012).setOrigin(0));
    this.hudExp = fix(this.add.rectangle(0, 0, 0, 5, 0xd8b060).setOrigin(0));
    // 上の帯：盤面とHUDを分ける、うすい影
    for (let k = 0; k < 6; k++) fix(this.add.rectangle(0, 5 + k * 14, width, 14, 0x000000, 0.32 - k * 0.05).setOrigin(0));
    // 左上：名前と属性
    const lx = 24;
    this.hudName = fix(en(this, lx, 28, this.ch.nameEn, TYPE.h3, DS.pri, { max: 28, fit: 160 }).setOrigin(0, 0.5));
    this.hudElem = fix(en(this, lx + 100, 30, '', TYPE.tiny, DS.gold, { max: 14, fit: 170 }).setOrigin(0, 0.5));
    // 体力
    fix(this.add.rectangle(lx, 50, 204, 10, 0x000000, 0.7).setOrigin(0));
    this.hudHp = fix(this.add.rectangle(lx + 2, 52, 200, 6, 0xc02838).setOrigin(0));
    this.hudHpText = fix(en(this, lx + 214, 55, '', TYPE.tiny, DS.sec, { max: 14, fit: 120 }).setOrigin(0, 0.5));
    // 必殺技のゲージ：3つのマス(1マス＝1回分)。たまった分だけ、左のマスから順に満ちる
    fix(this.add.rectangle(lx, 66, 204, 8, 0x000000, 0.7).setOrigin(0));
    this.hudSpCells = [0, 1, 2].map((i) => fix(this.add.rectangle(lx + 2 + i * 67, 68, 0, 4, 0xffd040).setOrigin(0)));
    [1, 2].forEach((i) => fix(this.add.rectangle(lx + 2 + i * 67 - 1, 66, 2, 8, 0x000000, 1).setOrigin(0))); // マスの区切り
    this.hudSp = this.hudSpCells[0];
    this.hudSpText = fix(en(this, lx + 214, 70, 'SPECIAL', TYPE.tiny, DS.sec, { max: 14, fit: 170 }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true }));
    this.hudSpText.on('pointerdown', () => this.useSpecial());
    // 属性の効き方(日本語の説明は小さく、目立たせすぎない)
    this.hudElemDesc = fix(ja(this, lx, 92, '', TYPE.tiny, DS.sec, { stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5));
    // まん中：時間
    this.hudTime = fix(en(this, width / 2, 30, '', TYPE.h3, DS.pri, { max: 30 }).setOrigin(0.5));
    // 右上：レベル・倒した数・ポーズ・倍速
    this.hudLevel = fix(en(this, width - 24, 28, 'LV 1', TYPE.h3, DS.pri, { max: 28, fit: 150 }).setOrigin(1, 0.5));
    this.hudKills = fix(en(this, width - 24, 54, 'KILLS 0', TYPE.tiny, DS.sec, { max: 14, fit: 150 }).setOrigin(1, 0.5));
    const pauseBtn = fix(en(this, width - 24, 74, (IS_TOUCH ? '❚❚ PAUSE' : '❚❚ PAUSE [P]'), TYPE.tiny, DS.ter, { max: 14, fit: 150 }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true }));
    pauseBtn.on('pointerover', () => pauseBtn.setColor(DS.pri));
    pauseBtn.on('pointerout', () => pauseBtn.setColor(DS.ter));
    pauseBtn.on('pointerdown', () => this.openPause());
    this.hudSpeed = fix(en(this, width - 24, 94, `▶▶ SPEED x${window.gurenSpeed || 1}${IS_TOUCH ? '' : '  [X]'}`, TYPE.tiny, (window.gurenSpeed || 1) > 1 ? '#ffd060' : DS.ter, { max: 14, fit: 160 }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true })); // 今の速さ(クリックか X で 1倍・2倍・4倍)
    this.hudSpeed.on('pointerdown', () => this.cycleSpeed());
    // 下：操作の案内(細い帯に、小さく)
    fix(this.add.rectangle(0, height - 32, width, 32, 0x000000, 0.5).setOrigin(0));
    fix(en(this, width / 2, height - 16, (IS_TOUCH ? 'MOVE : 左下スティック          SPECIAL : 右下ボタン' : 'MOVE : WASD / ARROWS          SPECIAL : SPACE          SPEED : X'), TYPE.tiny, DS.sec, { max: 20, fit: 900 }).setOrigin(0.5)); // 読める大きさ・明るさに(14→20px)
    this.setHudChar();
    // ボスが画面の外にいるとき、画面のふちに出す矢印(ボスのいる方向を指す)
    const arrow = this.add.graphics();
    arrow.fillStyle(0x000000, 0.6).fillTriangle(30, 0, -18, -21, -18, 21); // 影
    arrow.fillStyle(0xe0594a, 1).fillTriangle(26, 0, -15, -17, -15, 17).lineStyle(2, 0x2a0606, 1).strokeTriangle(26, 0, -15, -17, -15, 17);
    this.bossPtrArrow = arrow;
    this.bossPtrLabel = en(this, 0, 0, 'BOSS', TYPE.tiny, '#ff8070', { max: 22 }).setOrigin(0.5);
    this.bossPtr = fix(this.add.container(0, 0, [arrow, this.bossPtrLabel])).setVisible(false);
  }

  // ボスが画面の外にいるときだけ、画面のふち(見えている範囲の内側)に矢印を出し、ボスの方向へ向ける。近づくほど少し大きく、脈打つ
  updateBossPointer() {
    if (!this.bossPtr) return;
    const e = this.boss, cam = this.cameras.main, W = VIEW.width, H = VIEW.height;
    if (!e || !e.active || this.over) { this.bossPtr.setVisible(false); return; }
    const sx = e.x - cam.scrollX, sy = e.y - cam.scrollY, m = 24;
    if (sx > -m && sx < W + m && sy > -m && sy < H + m) { this.bossPtr.setVisible(false); return; } // 画面の中に見えている
    const L = 48, R = W - 48, T = 124, Bt = H - 64; // 矢印を置ける範囲(上は表示の帯、下は操作の案内をよける)
    const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
    const t = Math.min(dx > 0 ? (R - cx) / dx : dx < 0 ? (L - cx) / dx : Infinity, dy > 0 ? (Bt - cy) / dy : dy < 0 ? (T - cy) / dy : Infinity);
    const px = cx + dx * t, py = cy + dy * t, ang = Math.atan2(dy, dx);
    const dist = Math.hypot(dx, dy), k = Phaser.Math.Clamp(1.3 - dist / 1600, 0.85, 1.25) * (1 + Math.sin(this.time.now / 160) * 0.08);
    this.bossPtr.setVisible(true).setPosition(px, py);
    this.bossPtrArrow.setRotation(ang).setScale(k);
    this.bossPtrLabel.setPosition(-Math.cos(ang) * 44, -Math.sin(ang) * 40); // 文字は矢印の内側(画面のまん中寄り)に
  }

  // テストステージ：数字キーで武器や敵を増やし、1秒あたりのダメージ(DPS)を見て、つり合いを確かめる
  setupTest() {
    const { width, height } = VIEW;
    this.dmgLog = [];
    this.stats.maxHp = 99999; this.stats.hp = 99999;
    const help = '[1] All weapons  [2] All LV+1  [3] Evolve all  [4] Level up  [5] +Executioner  [6] +Angel  [7] +Monk x10  [8] +Knight  [9] Mid Boss  [B] Final Boss  [0] Spawn';
    en(this, width / 2, height - 52, help, 13, '#ffd060').setOrigin(0.5).setScrollFactor(0).setDepth(101);
    this.testText = en(this, width - 16, 104, '', 16, '#ffd060').setOrigin(1, 0).setScrollFactor(0).setDepth(101);
    const say = (m) => { const t = en(this, width / 2, 140, m, 20, '#ffe080').setOrigin(0.5).setScrollFactor(0).setDepth(101); this.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 400, onComplete: () => t.destroy() }); };
    const lvAll = (toMax) => {
      for (let n = 0; n < (toMax ? 5 : 1); n++) {
        const done = new Set();
        for (const u of weaponUpgrades(this)) { if (!u.isNew && !done.has(u.weaponName)) { done.add(u.weaponName); u.apply(this.stats, this); } }
      }
    };
    const K = this.input.keyboard;
    K.on('keydown-ONE', () => { for (const [id, d] of Object.entries(WEAPON_DEFS)) if (!this.wlv[id]) { if (d.obtain) d.obtain(this); this.wlv[id] = 1; } say('All weapons'); });
    K.on('keydown-TWO', () => { lvAll(false); say('All LV +1'); });
    K.on('keydown-THREE', () => { lvAll(true); say('Evolve all'); });
    K.on('keydown-FOUR', () => { this.scene.pause(); this.scene.launch('LevelUp', { game: this }); });
    K.on('keydown-FIVE', () => { for (let i = 0; i < 3; i++) this.spawnExecutioner(); say('+3 Executioner'); });
    K.on('keydown-SIX', () => { for (let i = 0; i < 3; i++) this.spawnAngel(); say('+3 Angel'); });
    K.on('keydown-NINE', () => { this.spawnBoss('inquisitor'); say('Mid Boss'); });
    K.on('keydown-B', () => { this.spawnBoss('god'); say('Final Boss'); });
    K.on('keydown-EIGHT', () => { for (let i = 0; i < 3; i++) this.spawnKnight(); say('+3 Knight'); });
    K.on('keydown-SEVEN', () => { for (let i = 0; i < 10; i++) this.spawnMonk(); say('+10 Monk'); });
    K.on('keydown-ZERO', () => { this.testNoSpawn = !this.testNoSpawn; say(this.testNoSpawn ? 'Spawn OFF' : 'Spawn ON'); });
  }

  // テストの表示：この5秒の、1秒あたりのダメージ
  updateTest() {
    const now = this.time.now;
    while (this.dmgLog.length && this.dmgLog[0][0] < now - 5000) this.dmgLog.shift();
    const dps = this.dmgLog.reduce((a, d) => a + d[1], 0) / 5;
    const lv = Object.entries(this.wlv).map(([k, v]) => `${k} ${v}`).join('  ');
    this.testText.setText(`TEST STAGE   DPS ${dps.toFixed(1)}   Enemies ${this.enemies.countActive()}\n${lv}`);
  }

  // 画面の上の、キャラごとの表示(名前・必殺技ゲージの色・属性)
  setHudChar() {
    const EL = { WIND: '風', FIRE: '炎', EARTH: '大地', WATER: '水' };
    this.hudName.setText(this.ch.nameEn);
    this.hudSpCells.forEach((c) => c.setFillStyle(0xffd040)); // 必殺技のゲージは黄色(サトシさんの判断)
    this.hudElem.setText(`ELEMENT : ${this.ch.element}  LV ${this.wlv && this.wlv.sig || 1}${this.evo && this.evo.sig ? '+' : ''}`).setColor('#' + this.ch.color.toString(16).padStart(6, '0'));
    this.hudElemDesc.setText(this.ch.elementDesc.replace(/^.+?：/, `${EL[this.ch.element]}：`));
    this.hudElem.setX(this.hudName.x + this.hudName.width + 12); // 属性の印は、名前のすぐ右
  }

  // 途中でキャラを変える。強化(レベルアップで選んだもの)と武器はそのまま引きつぎ、
  // 速さ・守り・攻撃の間かく・威力は、新しいキャラの強さとの比でかけ直す
  swapCharacter(key) {
    const old = this.ch, ch = charByKey(key), S = C.stat, s = this.stats;
    if (!ch || ch.key === old.key) return;
    this.endSpecial();
    const spd = (c) => S.speedBase + S.speedPerLv * c.speedLv;
    const def = (c) => Math.max(0.3, 1 - S.defensePerLv * (c.defenseLv - 3));
    const atk = (c) => Math.max(0.3, 1 - S.attackPerLv * (c.attackLv - 3));
    const pow = (c) => 1 + S.powerPerLv * (c.powerLv - 3);
    s.speed *= spd(ch) / spd(old);
    s.damageTakenMul *= def(ch) / def(old);
    for (const k of ['knifeInterval', 'cleaverInterval', 'swordInterval']) s[k] *= atk(ch) / atk(old);
    for (const k of ['knifeDamage', 'cleaverDamage', 'swordDamage']) s[k] *= pow(ch) / pow(old);
    this.ch = ch;
    this.sig.timer = 0; // 固有武器は新しいキャラのものに(段階とLV5の進化は引きつぐ)
    this.player.anims.stop();
    this.player.setTexture(ch.key, 0).setFlipX(false).setTint(charTintOf(ch.key));
    this.dir = 'side';
    this.fitPlayerBody();
    this.setHudChar();
    const t = en(this, this.player.x, this.player.y - 70, 'CHANGE!', 18, '#' + ch.color.toString(16).padStart(6, '0')).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    this.lastHitAt = this.time.now; // 変えた直後は、少しのあいだ無敵
  }

  // 安全装置：1コマの処理の途中でエラーが起きても、ゲーム全体を止めずに次のコマへ進む。起きたエラーは画面の左下に小さく残し、ブラウザの記録(コンソール)にも出す
  update(time, delta) {
    try { this.updateMain(time, delta); }
    catch (err) {
      this.errCount = (this.errCount || 0) + 1;
      if (this.errCount <= 3 || this.errCount % 120 === 0) console.error('[紅蓮の人形館] 1コマの処理でエラー', this.errCount, err);
      const msg = `ERROR x${this.errCount} at ${fmtTime(this.elapsed || 0)} : ${(err && err.message) || err}`;
      if (!this.errText) this.errText = this.add.text(12, VIEW.height - 44, '', { fontFamily: 'monospace', fontSize: 11, color: '#ff8080', resolution: RES }).setScrollFactor(0).setDepth(130);
      this.errText.setText(msg.slice(0, 140));
    }
  }

  updateMain(time, delta) {
    if (this.over || this.cutin) return; // カットインのあいだは、ゲームの時間を止める
    this.elapsed += delta / 1000;

    this.movePlayer();
    { const cam = this.cameras.main, k = 1 - Math.pow(0.85, delta / 16.67); // なめらかにキャラを追う
      cam.scrollX += (this.player.x - VIEW.width / 2 - cam.scrollX) * k; cam.scrollY += (this.player.y - VIEW.height / 2 - cam.scrollY) * k; }
    if (this.specialFx && this.specialFx.update) this.specialFx.update(this.time.now, delta);
    this.floor.setTilePosition(this.cameras.main.scrollX / this.floorScale, this.cameras.main.scrollY / this.floorScale);
    this.updateStageProps();

    // 敵を出す：1秒あたりの数が、時間とともに加速して増える(指数のカーブ)
    if (this.spawnTimer < 1e8 && !(this.testMode && this.testNoSpawn)) { // 確かめ用に止めているときは出さない
      const t = Math.min(1, this.elapsed / C.timeLimitSec);
      const perSec = C.spawn.startPerSec * Math.pow(C.spawn.endPerSec / C.spawn.startPerSec, t);
      this.spawnBudget = (this.spawnBudget || 0) + perSec * (delta / 1000);
      while (this.spawnBudget >= 1) {
        this.spawnBudget -= 1;
        const r = Math.random(); let acc = 0; // 出てくる時期になった敵だけ、割合を足していく
        if (this.elapsed >= C.knight.startSec && r < (acc += C.knight.share)) this.spawnKnight();
        else if (this.elapsed >= C.executioner.startSec && r < (acc += C.executioner.share)) this.spawnExecutioner();
        else if (this.elapsed >= C.angel.startSec && r < (acc += C.angel.share)) this.spawnAngel();
        else this.spawnMonk();
      }
    }

    // 敵を動かす
    const px = this.player.x, py = this.player.y, now = this.time.now;
    this.enemies.children.iterate((e) => {
      if (!e || !e.active) return;
      this.updateEnemyElement(e, now);
      if (!e.active) return;
      if (e.frozenUntil > now || e.boundUntil > now || e.stunUntil > now) e.setVelocity(0, 0); // 凍っている・縛られている・しびれているあいだは動かない
      else if (e.knockUntil > now) { /* 押し返されているあいだは、そのまま飛ぶ */ }
      else if (this.lures.length && this.lures.some((l) => Phaser.Math.Distance.Between(e.x, e.y, l.x, l.y) < l.r)) {
        const l = this.lures.find((q) => Phaser.Math.Distance.Between(e.x, e.y, q.x, q.y) < q.r);
        this.physics.moveTo(e, l.x, l.y, (e.kind === 'angel' ? C.angel.speed : C.monk.speed) * 1.3); // 甘い香りに誘われる
      }
      else if (e.kind === 'angel') this.moveAngel(e, px, py, now);
      else if (e.kind === 'executioner') this.moveExecutioner(e, px, py, now);
      else if (e.kind === 'knight') this.physics.moveTo(e, px, py, C.knight.speed);
      else if (e.kind === 'inquisitor') this.moveInquisitor(e, px, py, now);
      else if (e.kind === 'god') this.moveGod(e, px, py, now);
      else this.physics.moveTo(e, px, py, C.monk.speed);
      e.setFlipX(e.kind === 'angel' ? e.body.velocity.x < 0 : px < e.x);
      // 遠くへ離れすぎた敵は、まわりに出し直す
      if (!e.boss && Phaser.Math.Distance.Between(e.x, e.y, px, py) > 1100) this.placeAround(e);
    });

    // 固有武器(近接攻撃)
    this.sig.timer -= delta;
    if (this.sig.timer <= 0) this.sig.timer = this.fireSignature() ? C.signature[this.ch.key].intervalMs * this.sig.rateMul * this.attackFactor() : 100;
    // ナイフ(手に入れたら投げる)
    if (this.wlv.knife) {
      this.knifeTimer -= delta;
      if (this.knifeTimer <= 0) this.knifeTimer = this.throwKnives() ? this.stats.knifeInterval : 100;
    }

    // 魔性の短剣で突く
    if (this.stats.hasCleaver) { // 喰らいの包丁
      this.cleaverTimer -= delta;
      if (this.cleaverTimer <= 0) this.cleaverTimer = this.stabCleaver() ? this.stats.cleaverInterval : 100;
    }
    if (this.stats.hasSword) { // 亡霊君主の剣
      this.swordTimer -= delta;
      if (this.swordTimer <= 0) this.swordTimer = this.swingSword() ? this.stats.swordInterval : 100;
    }
    // そのほかの武器
    for (const [id, w] of Object.entries(this.extra)) {
      w.timer -= delta;
      if (w.timer <= 0) w.timer = this.fireExtra(id, w) ? C.weapons[id].intervalMs * w.rateMul * this.attackFactor() : 100;
    }
    this.extraObjs = this.extraObjs.filter((o) => o.update(this.time.now, delta / 1000));
    const guarding = this.time.now < this.guardUntil;
    if (this.guardGlow) this.guardGlow.outerStrength = guarding ? 2.2 + Math.sin(this.time.now / 260) * 0.6 : 0; // ゆっくり息をするように光る

    // 包丁が届く長さを過ぎたら消す
    this.knives.children.iterate((k) => {
      if (k && k.active && Phaser.Math.Distance.Between(k.x, k.y, k.startX, k.startY) > C.knife.rangePx) k.destroy();
    });

    this.pickups.children.iterate((it) => { if (it && it.active && this.time.now > it.expireAt) it.destroy(); });
    if (this.elapsed >= (this.nextChestSec || C.items.chest.everySec)) { // 宝箱：一定の時間ごとに、少しはなれた所に出る
      this.nextChestSec = this.elapsed + C.items.chest.everySec;
      const a = Math.random() * Math.PI * 2; this.dropItem(this.player.x + Math.cos(a) * 220, this.player.y + Math.sin(a) * 150, 'chest');
    }
    // 経験の玉を引き寄せる
    this.crystals.children.iterate((c) => {
      if (!c || !c.active) return;
      if (c.pulled || Phaser.Math.Distance.Between(c.x, c.y, px, py) < this.stats.magnet) {
        c.pulled = true;
        this.physics.moveTo(c, px, py, c.vacuumed ? 900 : 380); // 磁石で引いたものは速く
      }
    });

    this.hudTime.setText(`${fmtTime(this.elapsed)} / ${fmtTime(C.timeLimitSec)}`);
    if (!this.testMode) { // ボスは決まった時間に出る
      this.bossDone = this.bossDone || {};
      C.inquisitor.atSec.forEach((t) => { if (this.elapsed >= t && !this.bossDone['inq' + t]) { this.bossDone['inq' + t] = true; this.spawnBoss('inquisitor'); } });
      if (this.elapsed >= C.god.atSec && !this.bossDone.god) { this.bossDone.god = true; this.spawnBoss('god'); }
    }
    this.updateBossBar();
    this.updateBossPointer();
    if (this.elapsed >= C.timeLimitSec && !this.testMode) this.finish(true);
    this.updateHud();
    if (this.testMode) this.updateTest();
  }

  movePlayer() {
    const k = this.keys;
    let vx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let vy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (vx && vy) { vx *= Math.SQRT1_2; vy *= Math.SQRT1_2; }
    this.player.setVelocity(vx * this.stats.speed, vy * this.stats.speed);
    if (vx || vy) {
      this.facing = Math.atan2(vy, vx);
      // 上下の動きのほうが大きいときは、上向き・下向きの絵にする
      const dir = Math.abs(vy) > Math.abs(vx) + 0.01 ? (vy < 0 ? 'up' : 'down') : 'side';
      const key = dir === 'side' ? `${this.ch.key}-walk` : `${this.ch.key}-walk-${dir}`;
      this.player.anims.play(key, true);
      if (dir === 'side') this.player.setFlipX(vx < 0); else this.player.setFlipX(false);
      if (dir !== this.dir) { this.dir = dir; this.fitPlayerBody(); }
    } else {
      this.player.anims.stop();
      this.player.setFrame(0);
    }
    // 無敵のあいだは点滅
    const inv = this.time.now - this.lastHitAt < C.player.invincibleMs;
    this.player.setAlpha(inv && Math.floor(this.time.now / 80) % 2 ? 0.4 : 1);
  }

  // 絵の大きさが向きで少しちがうので、当たり判定を足元に合わせ直す
  fitPlayerBody() {
    const f = this.player.frame;
    this.player.body.setSize(f.width * 0.45, 56).setOffset(f.width * 0.275, f.height - 64);
  }

  placeAround(e) {
    const { width, height } = VIEW;
    const r = Math.hypot(width, height) / 2 + 40;
    const a = Math.random() * Math.PI * 2;
    e.setPosition(this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r);
  }

  spawnMonk() {
    if (this.enemies.countActive() >= C.spawn.maxEnemies) return;
    const e = this.enemies.create(0, 0, 'monk').setScale(C.monk.scale).setDepth(5);
    this.placeAround(e);
    e.body.setSize(48, 64).setOffset(19, 56);
    e.setTint(C.look.monkTint);
    e.hp = C.monk.hp * (1 + C.monk.hpGrowthPerMin * (this.elapsed / 60));
    e.play('monk-walk');
    e.anims.setProgress(Math.random());
  }

  spawnAngel() {
    if (this.enemies.countActive() >= C.spawn.maxEnemies) return;
    const A = C.angel;
    const e = this.enemies.create(0, 0, 'angel').setScale(A.scale).setDepth(6);
    this.placeAround(e);
    e.body.setSize(60, 70).setOffset(41, 40);
    e.kind = 'angel'; e.baseTint = 0xffffff; // 絵そのものをくすませたので、色は足さない e.setTint(e.baseTint);
    e.damage = A.damage;
    e.hp = A.hp * (1 + C.monk.hpGrowthPerMin * (this.elapsed / 60));
    e.mode = 'approach';
    e.play('angel-fly');
  }

  // 光翼騎士団の重騎士：遅いが硬く、盾でダメージを半分にする
  spawnKnight() {
    if (this.enemies.countActive() >= C.spawn.maxEnemies) return;
    const K = C.knight;
    const e = this.enemies.create(0, 0, 'knight').setScale(K.scale).setDepth(6);
    this.placeAround(e);
    e.body.setSize(56, 70).setOffset((e.frame.width - 56) / 2, e.frame.height - 76);
    e.kind = 'knight'; e.baseTint = 0xffffff; e.damage = K.damage;
    e.hp = K.hp * (1 + C.monk.hpGrowthPerMin * (this.elapsed / 60));
    e.play('knight-walk');
  }

  spawnExecutioner() {
    if (this.enemies.countActive() >= C.spawn.maxEnemies) return;
    const X = C.executioner;
    const e = this.enemies.create(0, 0, 'executioner').setScale(X.scale).setDepth(6);
    this.placeAround(e);
    e.body.setSize(50, 70).setOffset((e.frame.width - 50) / 2, e.frame.height - 76);
    e.kind = 'executioner'; e.baseTint = 0xffffff; e.damage = X.damage;
    e.hp = X.hp * (1 + C.monk.hpGrowthPerMin * (this.elapsed / 60));
    e.nextThrow = this.time.now + 1000 + Math.random() * 1500;
    e.play('executioner-walk');
  }

  // 火刑の執行者：近づいて、一定の近さで立ち止まり、たいまつの火の玉を投げる
  moveExecutioner(e, px, py, now) {
    const X = C.executioner, d = Phaser.Math.Distance.Between(e.x, e.y, px, py);
    if (d > X.keepDist) { this.physics.moveTo(e, px, py, X.speed); if (e.anims.isPaused) e.anims.resume(); }
    else { e.setVelocity(0, 0); if (!e.anims.isPaused) e.anims.pause(); }
    if (d < X.keepDist + 160 && now >= e.nextThrow) {
      e.nextThrow = now + X.throwMs;
      const a = Phaser.Math.Angle.Between(e.x, e.y - 20, px, py);
      const b = this.add.image(e.x + Math.cos(a) * 20, e.y - 30, 'fireball').setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
      const vx = Math.cos(a) * X.fireSpeed, vy = Math.sin(a) * X.fireSpeed, t0 = now;
      this.enemyShots.add(b);
      this.extraObjs.push({ update: (n, dt) => {
        if (!b.active) { this.enemyShots.delete(b); return false; }
        b.x += vx * dt; b.y += vy * dt; b.rotation += 6 * dt; b.setScale(0.9 + Math.sin(n / 60) * 0.15);
        if (Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y - 10) < 20) { this.hitPlayer(X.fireDamage); b.destroy(); return false; }
        if (n - t0 > 3500) { b.destroy(); this.enemyShots.delete(b); return false; }
        return true;
      } });
    }
  }

  // ---------------- ボス
  spawnBoss(kind) {
    const B = C[kind], key = kind === 'god' ? 'god' : 'inquisitor';
    const e = this.enemies.create(0, 0, key).setScale(B.scale).setDepth(7);
    this.placeAround(e);
    e.body.setSize(e.frame.width * 0.45, e.frame.height * 0.5).setOffset(e.frame.width * 0.275, e.frame.height * 0.45);
    e.kind = kind; e.boss = true; e.baseTint = 0xffffff; e.damage = B.damage;
    e.maxHp = e.hp = B.hp * (1 + C.monk.hpGrowthPerMin * (this.elapsed / 60) * 0.5);
    e.nextA = this.time.now + 1500; e.nextB = this.time.now + 3500;
    e.play(kind === 'god' ? 'god-float' : 'inquisitor-walk');
    this.boss = e;
    const name = kind === 'god' ? 'THE PURE FACELESS GOD' : 'GRAND INQUISITOR', nameJa = kind === 'god' ? '清き無貌の神' : '大審問官';
    this.cameras.main.shake(400, 0.006); this.cameras.main.flash(300, kind === 'god' ? 255 : 160, kind === 'god' ? 240 : 30, kind === 'god' ? 200 : 30);
    const W = VIEW.width, t1 = en(this, W / 2, 190, `WARNING : ${name}`, TYPE.h2, kind === 'god' ? '#fff0b0' : '#ff6050').setOrigin(0.5).setScrollFactor(0).setDepth(120);
    const t2 = ja(this, W / 2, 228, nameJa, TYPE.h3, '#f0e0c0').setOrigin(0.5).setScrollFactor(0).setDepth(120);
    this.tweens.add({ targets: [t1, t2], alpha: 0, delay: 2200, duration: 600, onComplete: () => { t1.destroy(); t2.destroy(); } });
    if (!this.bossBar) { // 画面の下に、ボスの体力
      const y = VIEW.height - 58;
      this.bossBarBg = this.add.rectangle(W / 2, y, 504, 14, 0x000000, 0.75).setScrollFactor(0).setDepth(100).setStrokeStyle(2, 0x5a1010);
      this.bossBar = this.add.rectangle(W / 2 - 250, y, 500, 10, 0xc01828).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
      this.bossName = ja(this, W / 2, y - 18, '', TYPE.small, '#f0d0c0', { stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
    }
    this.bossName.setText(nameJa); [this.bossBarBg, this.bossBar, this.bossName].forEach((o) => o.setVisible(true));
  }

  updateBossBar() {
    if (!this.bossBar) return;
    const e = this.boss, on = !!(e && e.active);
    [this.bossBarBg, this.bossBar, this.bossName].forEach((o) => o.setVisible(on));
    if (on) this.bossBar.width = 500 * Phaser.Math.Clamp(e.hp / e.maxHp, 0, 1);
  }

  onBossDown(e) {
    this.cameras.main.shake(500, 0.01); this.cameras.main.flash(400, 255, 230, 200);
    this.evoSparks(e.x, e.y - 40, 40, 200);
    for (let i = 0; i < 2; i++) this.dropItem(e.x + (i ? 30 : -30), e.y, 'chest'); // 宝箱を2つ落とす
    if (this.boss === e) this.boss = null;
    if (e.kind === 'god' && !this.testMode) this.time.delayedCall(1200, () => this.finish(true, 'god')); // 神を倒したら、その場でクリア
  }

  // 弾を1つ撃つ(火の玉の絵。色を変えられる)
  bossShot(x, y, a, speed, dmg, tint) {
    const b = this.add.image(x, y, 'fireball').setDepth(8).setBlendMode(Phaser.BlendModes.ADD).setTint(tint);
    const vx = Math.cos(a) * speed, vy = Math.sin(a) * speed, t0 = this.time.now;
    this.enemyShots.add(b);
    this.extraObjs.push({ update: (n, dt) => {
      if (!b.active) { this.enemyShots.delete(b); return false; }
      b.x += vx * dt; b.y += vy * dt; b.rotation += 6 * dt;
      if (Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y - 10) < 18) { this.hitPlayer(dmg); b.destroy(); return false; }
      if (n - t0 > 5000) { b.destroy(); this.enemyShots.delete(b); return false; }
      return true;
    } });
  }

  // 大審問官：近づきながら、火の玉を扇形に投げ、ときどき修道士を呼ぶ。体力が半分を切ると速くなる
  moveInquisitor(e, px, py, now) {
    const B = C.inquisitor, rage = e.hp < e.maxHp / 2 ? 1.5 : 1;
    this.physics.moveTo(e, px, py, B.speed * rage); e.setFlipX(px < e.x);
    if (now >= e.nextA) {
      e.nextA = now + B.volleyMs / rage;
      const a0 = Phaser.Math.Angle.Between(e.x, e.y - 40, px, py);
      for (let i = 0; i < B.volley; i++) this.bossShot(e.x, e.y - 40, a0 + (i - (B.volley - 1) / 2) * (B.spread / (B.volley - 1)), B.fireSpeed, B.fireDamage, 0xffffff);
    }
    if (now >= e.nextB) {
      e.nextB = now + B.summonMs;
      for (let i = 0; i < B.summon; i++) { this.spawnMonk(); const m = this.enemies.getChildren().slice(-1)[0]; if (m && m.kind !== 'inquisitor') { const a = (i / B.summon) * Math.PI * 2; m.setPosition(e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 40); } }
    }
  }

  // 清き無貌の神：ゆっくり近づき、光の弾を輪のように放つ。ときどき、キャラのまわりに光の柱を落とす
  moveGod(e, px, py, now) {
    const B = C.god, d = Phaser.Math.Distance.Between(e.x, e.y, px, py);
    if (d > 180) this.physics.moveTo(e, px, py, B.speed); else e.setVelocity(0, 0);
    if (now >= e.nextA) {
      e.nextA = now + B.ringMs; const off = Math.random() * Math.PI;
      for (let i = 0; i < B.ring; i++) this.bossShot(e.x, e.y - 60, off + (i / B.ring) * Math.PI * 2, B.ringSpeed, B.shotDamage, 0xfff0a0);
    }
    if (now >= e.nextB) {
      e.nextB = now + B.pillarMs;
      for (let i = 0; i < B.pillars; i++) {
        const tx = px + (Math.random() - 0.5) * 260, ty = py + (Math.random() - 0.5) * 180;
        const mark = this.add.ellipse(tx, ty, 70, 28, 0xfff0a0, 0.25).setDepth(2).setStrokeStyle(2, 0xfff0a0, 0.8); // 落ちる場所の予告
        this.time.delayedCall(900, () => {
          mark.destroy();
          const pil = this.add.rectangle(tx, ty - 200, 56, 420, 0xfff6d0, 0.85).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: pil, alpha: 0, scaleX: 0.2, duration: 450, onComplete: () => pil.destroy() });
          if (Math.abs(this.player.x - tx) < 34 && Math.abs(this.player.y - ty) < 24) this.hitPlayer(B.pillarDamage);
        });
      }
    }
  }

  // 天使：近づく → まっすぐ突っこむ → 離れる、をくり返す
  moveAngel(e, px, py, now) {
    const A = C.angel, d = Phaser.Math.Distance.Between(e.x, e.y, px, py);
    if (e.mode === 'approach') {
      this.physics.moveTo(e, px, py, A.speed);
      if (d < 220) { e.mode = 'dash'; e.modeUntil = now + A.dashMs; this.physics.moveTo(e, px, py, A.dashSpeed); }
    } else if (e.mode === 'dash') {
      if (now > e.modeUntil) { e.mode = 'retreat'; e.modeUntil = now + A.retreatMs; const a = Phaser.Math.Angle.Between(px, py, e.x, e.y) - 0.6; e.setVelocity(Math.cos(a) * A.speed * 1.5, Math.sin(a) * A.speed * 1.5 - 40); }
    } else if (now > e.modeUntil) e.mode = 'approach';
  }

  nearestEnemy(maxDist) {
    let best = null, bestD = maxDist;
    this.enemies.children.iterate((e) => {
      if (!e || !e.active) return;
      const d = Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y);
      if (d < bestD) { bestD = d; best = e; }
    });
    return best;
  }

  throwKnives() {
    const target = this.nearestEnemy(C.knife.rangePx);
    if (!target) return false;
    const base = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    const n = this.stats.knifeCount;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.22; // 何本も投げるときは、少しずつ向きをずらす
      const k = this.knives.create(this.player.x, this.player.y - 10, this.evoTex('knife', 'dagger')).setScale(C.knife.scale * (this.evo.knife ? C.evo.scale : 1)).setDepth(8);
      if (this.evo.knife) this.evoAura(k);
      k.startX = k.x; k.startY = k.y;
      k.pierceLeft = this.stats.knifePierce;
      k.hitSet = new Set();
      k.setRotation(a + Math.PI / 4); // 絵のナイフは右上(45度)を向いているので合わせる
      k.body.setCircle(20, 16, 20);
      this.physics.velocityFromRotation(a, C.knife.speed, k.body.velocity);
    }
    return true;
  }

  // 喰らいの包丁：一番近い敵に、強い一撃を与える。倒した敵を「食べて」体力が戻る
  stabCleaver() {
    const P = C.cleaver;
    const target = this.nearestEnemy(P.rangePx);
    if (!target) return false;
    const a = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    const d = this.add.image(this.player.x, this.player.y, this.evo.cleaver && this.textures.exists('cleaver_evo') ? 'cleaver_evo' : `knife_${this.ch.key}`).setScale(P.scale).setDepth(9)
      .setRotation(a + Math.PI / 4).setTint(C.look.charTint); // 絵の包丁は右上(45度)を向いているので合わせる
    if (this.evo.cleaver) { d.setScale(P.scale * C.evo.scale); this.evoAura(d); }
    const reach = P.rangePx * 0.8; // 突きは、いつも届く長さいっぱいまで伸ばす(線の上の敵を突き通すため)
    for (let i = 0; i < P.stabs; i++) {
      this.time.delayedCall(i * P.stabGapMs, () => {
        if (!d.active) return;
        const sx = this.player.x + Math.cos(a) * 14, sy = this.player.y + Math.sin(a) * 14;
        d.setPosition(sx, sy);
        this.tweens.add({ targets: d, x: sx + Math.cos(a) * reach, y: sy + Math.sin(a) * reach, duration: 45, ease: 'Quad.easeOut',
          onComplete: () => this.tweens.add({ targets: d, x: sx, y: sy, duration: 220, ease: 'Sine.easeInOut' }) }); // 引くのはゆっくり(形を見せる)
        // 突きの線の上にいる敵を、近い順に、貫く数まで切る
        const px0 = this.player.x, py0 = this.player.y, line = new Phaser.Geom.Line(px0, py0, px0 + Math.cos(a) * P.rangePx, py0 + Math.sin(a) * P.rangePx);
        const hits = [];
        this.enemies.children.iterate((e) => {
          if (!e || !e.active) return;
          const q = Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Geom.Point(e.x, e.y - 15)), along = (q.x - px0) * Math.cos(a) + (q.y - py0) * Math.sin(a);
          if (along >= -10 && along <= P.rangePx + 10 && Phaser.Math.Distance.Between(q.x, q.y, e.x, e.y - 15) < 26) hits.push([along, e]);
        });
        hits.sort((x, y) => x[0] - y[0]).slice(0, this.evo.cleaver ? P.evoPierce : P.pierce).forEach(([, e]) => {
          this.burstPetals(e.x, e.y);
          if (this.evo.cleaver) this.evoSparks(e.x, e.y - 20, 6, 40);
          this.damageEnemy(e, this.stats.cleaverDamage);
          if (!e.active) this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + P.healOnKill); // 食べて回復
        });
        if (this.evo.cleaver && hits.length) this.cameras.main.shake(50, 0.002);
      });
    }
    this.time.delayedCall(P.stabs * P.stabGapMs + 300, () => d.destroy());
    return true;
  }

  // 亡霊君主の剣：前の向きを、扇形に大きくなぎ払う
  swingSword() {
    const P = C.sword, R = this.stats.swordRadius;
    const target = this.nearestEnemy(R);
    if (!target) return false;
    const face = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    const half = Phaser.Math.DegToRad(P.arcDeg) / 2;
    const px = this.player.x, py = this.player.y;
    // 三日月形の風の刃(かまいたち)：真ん中が太く、両はしが細い。前へ飛びながら消える
    const crescent = (g, cx, cy, r, a0, a1, thick, color, alpha) => {
      const n = 24, pts = [];
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); }
      for (let i = n; i >= 0; i--) {
        const k = i / n, a = a0 + (a1 - a0) * k;
        const w = thick * Math.sin(Math.PI * k); // 真ん中ほど太い
        pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * (r - w), cy + Math.sin(a) * (r - w)));
      }
      g.fillStyle(color, alpha).fillPoints(pts, true);
    };
    sfx(this, 'slash', 0.35, 80);
    const g = this.add.graphics().setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
    const t0 = this.time.now, DUR = 320;
    const spin = Math.random() < 0.5 ? -1 : 1, SPIN = 0.5; // 回る向きと、回る大きさ(約30度)
    this.extraObjs.push({ update: (n) => {
      const lin = Math.min(1, (n - t0) / DUR), p = 1 - Math.pow(1 - lin, 3); // はじめ速く、だんだんゆっくり
      const push = 25 * p; // 前へ少しだけ飛ぶ(キャラから離れすぎないように)
      const turn = spin * SPIN * p; // 少し回りながら飛ぶ(回った分だけ、当たる範囲が広がる)
      const cx = px + Math.cos(face) * push, cy = py + Math.sin(face) * push;
      const spread = half * (0.55 + 0.45 * Math.min(1, p * 2.2)); // ひらきながら現れる
      const fade = 1 - Math.max(0, (p - 0.45) / 0.55);
      g.clear();
      const ev = this.evo.sword; // 最終進化は金の刃で、太く
      const fc = face + turn;
      crescent(g, cx, cy, R * 0.86, fc - spread, fc + spread, ev ? 150 : 120, ev ? 0xffb030 : 0x6fb8ff, 0.35 * fade); // 外側の光
      crescent(g, cx, cy, R * 0.8, fc - spread * 0.92, fc + spread * 0.92, ev ? 80 : 62, ev ? 0xfff0b0 : 0xd8f0ff, 0.85 * fade); // 刃
      crescent(g, cx, cy, R * 0.77, fc - spread * 0.8, fc + spread * 0.8, 14, 0xffffff, fade); // 刃のふち
      for (let k = -2; k <= 2; k++) { // 風の筋
        const aa = face + k * half * 0.35, r0 = R * (0.3 + 0.08 * Math.abs(k)), r1 = r0 + 30 * p + 14;
        g.lineStyle(2, 0xbfe4ff, 0.6 * fade).lineBetween(cx + Math.cos(aa) * r0, cy + Math.sin(aa) * r0, cx + Math.cos(aa) * r1, cy + Math.sin(aa) * r1);
      }
      if (lin >= 1) { g.destroy(); return false; }
      return true;
    } });
    // 剣の絵は出さず、三日月の風の刃だけを見せる(サトシさんの判断)
    if (this.evo.sword) { for (let k = -2; k <= 2; k++) this.evoSparks(px + Math.cos(face + k * half * 0.4) * R * 0.7, py + Math.sin(face + k * half * 0.4) * R * 0.7, 3, 40); }
    this.enemies.children.iterate((e) => {
      if (!e || !e.active) return;
      const d = Phaser.Math.Distance.Between(px, py, e.x, e.y);
      const rel = Phaser.Math.Angle.Wrap(Math.atan2(e.y - py, e.x - px) - face) * spin; // 回る向きを正にそろえる
      if (d < R && rel >= -half && rel <= half + SPIN) this.damageEnemy(e, this.stats.swordDamage); // 回った分だけ広く当たる
    });
    this.clearShots(px, py, R, { face, half }); // 風の刃で、敵の弾も切り消す
    this.enemies.children.iterate(() => {
    });
    return true;
  }
  burstPetals(x, y) {
    for (let i = 0; i < 5; i++) {
      const p = this.add.image(x, y, 'petal').setDepth(9).setRotation(Math.random() * Math.PI);
      const a = Math.random() * Math.PI * 2, r = 18 + Math.random() * 22;
      this.tweens.add({ targets: p, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + 10, angle: p.angle + 180, alpha: 0, duration: 450, onComplete: () => p.destroy() });
    }
  }

  // 敵にダメージを与える(白く光らせ、属性の効果をつけ、体力が0なら倒す)
  // fromElement が true のときは、燃えるダメージや岩の破片なので、属性の効果を重ねない
  damageEnemy(e, dmg, fromElement = false) {
    if (!e.active) return;
    dmg *= C.playerDamageMul || 1; // 難しさ：全部の攻撃の威力を、まとめて下げる
    if (this.testMode) this.dmgLog.push([this.time.now, Math.min(dmg, Math.max(0, e.hp))]);
    if (!fromElement) { this.bloodSpray(e.x, e.y - 20, 4); sfx(this, 'hit', 0.22, 70); }
    if (e.kind === 'knight' && !(e.stunUntil > this.time.now || e.frozenUntil > this.time.now || e.boundUntil > this.time.now)) { // 重騎士の盾
      dmg *= C.knight.shieldMul;
      if (!fromElement && Math.random() < 0.25) { const sp = this.add.circle(e.x + (e.flipX ? -14 : 14), e.y - 26, 5, 0xfff0c0, 0.9).setDepth(9).setBlendMode(Phaser.BlendModes.ADD); this.tweens.add({ targets: sp, scale: 2.5, alpha: 0, duration: 180, onComplete: () => sp.destroy() }); } // 盾ではじく光
    }
    e.hp -= dmg;
    e.flashUntil = this.time.now + 60;
    e.setTintFill(0xffffff);
    if (!fromElement) this.applyElement(e, dmg);
    if (e.hp <= 0) this.killEnemy(e);
  }

  // 血しぶき：赤いしずくが飛び散る。倒したときは床に血だまりが残り、少しずつ消える(ポーズ画面で切りかえ)
  bloodSpray(x, y, n, pool = false) {
    if (!bloodOn()) return;
    if ((this.bloodCount || 0) > 120) return; // 出すぎて重くならないように
    for (let i = 0; i < n; i++) {
      const d = this.add.circle(x, y, 1.5 + Math.random() * 2.5, Math.random() < 0.5 ? 0x8a0010 : 0xc01020, 0.95).setDepth(7);
      this.bloodCount = (this.bloodCount || 0) + 1;
      const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 30;
      this.tweens.add({ targets: d, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + 16, alpha: 0, duration: 380 + Math.random() * 200, ease: 'Quad.easeOut', onComplete: () => { d.destroy(); this.bloodCount -= 1; } });
    }
    if (pool) {
      const p = this.add.container(x, y + 22).setDepth(1);
      for (let i = 0; i < 4; i++) p.add(this.add.ellipse((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 8, 10 + Math.random() * 14, 5 + Math.random() * 6, 0x5a0008, 0.75));
      this.tweens.add({ targets: p, alpha: 0, delay: 2500, duration: 1500, onComplete: () => p.destroy() });
    }
  }

  // 選んだ人の属性の効果を、敵につける
  // 属性の強さの倍率：固有武器の段階が上がるほど強くなる
  elementMul() { return 1 + C.element.perSigLv * ((this.wlv.sig || 1) - 1 + (this.evo.sig ? 1 : 0)); }

  applyElement(e, dmg) {
    const now = this.time.now, E = C.element[this.ch.element], K = this.elementMul();
    if (!(e.elemFxAt > now)) { // 効果が出た印：属性の色の輪が広がる。段階が上がるほど大きい(同じ敵には0.3秒に1回まで)
      e.elemFxAt = now + 300;
      const col = { WIND: 0xffb0d8, FIRE: 0xff7030, EARTH: 0xc8a070, WATER: 0x9fdcff }[this.ch.element] || 0xffffff;
      const ring = this.add.circle(e.x, e.y - 10, 8, col, 0).setStrokeStyle(2 + K, col, 0.85).setDepth(9);
      this.tweens.add({ targets: ring, scale: 1.2 + K * 0.9, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
    }
    switch (this.ch.element) {
      case 'WIND': { // 押し返す
        const a = Phaser.Math.Angle.Between(this.player.x, this.player.y, e.x, e.y);
        const km = e.kind === 'knight' ? C.knight.knockMul : 1; // 重騎士は押し返しにくい
        e.setVelocity(Math.cos(a) * E.knockback * km, Math.sin(a) * E.knockback * km);
        e.knockUntil = now + E.knockMs * K;
        break;
      }
      case 'FIRE': // 燃やし続ける
        e.burnUntil = now + E.durationMs;
        e.burnDmg = E.tickDamage * K;
        if (!(e.nextBurn > now)) e.nextBurn = now + E.tickMs;
        break;
      case 'EARTH': { // 岩の破片が、まわりの敵にも当たる
        const x = e.x, y = e.y;
        const NR = Math.round(4 + K * 2); // 破片の数も段階で増える(LV1：6個 → LV5：10個)
        for (let i = 0; i < NR; i++) {
          const r = this.add.image(x, y, 'rock').setDepth(9).setRotation(Math.random() * Math.PI);
          const a = (i / NR) * Math.PI * 2 + Math.random() * 0.5;
          const RR = E.radius * (1 + (K - 1) * 0.6);
          this.tweens.add({ targets: r, x: x + Math.cos(a) * RR, y: y + Math.sin(a) * RR, angle: r.angle + 240, alpha: 0, duration: 320, onComplete: () => r.destroy() });
        }
        this.enemies.children.iterate((o) => {
          if (o && o.active && o !== e && Phaser.Math.Distance.Between(o.x, o.y, x, y) < E.radius * (1 + (K - 1) * 0.6)) this.damageEnemy(o, dmg * Math.min(1, E.ratio * (1 + (K - 1) * 0.5)), true);
        });
        break;
      }
      case 'WATER': // 凍らせて止める
        e.frozenUntil = now + E.freezeMs * K;
        break;
      default:
    }
  }

  // 属性の効果が出たことが分かるように、敵の上に文字を浮かべる(出すぎないよう、0.25秒に1つまで)
  elementPopup(e, now) {
    if (now - (this.lastPopup || 0) < 250) return;
    this.lastPopup = now;
    const P = { WIND: ['KNOCKBACK', '#ffb0d8'], FIRE: ['BURN', '#ff8040'], EARTH: ['SHATTER', '#c8a070'], WATER: ['FREEZE', '#9fdcff'] }[this.ch.element];
    if (!P) return;
    const t = en(this, e.x, e.y - 30, P[0], 14, P[1]).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: t, y: e.y - 60, alpha: 0, duration: 650, onComplete: () => t.destroy() });
  }

  // 毎フレーム：燃えるダメージ、凍っているあいだの止まり方、色
  updateEnemyElement(e, now) {
    const F = C.element.FIRE;
    if (e.burnUntil > now && now >= e.nextBurn) {
      e.nextBurn = now + F.tickMs;
      this.damageEnemy(e, e.burnDmg || F.tickDamage, true);
      if (!e.active) return;
    }
    if (e.bleedUntil > now && now >= (e.nextBleed || 0)) { // 出血(もなの必殺技)
      e.nextBleed = now + C.special.mona.bleedTick;
      const drop = this.add.circle(e.x + (Math.random() - 0.5) * 16, e.y - 20, 3, 0xa00818, 0.95).setDepth(9);
      this.tweens.add({ targets: drop, y: drop.y + 22, alpha: 0, duration: 420, onComplete: () => drop.destroy() });
      this.damageEnemy(e, e.bleedDmg || 1, true);
      if (!e.active) return;
    }
    if (e.cursedUntil > now && now >= (e.nextCurse || 0)) { // 狐狗狸の五芒陣の呪い
      e.nextCurse = now + C.weapons.pentagram.tickMs;
      this.damageEnemy(e, e.curseDmg || 1, true);
      if (!e.active) return;
    }
    const frozen = e.frozenUntil > now || e.boundUntil > now || e.stunUntil > now;
    if (frozen && !e.anims.isPaused) e.anims.pause();
    if (!frozen && e.anims.isPaused) e.anims.resume();
    if (e.flashUntil > now) return; // 当たって白く光っているあいだは、色を変えない
    if (e.boundUntil > now) e.setTint(0xff6070);
    else if (e.stunUntil > now) e.setTint(Math.floor(now / 70) % 2 ? 0xfff27a : 0xffffff); // しびれ(黄色くちらつく)
    else if (frozen) e.setTint(0x9fdcff);
    else if (e.cursedUntil > now) e.setTint(0xc04060); // 呪い(ワインレッド)
    else if (e.burnUntil > now) e.setTint(Math.floor(now / 120) % 2 ? 0xff7a3a : 0xffb060);
    else e.setTint(e.baseTint || C.look.monkTint);
  }

  onKnifeHit(k, e) {
    if (!k.active || !e.active || k.hitSet.has(e)) return;
    k.hitSet.add(e);
    this.damageEnemy(e, this.stats.knifeDamage);
    k.pierceLeft -= 1;
    if (k.pierceLeft <= 0) k.destroy();
  }

  killEnemy(e) {
    if (e.boss) this.onBossDown(e);
    this.kills += 1;
    this.bloodSpray(e.x, e.y - 20, 10, true);
    // 呪われた敵が倒れると、呪いが近くの敵1体に移る
    if (e.cursedUntil > this.time.now) {
      let best = null, bd = 160;
      this.enemies.children.iterate((o) => { if (o && o.active && o !== e) { const d = Phaser.Math.Distance.Between(o.x, o.y, e.x, e.y); if (d < bd) { bd = d; best = o; } } });
      if (best) { best.cursedUntil = this.time.now + C.weapons.pentagram.curseMs; best.curseDmg = e.curseDmg; }
    }
    this.special = Math.min(C.special.max * C.special.stock, this.special + C.special.chargePerKill); // 3回分までためられる
    const tier = [...C.exp.tiers].reverse().find((t) => this.elapsed >= t.fromSec), km = C.exp.kindMul[e.kind] || 1;
    const c = this.crystals.create(e.x, e.y, 'crystal').setScale(C.exp.crystalScale * tier.scale * (km > 1 ? 1.25 : 1)).setDepth(3).setTint(tier.tint);
    c.value = tier.value * km; // 拾ったときの点数
    c.body.setCircle(13, 3, 7);
    const r = Math.random(), I = C.items;
    let acc = 0; // 割合を足していき、出るアイテムを1つ決める
    for (const k of ['vacuum', 'heal', 'guard', 'soul']) { acc += I[k].chance; if (r < acc) { this.dropItem(e.x + 14, e.y, k); break; } }
    if (e.kind === 'executioner' && Math.random() < I.chest.executionerChance) this.dropItem(e.x - 14, e.y, 'chest');
    e.destroy();
  }

  onTouchEnemy(e) { this.hitPlayer(e && e.damage ? e.damage : C.monk.damage); }

  hitPlayer(dmg) {
    if (this.over || this.time.now - this.lastHitAt < C.player.invincibleMs) return;
    if (this.specialFx || this.cutin) return; // 必殺技のあいだは無敵
    if (this.testMode) return; // テストステージでは負けない
    this.lastHitAt = this.time.now;
    sfx(this, 'hurt', 0.6, 0);
    const guard = this.time.now < this.guardUntil ? 0.5 : 1; // 守る力アップのバフ中は、受けるダメージが半分
    this.stats.hp -= dmg * this.stats.damageTakenMul * guard;
    this.cameras.main.shake(80, 0.004);
    if (this.stats.hp <= 0) { this.stats.hp = 0; this.finish(false); }
  }

  dropItem(x, y, kind) {
    const tex = { heal: 'bagel', vacuum: 'vacuum', guard: 'guard_item', soul: 'soul_item', chest: 'chest' }[kind];
    const it = this.pickups.create(x, y, tex).setScale(C.items[kind].scale).setDepth(4);
    it.kind = kind;
    it.expireAt = this.time.now + C.items.lifeMs;
    this.tweens.add({ targets: it, y: y - 6, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // ふわふわ浮く
  }

  onPickItem(it) {
    if (!it.active) return;
    const kind = it.kind;
    it.destroy();
    sfx(this, kind === 'chest' ? 'chest' : 'item', 0.6, 0);
    let label, color = '#ff6070';
    if (kind === 'heal') {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + C.items.heal.amount);
      label = `HP +${C.items.heal.amount}`; color = '#80ff90';
    } else if (kind === 'vacuum') {
      this.crystals.children.iterate((c) => { if (c && c.active) { c.pulled = true; c.vacuumed = true; } });
      label = 'ALL GEMS!';
    } else if (kind === 'guard') {
      this.guardUntil = 0; this.guardUp(C.items.guard.ms); label = 'GUARD UP 15s'; color = '#ffd060';
    } else if (kind === 'soul') {
      this.special = Math.min(C.special.max * C.special.stock, this.special + C.items.soul.amount); label = `SPECIAL +${C.items.soul.amount}%`; color = '#ff8090';
    } else if (kind === 'chest') { // 宝箱：持っている武器を1つ、1段階上げる(上げられる武器がなければ体力全回復)
      const ups = weaponUpgrades(this).filter((u) => !u.isNew && u.ok(this.stats, this));
      const u = ups.length ? Phaser.Utils.Array.GetRandom(ups) : null;
      if (u) { u.apply(this.stats, this); label = `TREASURE!  ${u.toLv ? 'LV ' + u.toLv : ''}`; } else { this.stats.hp = this.stats.maxHp; label = 'TREASURE!  HP MAX'; }
      color = '#ffd060'; this.evoSparks(this.player.x, this.player.y - 20, 18, 90);
      if (u) { const nm = ja(this, this.player.x, this.player.y - 40, u.weaponName || '', 15, '#fff0c0', { stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(20); this.tweens.add({ targets: nm, y: nm.y - 26, alpha: 0, delay: 400, duration: 900, onComplete: () => nm.destroy() }); }
    }
    const t = en(this, this.player.x, this.player.y - 60, label, 16, color).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  onPickCrystal(c) {
    if (!c.active) return;
    const v = c.value || 1;
    c.destroy();
    sfx(this, 'gem', 0.25, 50);
    this.exp += v;
    if (this.exp >= this.nextExp) {
      this.exp -= this.nextExp;
      this.level += 1;
      this.nextExp = Math.ceil(this.nextExp * C.exp.growth);
      this.scene.pause();
      sfx(this, 'levelup', 0.55, 0);
      this.scene.launch('LevelUp', { game: this });
    }
  }

  // 戦いの画面の表示(名前・体力・時間・操作の案内など)を出す/隠す。ポーズやレベルアップの画面とかさならないように
  setHudVisible(v) { this.children.list.forEach((o) => { if (o.depth >= 100 && o.scrollFactorX === 0) o.setVisible(v); }); }

  updateHud() {
    const s = this.stats;
    this.hudHp.width = 200 * Phaser.Math.Clamp(s.hp / s.maxHp, 0, 1);
    this.hudHpText.setText(`${Math.ceil(s.hp)} / ${s.maxHp}`);
    this.hudExp.width = VIEW.width * (this.exp / this.nextExp);
    this.hudKills.setText(`KILLS ${this.kills}`);
    this.hudLevel.setText(`LV ${this.level}`);
    const ready = this.special >= C.special.max, cnt = Math.floor(this.special / C.special.max);
    this.hudSpCells.forEach((cell, i) => { cell.width = 65 * Phaser.Math.Clamp(this.special / C.special.max - i, 0, 1); cell.setAlpha(i < cnt ? 0.7 + Math.sin(this.time.now / 120) * 0.3 : 0.8); });
    this.hudSpText.setText(ready ? `SPECIAL READY x${cnt}` : `SPECIAL ${Math.floor(this.special)}%`).setColor(ready ? '#ff6050' : DS.sec);
  }

  setActorsPaused(p) {
    const all = [this.player, ...this.enemies.getChildren()];
    all.forEach((o) => { if (o && o.active && o.anims) { if (p) o.anims.pause(); else o.anims.resume(); } });
  }

  attackFactor() { return Math.max(0.3, 1 - C.stat.attackPerLv * (this.ch.attackLv - 3)); }
  extraDamage(id, w) { return C.weapons[id].damage * w.dmgMul * (1 + C.stat.powerPerLv * (this.ch.powerLv - 3)); }
  weaponCount() { return Object.keys(this.wlv).length; }

  // 縄を描く：こげ茶のふちの中に、ななめの2色の筋を交互に入れて、よった縄に見せる
  // リボンのような縄：根元が太く先が細い。2色をよった筋と、先端の房
  drawRibbonRope(g, pts, gold, alpha, thick = 1) {
    if (pts.length < 2) return;
    const dark = gold ? 0x6a4a08 : 0x3a0408, c1 = gold ? 0xffd060 : 0xc83040, c2 = gold ? 0xb08020 : 0x8a1020;
    const n = pts.length - 1;
    for (let k = 1; k <= n; k++) {
      const a = pts[k - 1], b = pts[k], wdt = (9 - 6 * (k / n)) * thick; // 先へいくほど細く
      g.lineStyle(wdt + 3, dark, 0.95 * alpha).lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(wdt, k % 2 ? c1 : c2, alpha).lineBetween(a.x, a.y, b.x, b.y);
      // よった筋(ななめの短い線)
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, s = wdt * 0.45;
      g.lineStyle(1.5, k % 2 ? c2 : c1, 0.9 * alpha).lineBetween(mx - uy * s - ux * 2, my + ux * s - uy * 2, mx + uy * s + ux * 2, my - ux * s + uy * 2);
    }
    // 先端の房
    const tip = pts[n], prev = pts[n - 1], ta = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    for (let i = -2; i <= 2; i++) {
      const aa = ta + i * 0.25;
      g.lineStyle(2, c1, 0.9 * alpha).lineBetween(tip.x, tip.y, tip.x + Math.cos(aa) * 10, tip.y + Math.sin(aa) * 10);
    }
  }

  drawRope(g, x1, y1, x2, y2, gold = false) {
    const len = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    if (len < 2) return;
    const dx = (x2 - x1) / len, dy = (y2 - y1) / len, px = -dy, py = dx;
    g.lineStyle(10, 0x2a0606, 0.95).lineBetween(x1, y1, x2, y2);
    for (let d = 0, k = 0; d < len; d += 6, k++) {
      const cx = x1 + dx * d, cy = y1 + dy * d;
      g.lineStyle(4, gold ? (k % 2 ? 0xb08020 : 0xffd060) : (k % 2 ? 0x8a1020 : 0xc83040), 1)
        .lineBetween(cx + px * 3.5 - dx * 3, cy + py * 3.5 - dy * 3, cx - px * 3.5 + dx * 3, cy - py * 3.5 + dy * 3);
    }
  }

  // 敵の弾を消す(中心からの距離。sector があれば扇形の中だけ)
  clearShots(x, y, r, sector) {
    for (const b of [...this.enemyShots]) {
      if (!b.active) { this.enemyShots.delete(b); continue; }
      const d = Phaser.Math.Distance.Between(x, y, b.x, b.y);
      if (d > r) continue;
      if (sector && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(b.y - y, b.x - x) - sector.face)) > sector.half) continue;
      const puff = this.add.circle(b.x, b.y, 6, 0xfff0c0, 0.9).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: puff, scale: 3, alpha: 0, duration: 200, onComplete: () => puff.destroy() });
      b.destroy(); this.enemyShots.delete(b);
    }
  }

  // 守る力アップのバフ(ms のあいだ)。金色の輪が主人公を囲む
  guardUp(ms, quiet = false) { // quiet：武器についている短い守りでは、GUARD UP の文字を出さない
    const until = this.time.now + ms;
    if (until <= this.guardUntil) return;
    if (!quiet && this.time.now >= this.guardUntil) {
      const t = en(this, this.player.x, this.player.y - 60, 'GUARD UP', 14, '#ffd060').setOrigin(0.5).setDepth(20);
      this.tweens.add({ targets: t, y: t.y - 24, alpha: 0, duration: 700, onComplete: () => t.destroy() });
    }
    this.guardUntil = until;
  }

  // 最終進化の飾り：金色の光をまとわせる
  evoAura(obj) { if (obj && obj.preFX) obj.preFX.addGlow(0xffd060, 5, 0, false, 0.1, 12); return obj; }
  // 最終進化の飾り：金の火花を散らす
  evoSparks(x, y, n = 4, spread = 40) {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, 'spark').setDepth(12).setBlendMode(Phaser.BlendModes.ADD).setScale(0.6 + Math.random() * 0.8).setRotation(Math.random() * Math.PI);
      const a = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random() * 0.6);
      this.tweens.add({ targets: s, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, angle: s.angle + 120, scale: 0, alpha: 0, duration: 350 + Math.random() * 250, onComplete: () => s.destroy() });
    }
  }
  // 最終進化した瞬間：画面が金色に光り、光の輪と火花が広がる
  // 最終進化の曲：戦いの曲を一時停止し、進化した武器の曲を1回流す。流れ終わったら、戦いの曲を続きから流す
  playEvoTheme(id) {
    const song = EVO_SONG[id], key = song && `bgm_evo_${song}`;
    if (!key || this.over || !this.cache.audio.exists(key)) return;
    this.sound.getAllPlaying().forEach((s) => { if (s.key.startsWith('bgm_evo_')) s.stop(); }); // 前の進化の曲が流れていれば、新しい曲に切りかえる
    this.sound.getAll('bgm_battle').forEach((x) => { if (x.isPlaying) x.pause(); }); // 戦いの曲は(入れものが複数あっても)すべて一時停止
    const t = this.sound.add(key, { volume: 0.45 });
    t.once('stop', () => t.destroy());
    t.once('complete', () => {
      t.destroy();
      if (this.over || this.sound.getAllPlaying().some((s) => s.key.startsWith('bgm_evo_'))) return;
      // 戦いの曲は、音を0から2秒かけて大きくしながら戻す(いきなり鳴りださないように)
      let b = bgmOf(this, 'bgm_battle');
      if (b && b.isPaused) b.resume(); else { playBgm(this, 'bgm_battle', 0.35); b = bgmOf(this, 'bgm_battle'); }
      if (b) fadeSound(this, b, 0, 0.35, 3000); // 0から3秒かけて、元の大きさへ
    });
    t.play();
  }

  evoBurst(nameJa) {
    const x = this.player.x, y = this.player.y - 20;
    this.cameras.main.flash(400, 255, 210, 100);
    for (let i = 0; i < 3; i++) { // 線の太さを保ったまま広がる、金の輪
      const g = this.add.graphics().setDepth(12), o = { r: 20, a: 1 };
      this.tweens.add({ targets: o, r: 300, a: 0, delay: i * 120, duration: 700, ease: 'Cubic.easeOut',
        onUpdate: () => g.clear().lineStyle(5 - i, 0xffc040, o.a).strokeCircle(x, y, o.r).lineStyle(2, 0xfff0c0, o.a).strokeCircle(x, y, o.r), onComplete: () => g.destroy() });
    }
    this.evoSparks(x, y, 36, 220);
    const t = en(this, x, y - 70, 'Evolution!', 30, '#ffd060').setOrigin(0.5).setDepth(20).setStroke('#5a3008', 6);
    const t2 = ja(this, x, y - 40, nameJa || '', 16, '#fff0c0', { stroke: '#5a3008', strokeThickness: 4 }).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: [t, t2], y: '-=30', alpha: 0, delay: 900, duration: 600, onComplete: () => { t.destroy(); t2.destroy(); } });
  }

  // 最終進化していれば、その絵の名前を返す
  evoTex(id, key) { return this.memberTex(this.evo[id] && this.textures.exists(`${key}_evo`) ? `${key}_evo` : key); }
  // 選んだキャラのメンバーカラー版の絵があれば、その名前を返す
  memberTex(key) { const k = `${key}_${this.ch.key}`; return this.textures.exists(k) ? k : key; }

  // 固有武器(近接攻撃)を1回使う。使えたら true
  fireSignature() {
    const P = C.signature[this.ch.key], R = P.range * this.sig.rangeMul;
    const dmg = P.damage * this.sig.dmgMul * (1 + C.stat.powerPerLv * (this.ch.powerLv - 3));
    const px = this.player.x, py = this.player.y - 10;
    const target = this.nearestEnemy(R + 20);
    if (!target && this.ch.key !== 'momoka') return false;
    switch (this.ch.key) {
      case 'mona': { // 縫い針：糸を引いた針を突き刺す。通り道の敵にも当たる
        const a = Phaser.Math.Angle.Between(px, py, target.x, target.y);
        const ex = px + Math.cos(a) * R, ey = py + Math.sin(a) * R;
        const nd = this.add.image(px, py, this.evoTex('sig', 'needle')).setScale(this.evo.sig ? 0.65 : 0.38).setDepth(9).setRotation(a + Math.PI / 4 + (this.evo.sig ? Math.PI : 0)); // 最終進化の絵は針先が左下なので、半回転
        if (this.evo.sig) { this.evoAura(nd); this.time.delayedCall(110, () => this.evoSparks(ex, ey, 5, 30)); }
        const thread = this.add.graphics().setDepth(8);
        const t0 = this.time.now;
        this.extraObjs.push({ update: (n) => {
          const p = Math.min(1, (n - t0) / 110), back = Math.max(0, (n - t0 - 160) / 160);
          const k = p - back;
          nd.setPosition(px + (ex - px) * k, py + (ey - py) * k);
          thread.clear().lineStyle(this.evo.sig ? 4 : 2, this.evo.sig ? 0xffd060 : this.ch.color, 0.9 * (1 - back)).lineBetween(px, py, nd.x, nd.y);
          if (back >= 1) { nd.destroy(); thread.destroy(); return false; }
          return true;
        } });
        const line = new Phaser.Geom.Line(px, py, ex, ey);
        this.enemies.children.iterate((e) => {
          if (!e || !e.active) return;
          const q = Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Geom.Point(e.x, e.y));
          if (Phaser.Math.Distance.Between(q.x, q.y, e.x, e.y) < 22 && Phaser.Math.Distance.Between(px, py, e.x, e.y) < R + 20) this.damageEnemy(e, dmg);
        });
        return true;
      }
      case 'miu': { // 注射器：近くの敵に、2回すばやく刺す
        const a = Phaser.Math.Angle.Between(px, py, target.x, target.y);
        const sy = this.add.image(px, py, this.evo.sig ? this.evoTex('sig', 'syringe') : 'syringe_v2').setScale(this.evo.sig ? 2.4 : 0.55).setDepth(9).setRotation(a + (this.evo.sig ? 0 : Math.PI / 4 + Math.PI / 2) - Math.PI / 2); // 絵の注射器は針が下(90度)を向いているので合わせる
        for (let i = 0; i < P.hits; i++) {
          this.time.delayedCall(i * 140, () => {
            if (!sy.active) return;
            const reach = Math.min(R, Phaser.Math.Distance.Between(px, py, target.x, target.y)) * 0.85;
            sy.setPosition(this.player.x, this.player.y - 10);
            this.tweens.add({ targets: sy, x: this.player.x + Math.cos(a) * reach, y: this.player.y - 10 + Math.sin(a) * reach, duration: 60, yoyo: true });
            if (target.active) { if (this.evo.sig) this.evoSparks(target.x, target.y - 20, 5, 36); this.damageEnemy(target, dmg); }
          });
        }
        if (this.evo.sig) this.evoAura(sy);
        this.time.delayedCall(P.hits * 140 + 80, () => sy.destroy());
        return true;
      }
      case 'rinka': { // ナックル：素手で殴る。当たった所の衝撃が、まわりの敵にも当たる
        const a = Phaser.Math.Angle.Between(px, py, target.x, target.y);
        const d = Math.min(R, Phaser.Math.Distance.Between(px, py, target.x, target.y));
        const jit = this.evo.sig ? (Math.random() - 0.5) * 28 : 0; // 百裂拳：当たる場所を少しずつずらす
        const hx = px + Math.cos(a) * d - Math.sin(a) * jit, hy = py + Math.sin(a) * d + Math.cos(a) * jit;
        // 拳が前へ突き出て、当たった所に衝撃の星が光る
        const fs = this.evo.sig ? 0.75 : 0.45;
        const fist = this.add.image(px, py, 'fist').setScale(fs).setDepth(10).setRotation(a).setFlipY(Math.abs(a) > Math.PI / 2); // 絵の拳は右向き。左へ打つときは上下を返す
        if (this.evo.sig) this.evoAura(fist);
        this.tweens.add({ targets: fist, x: hx, y: hy, duration: 70, ease: 'Quad.easeOut', yoyo: true, hold: 60, onComplete: () => fist.destroy() });
        const burst = this.add.image(hx, hy, 'fist_icon').setScale(this.evo.sig ? 0.6 : 0.3).setDepth(9).setAlpha(0).setTint(this.evo.sig ? 0xffc040 : 0xd8b0ff); // 最終進化は金色
        this.tweens.add({ targets: burst, alpha: 1, delay: 60, duration: 1 });
        this.tweens.add({ targets: burst, scale: this.evo.sig ? 1.1 : 0.7, alpha: 0, delay: 70, duration: 200, onComplete: () => burst.destroy() });
        const ring = this.add.circle(hx, hy, 10, 0x000000, 0).setStrokeStyle(this.evo.sig ? 7 : 4, this.evo.sig ? 0xffc040 : 0xb080ff, 0.9).setDepth(9);
        this.tweens.add({ targets: ring, scale: P.splash * this.sig.rangeMul / 10, alpha: 0, duration: 240, onComplete: () => ring.destroy() });
        this.cameras.main.shake(this.evo.sig ? 120 : 70, this.evo.sig ? 0.008 : 0.004);
        if (this.evo.sig) this.evoSparks(hx, hy, 10, P.splash * this.sig.rangeMul);
        this.enemies.children.iterate((e) => { if (e && e.active && Phaser.Math.Distance.Between(hx, hy, e.x, e.y) < P.splash * this.sig.rangeMul) this.damageEnemy(e, dmg); });
        return true;
      }
      case 'momoka': { // 絶叫：前の扇形に音の波。段階が上がるほど扇が広がり、最終進化で全方向(円)になる
        const lv = this.wlv.sig || 1, full = !!this.evo.sig;
        const half = full ? Math.PI : Phaser.Math.DegToRad([0, 30, 42, 56, 72][Math.min(lv, 4)]); // 扇の半分の角度
        const face = target ? Phaser.Math.Angle.Between(px, py, target.x, target.y) : this.facing;
        let any = false;
        this.enemies.children.iterate((e) => {
          if (!e || !e.active || Phaser.Math.Distance.Between(px, py, e.x, e.y) >= R) return;
          if (!full && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - py, e.x - px) - face)) > half) return;
          any = true; this.damageEnemy(e, dmg);
        });
        if (!any) return false;
        if (!full) this.clearShots(px, py, R, { face, half }); // 扇の中の敵の弾をかき消す(最終進化の円では消さない。強すぎるため)
        // 百花の声には守る力アップはつけない(凍らせる効果で十分。2026-12-03 サトシさんの判断)
        if (this.evo.sig) this.evoSparks(px, py, 12, R);
        const col = this.evo.sig ? 0xffd060 : 0x7fd8ff;
        for (let i = 0; i < (this.evo.sig ? 5 : 3); i++) { // 音の波が、扇形に広がる
          const g = this.add.graphics().setDepth(9), o = { r: 12 };
          this.tweens.add({ targets: o, r: R, delay: i * 90, duration: 320, onUpdate: (tw) => {
            const al = 1 - tw.progress; g.clear().fillStyle(col, 0.16 * al).slice(this.player.x, this.player.y - 10, o.r, face - half, face + half, false).fillPath(); g.lineStyle(6 - i + (this.evo.sig ? 2 : 0), col, al);
            g.beginPath(); g.arc(this.player.x, this.player.y - 10, o.r, face - half, face + half, false); g.strokePath();
          }, onComplete: () => g.destroy() });
        }
        return true;
      }
      default: return false;
    }
  }

  // そのほかの武器を1回使う。使えたら true
  fireExtra(id, w) {
    const P = C.weapons[id], dmg = this.extraDamage(id, w), now = this.time.now, evo = !!this.evo[id];
    const ES = evo ? C.evo.scale : 1, EA = evo ? C.evo.area : 1, ED = evo ? C.evo.duration : 1; // 最終進化の倍率(大きさ・範囲・続く時間)
    const px = this.player.x, py = this.player.y;
    const near = this.nearestEnemy(id === 'guillotine' ? P.area : 360);
    const face = near ? Phaser.Math.Angle.Between(px, py, near.x, near.y) : this.facing;
    const hitIn = (x, y, r, fn) => this.enemies.children.iterate((e) => { if (e && e.active && Phaser.Math.Distance.Between(e.x, e.y, x, y) < r) fn(e); });
    switch (id) {
      case 'axe': { // 上へ放り、回りながら弧を描いて落ちる
        for (const side of evo ? [-1, 1] : [0]) { // 最終進化は、左右へ2本
          const a = this.add.image(px, py - 10, this.evoTex('axe', 'axe')).setScale(P.scale * ES).setDepth(9);
          if (evo) this.evoAura(a);
          let vx = side ? side * (110 + Math.random() * 90) : (Math.random() * 2 - 1) * 160 + Math.cos(face) * 60, vy = -560; const hit = new Set(), t0 = now; let sp = 0;
          this.extraObjs.push({ update: (n, dt) => {
            vy += 1000 * dt; a.x += vx * dt; a.y += vy * dt; a.rotation += 9 * dt;
            if (evo && (sp += dt) > 0.06) { sp = 0; this.evoSparks(a.x, a.y, 1, 20); } // 金の火花の尾
            hitIn(a.x, a.y, P.hitRadius * EA, (e) => { if (!hit.has(e)) { if (!hit.size) this.cameras.main.shake(60, evo ? 0.003 : 0.0018); hit.add(e); this.damageEnemy(e, dmg); } }); // 当たった手ごたえに、小さく揺れる
            if (n - t0 > 2500) { a.destroy(); return false; } return true;
          } });
        }
        return true;
      }
      case 'pentagram': { // 足元に五芒陣。入った敵は呪われて、少しずつ削られる
        const x = px, y = py + 20, R = P.radius * EA, DURM = P.durationMs * (evo ? P.evoDurationMul : 1); let sp = 0, sw = 0;
        const g = this.add.graphics().setDepth(2); // 赤は光を足す描き方だと暗い床に溶けるので、ふつうに塗る
        const letters = ['お', 'と', 'も', 'だ', 'ち'].map((c) => this.add.text(0, 0, c, { fontFamily: '"GurenJATitle", "GurenJA", "HG明朝E", "HGP明朝E", "Yu Mincho", serif', fontSize: 24, fontStyle: 'bold', color: '#ffffff', stroke: '#1a0010', strokeThickness: 5, resolution: RES }).setOrigin(0.5).setDepth(3)); // 参考画像のような太い明朝体
        const t0 = now; let rot = 0;
        this.extraObjs.push({ update: (n, dt) => {
          rot += 0.6 * dt; g.clear();
          const pts = []; for (let i = 0; i < 5; i++) { const a = rot - Math.PI / 2 + i * (Math.PI * 2 / 5); pts.push({ x: x + Math.cos(a) * R * 0.85, y: y + Math.sin(a) * R * 0.85 * 0.6 }); }
          const alpha = Math.max(0, Math.min(1, (n - t0) / 300, (DURM - (n - t0)) / 300));
          if (evo && (sp += dt) > 0.08) { sp = 0; const aa = Math.random() * Math.PI * 2, rr = Math.random() * R; const s = this.add.image(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr * 0.6, 'spark').setDepth(4).setBlendMode(Phaser.BlendModes.ADD); this.tweens.add({ targets: s, y: s.y - 60, alpha: 0, duration: 700, onComplete: () => s.destroy() }); } // 金の光が立ちのぼる
          g.fillStyle(evo ? 0xffc040 : 0x8a1030, 0.18 * alpha).fillEllipse(x, y, R * 2, R * 1.2); // うっすらワインレッドの陣
          g.lineStyle(evo ? 5 : 4, evo ? 0xffc040 : 0x9a1a38, 0.95 * alpha).strokeEllipse(x, y, R * 2, R * 1.2); // 最終進化は金
          g.beginPath(); [0, 2, 4, 1, 3, 0].forEach((k, j) => (j ? g.lineTo(pts[k].x, pts[k].y) : g.moveTo(pts[k].x, pts[k].y))); g.strokePath();
          for (let i = 0; i < 5; i++) { const nx = (i + 1) % 5; g.lineStyle(2, 0xb83050, 0.85 * alpha).lineBetween(pts[i].x, pts[i].y, pts[nx].x, pts[nx].y); }
          letters.forEach((l, i) => l.setPosition(pts[i].x, pts[i].y - 12).setAlpha(alpha));
          hitIn(x, y, R, (e) => { e.cursedUntil = n + P.curseMs; e.curseDmg = dmg; });
          if (evo && alpha > 0.5) { // 最終進化：まわりの敵を、陣の中へ吸い込む
            hitIn(x, y, P.pullRadius, (e) => {
              if (e.boundUntil > n || e.frozenUntil > n) return;
              const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
              if (d > 14) this.physics.moveTo(e, x, y, P.pullSpeed * Math.min(1, d / (R * 0.5))); else e.setVelocity(0, 0); // まん中に近いほどゆっくり
            });
            if ((sw += dt) > 0.05) { sw = 0; // 外から中へ、渦を巻いて吸いこまれる光
              const aa = Math.random() * Math.PI * 2, s0 = this.add.image(x + Math.cos(aa) * P.pullRadius, y + Math.sin(aa) * P.pullRadius * 0.6, 'spark').setDepth(4).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff8090);
              const o = { k: 1 }; this.tweens.add({ targets: o, k: 0, duration: 600, ease: 'Quad.easeIn', onUpdate: () => { const a2 = aa + (1 - o.k) * 2.4; s0.setPosition(x + Math.cos(a2) * P.pullRadius * o.k, y + Math.sin(a2) * P.pullRadius * 0.6 * o.k).setAlpha(0.3 + o.k * 0.7); }, onComplete: () => s0.destroy() });
            }
          }
          this.guardUp(200, true); // 陣があるあいだは守る力アップ(文字は出さない)
          this.clearShots(x, y, R); // 陣に入った敵の弾は消える
          if (n - t0 > DURM) { g.destroy(); letters.forEach((l) => l.destroy()); return false; } return true;
        } });
        return true;
      }
      case 'rope': { // 真紅の毛糸：投げ縄のように飛び、敵に巻きついてしばる。そこから次の敵へと渡っていく(Unravel の毛糸のような動き)
        if (!near) return false;
        const HOP = P.length * EA * 0.75, K = evo ? 4 : 3, SPD = 900; // 最終進化は6体→4体(強すぎたため) // 1本で渡る敵の数、糸の進む速さ
        // 渡っていく敵の順番：近い敵から、次々に近い敵へ
        const chain = []; let from = { x: px, y: py - 10 };
        for (let k = 0; k < K; k++) {
          let best = null, bd = HOP;
          this.enemies.children.iterate((e) => { if (e && e.active && !chain.includes(e)) { const d = Phaser.Math.Distance.Between(from.x, from.y, e.x, e.y - 20); if (d < bd) { bd = d; best = e; } } });
          if (!best) break; chain.push(best); from = { x: best.x, y: best.y - 20 };
        }
        if (!chain.length) return false;
        const g = this.add.graphics().setDepth(8), t0 = now, col = evo ? 0xe8b830 : 0xc81828, hi = evo ? 0xfff0a0 : 0xff7080;
        const pos = (k) => (k < 0 ? { x: this.player.x, y: this.player.y - 10 } : { x: chain[k].x, y: chain[k].y - 20 });
        let seg = 0, segT = now, done = false, doneAt = 0; const wraps = [];
        // 毛糸を1本描く(ゆるみの曲線。ゆるみが大きいほど、たるむ)。よった筋を斜めに入れる
        const yarn = (a, b, slack, k, alpha) => {
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
          const sway = Math.sin((this.time.now - t0) / 140 + k) * 6 * slack;
          const cx = (a.x + b.x) / 2 + nx * (slack * len * 0.22 + sway), cy = (a.y + b.y) / 2 + ny * (slack * len * 0.22 + sway) + slack * 10;
          const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(a.x, a.y), new Phaser.Math.Vector2(cx, cy), new Phaser.Math.Vector2(b.x, b.y));
          const pts = curve.getPoints(Math.max(8, Math.floor(len / 10)));
          g.lineStyle(4, 0x3a0408, 0.8 * alpha).strokePoints(pts).lineStyle(2.6, col, alpha).strokePoints(pts);
          for (let q = 1; q < pts.length; q++) { const m = pts[q], o = pts[q - 1], ux = (m.x - o.x), uy = (m.y - o.y), ul = Math.hypot(ux, uy) || 1; g.lineStyle(1, hi, 0.8 * alpha).lineBetween(m.x - uy / ul * 1.5 - ux / ul * 2, m.y + ux / ul * 1.5 - uy / ul * 2, m.x + uy / ul * 1.5, m.y - ux / ul * 1.5); }
          return pts;
        };
        this.extraObjs.push({ update: (n) => {
          g.clear();
          const fade = done ? Math.max(0, 1 - (n - doneAt - 350) / 300) : 1;
          // 渡り終えた区間：ぴんと張った糸(少しだけたるむ)
          for (let k = 0; k < seg; k++) { const pts = yarn(pos(k - 1), pos(k), 0.12, k, fade); this.enemies.children.iterate((e) => { if (e && e.active && !chain.includes(e) && pts.some((q) => Phaser.Math.Distance.Between(q.x, q.y, e.x, e.y - 20) < 14)) { e.boundUntil = n + P.bindMs * 0.5; } }); } // 張った糸に触れた敵も、足をとられる
          if (!done) { // 飛んでいる区間：投げ縄のように、大きくたるみながら伸びる
            const a = pos(seg - 1), b = chain[seg].active ? pos(seg) : null;
            if (!b) { done = true; doneAt = n; }
            else {
              const len = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y), p = Math.min(1, (n - segT) / (len / SPD * 1000));
              yarn(a, { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p }, 1 - p * 0.85, seg, 1);
              if (p >= 1) { // 巻きついて、しばる
                const e = chain[seg]; e.boundUntil = n + P.bindMs * ED; this.damageEnemy(e, dmg); wraps.push({ e, t: n });
                if (evo) this.evoSparks(e.x, e.y - 20, 5, 30);
                seg += 1; segT = n;
                if (seg >= chain.length) { done = true; doneAt = n; }
              }
            }
          }
          wraps.forEach((w, k) => { // 敵の体に、ぐるぐると巻きついた毛糸
            if (!w.e.active) return; const q = Math.min(1, (n - w.t) / 200);
            for (let r = 0; r < 3; r++) g.lineStyle(2.4, col, fade * q).strokeEllipse(w.e.x, w.e.y - 14 - r * 9, 30 - r * 3, 9);
          });
          if (done && n - doneAt > 650) { g.destroy(); return false; } return true;
        } });
        return true;
      }
      case 'rose': { // 花びらが自分のまわりに渦を巻き、触れた敵をかじる
        // 最終進化：金の光はつけず、深紅の大輪の薔薇4輪と、とげのある茨の輪。ゆっくり回して目にやさしく、長く続く
        const NP = evo ? 22 : 18, SPD = evo ? 2.2 : 5, DUR = P.durationMs * (evo ? P.evoDurationMul : 1);
        const petals = []; for (let i = 0; i < NP; i++) petals.push(this.add.image(px, py, 'rose_card').setDepth(9).setScale(evo ? 0.42 : 0.36)); // 小さな薔薇がたくさん回る
        const blooms = evo ? [0, 1, 2, 3].map(() => this.add.image(px, py, 'rose_card').setDepth(9).setScale(0.5)) : [];
        const vine = null; // 茨の輪はやめた(サトシさんの判断)
        const t0 = now; const last = new Map();
        this.extraObjs.push({ update: (n) => {
          const t = (n - t0) / 1000, x0 = this.player.x, y0 = this.player.y;
          const alpha = Math.max(0, Math.min(1, (n - t0) / 300, (DUR - (n - t0)) / 500));
          petals.forEach((p, i) => { const r = (40 + (i % 3) * 30 + Math.sin(t * 3 + i) * 6) * EA; const a = t * SPD + i / NP * Math.PI * 2; p.setPosition(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * 0.8); p.rotation = Math.sin(t * 3 + i) * 0.4; p.setAlpha(alpha); });
          blooms.forEach((b, i) => { const a = -t * 0.9 + i * Math.PI / 2, r = P.radius * EA * 0.78; b.setPosition(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * 0.8).setRotation(t * 0.6 + i).setAlpha(alpha).setScale(0.5 + Math.sin(t * 2 + i) * 0.03); }); // ゆっくり回る大輪の薔薇
          if (vine) { // とげのある茨の輪
            const R = P.radius * EA; vine.clear().lineStyle(4, 0x1e3a14, 0.85 * alpha).strokeEllipse(x0, y0, R * 2, R * 1.6).lineStyle(2, 0x3a6a24, 0.7 * alpha).strokeEllipse(x0, y0, R * 2 - 6, R * 1.6 - 5);
            for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2 + t * 0.3, ex = x0 + Math.cos(a) * R, ey = y0 + Math.sin(a) * R * 0.8; vine.fillStyle(0x1e3a14, 0.9 * alpha).fillTriangle(ex, ey, ex + Math.cos(a + 0.4) * 9, ey + Math.sin(a + 0.4) * 9 * 0.8, ex + Math.cos(a) * 3, ey + Math.sin(a) * 3); }
          }
          hitIn(x0, y0, P.radius * EA, (e) => { if (!(last.get(e) > n - P.tickMs)) { last.set(e, n); this.damageEnemy(e, dmg); } });
          this.clearShots(x0, y0, P.radius * EA); // 花びらの渦で、敵の弾も消す
          this.guardUp(200, true); // 使用中は守る力アップ(文字は出さない)
          if (n - t0 > DUR) { petals.forEach((p) => p.destroy()); blooms.forEach((b) => b.destroy()); if (vine) vine.destroy(); return false; } return true;
        } });
        return true;
      }
      case 'umbrella': { // 扇子を回しながら前へ投げる。進んだあと、手元へ戻ってくる
        if (!near) return false;
        for (const dirA of evo ? [face, face + Math.PI] : [face]) { // 最終進化は、前と後ろへ2本
          const u = this.add.image(px, py, this.evoTex('umbrella', 'fan')).setScale(P.scale * ES).setDepth(9); const t0 = now; let hit = new Set(), back = false, sp = 0, hits = 0;
          const maxHits = Math.round(P.maxHits * (evo ? P.evoHitsMul : 1)); // 貫く数に上限(最終進化は1.5倍)
          if (evo) this.evoAura(u);
          this.extraObjs.push({ update: (n, dt) => {
            const p = Math.min(1, (n - t0) / (P.flightMs * (evo ? 1.25 : 1))); u.rotation += 10 * dt;
            if (p >= 0.5 && !back) { back = true; hit = new Set(); } // 戻りでも、もう一度当たる
            const k = Math.sin(p * Math.PI), RG = P.range * (evo ? 1.3 : 1);
            u.setPosition(this.player.x + Math.cos(dirA) * RG * k, this.player.y + Math.sin(dirA) * RG * k);
            if (evo && (sp += dt) > 0.07) { sp = 0; this.evoSparks(u.x, u.y, 1, 24); }
            hitIn(u.x, u.y, 36 * EA, (e) => { if (!hit.has(e) && hits < maxHits) { hit.add(e); hits += 1; this.damageEnemy(e, dmg); } });
            this.clearShots(u.x, u.y, 48 * EA); // 扇子の風で、敵の弾も払い消す
            if (p >= 1) { u.destroy(); return false; } return true;
          } });
        }
        return true;
      }
      case 'guillotine': { // まわりのどこかに、大きな刃が落ちてくる(最終進化は3枚つづけて)
        for (let gi = 0; gi < (evo ? 3 : 1); gi++) this.time.delayedCall(gi * 180, () => {
        const W = P.width * EA, H = P.height * EA;
        const tx = gi === 0 && near ? near.x : px + (Math.random() * 2 - 1) * P.area, ty = gi === 0 && near ? near.y : py + (Math.random() * 2 - 1) * P.area;
        const shadow = this.add.rectangle(tx, ty, W, H, 0x000000, 0.35).setDepth(2).setScale(0.3); // 落ちる場所の影(横長の四角)
        this.tweens.add({ targets: shadow, scale: 1, duration: 380 });
        const topY = evo ? ty - 420 : this.cameras.main.scrollY - 80; // 最終進化でないときは、画面の上のはしの外から落ちる
        const b = this.add.image(tx, topY, this.evoTex('guillotine', 'guillotine')).setScale(P.scale * (P.widthScale || 1) * EA, P.scale * EA).setDepth(10); // 横幅だけ縮める
        if (evo) this.evoAura(b);
        this.tweens.add({ targets: b, y: ty - 10, delay: evo ? 250 : 120, duration: evo ? 160 : 300, ease: 'Quad.easeIn', onComplete: () => {
          this.cameras.main.shake(110, 0.005); // 揺れは弱め
          // 刃と同じ、横長の四角の中にいる敵に当たる
          this.enemies.children.iterate((e) => { if (e && e.active && Math.abs(e.x - tx) < W / 2 && Math.abs(e.y - ty) < H / 2 + 20) this.damageEnemy(e, dmg); });
          this.burstPetals(tx, ty); this.burstPetals(tx, ty);
          if (evo) this.evoSparks(tx, ty, 14, W * 0.6);
          this.tweens.add({ targets: [b, shadow], alpha: 0, delay: 150, duration: 250, onComplete: () => { b.destroy(); shadow.destroy(); } });
        } });
        });
        return true;
      }
      case 'bloodpetal': { // 毒入りの本命チョコ：前に置く→敵を誘い寄せる→毒をまき散らす→毒だまりが残る
        const cx = px + Math.cos(face) * P.place, cy = py + Math.sin(face) * P.place;
        const ch = this.add.image(cx, cy, this.memberTex('chocolate')).setScale(evo ? 0.35 : 0.25).setDepth(4); // 絵を4倍のドット絵にしたので、表示は1/4(見た目の大きさは前と同じ)
        if (evo) this.evoAura(ch);
        this.tweens.add({ targets: ch, y: cy - 6, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        const aura = this.add.circle(cx, cy, P.lureRadius, 0xff6090, 0.06).setDepth(2); // 甘い香りの届く範囲
        const lure = { x: cx, y: cy, r: P.lureRadius, until: now + P.lureMs };
        this.lures.push(lure);
        const t0 = now; let burst = false, poolUntil = 0; const last = new Map();
        // 毒だまりの形：まん中の大きな水たまり＋まわりに飛び散ったしぶき(丸の集まり)。当たる範囲も同じ形
        const R = P.burstRadius * EA, SQ = 0.6; // SQ：床に広がって見えるよう、たてを縮める
        const blobs = [{ x: cx, y: cy + 8, r: R * 0.62 }];
        const lobes = 4 + Math.floor(Math.random() * 3);
        for (let k = 0; k < lobes; k++) { // 水たまりのふちの、ふくらみ
          const a = (k / lobes) * Math.PI * 2 + Math.random() * 0.6, d = R * (0.45 + Math.random() * 0.3);
          blobs.push({ x: cx + Math.cos(a) * d, y: cy + 8 + Math.sin(a) * d * SQ, r: R * (0.25 + Math.random() * 0.15) });
        }
        const drops = 6 + Math.floor(Math.random() * 4);
        for (let k = 0; k < drops; k++) { // 飛び散ったしぶき
          const a = Math.random() * Math.PI * 2, d = R * (0.95 + Math.random() * 0.55);
          blobs.push({ x: cx + Math.cos(a) * d, y: cy + 8 + Math.sin(a) * d * SQ, r: 7 + Math.random() * 9, drop: true });
        }
        const inPool = (e) => blobs.some((b) => { const dx = e.x - b.x, dy = (e.y - b.y) / SQ; return dx * dx + dy * dy < (b.r + 10) * (b.r + 10); });
        const hitPool = (fn) => this.enemies.children.iterate((e) => { if (e && e.active && inPool(e)) fn(e); });
        // 液体らしく：なめらかな楕円を重ねる。ふくらみとまん中を「つなぎ」の楕円でつないで、ひと続きの水たまりにする
        const bridges = blobs.slice(1, lobes + 1).map((b) => ({ x: (b.x + cx) / 2, y: (b.y + cy + 8) / 2, r: (b.r + blobs[0].r) * 0.42, drop: false }));
        const all = [...blobs, ...bridges], ph = all.map(() => Math.random() * Math.PI * 2);
        const pool = this.add.graphics().setDepth(1).setVisible(false);
        // リアルな毒：濁った黒緑の泥のような液。まだらな濃淡と、油の膜のにぶい光、ゆっくり湧く濁った泡
        const mottle = blobs.filter((b) => !b.drop).flatMap((b) => Array.from({ length: 14 }, () => ({ x: b.x + (Math.random() - 0.5) * b.r * 1.5, y: b.y + (Math.random() - 0.5) * b.r * 1.5 * SQ, r: b.r * (0.05 + Math.random() * 0.14), dark: Math.random() < 0.7 })));
        const drawPool = (alpha, n) => {
          pool.clear().setAlpha(0.9 * alpha); // 不透明で塗って、まとめて透かす(重なりの境目を出さない)
          alpha = 1;
          const wob = (i) => 1 + Math.sin(n / 600 + ph[i]) * 0.02; // とろりと重い液面(ゆっくり、小さく揺れる)
          if (evo) all.forEach((b, i) => pool.fillStyle(0x4a5a14, alpha).fillEllipse(b.x, b.y, b.r * 2.3 * wob(i), b.r * 2.3 * SQ * wob(i))); // 最終進化：にじみ出した外側の汚れ
          all.forEach((b, i) => pool.fillStyle(0x070a04, alpha).fillEllipse(b.x, b.y, b.r * 2.12 * wob(i), b.r * 2.12 * SQ * wob(i))); // 黒いふち(床にしみこんだところ)
          all.forEach((b, i) => pool.fillStyle(0x121a06, alpha).fillEllipse(b.x, b.y - 1, b.r * 1.9 * wob(i), b.r * 1.9 * SQ * wob(i))); // 濁った黒緑
          mottle.forEach((m) => pool.fillStyle(m.dark ? 0x080c03 : 0x222e0a, 0.85).fillEllipse(m.x, m.y, m.r * 2, m.r * 2 * SQ)); // まだらな濃淡
          blobs.forEach((b) => { // 油の膜のにぶい光(弱く、虹色がかった)
            if (b.drop) return;
            pool.fillStyle(0x7a8a6a, 0.16).fillEllipse(b.x - b.r * 0.3, b.y - b.r * 0.32 * SQ, b.r * 0.8, b.r * 0.12);
            pool.fillStyle(0x6a5a7a, 0.12).fillEllipse(b.x - b.r * 0.22, b.y - b.r * 0.24 * SQ, b.r * 0.5, b.r * 0.08);
          });
          if (evo) { // 最終進化：重たく立ちのぼる、濁った毒の煙
            for (let k = 0; k < 6; k++) { const q = ((n / 1400) + k / 6) % 1, bb = blobs[k % (lobes + 1)], wx = bb.x + Math.sin(n / 700 + k * 1.7) * bb.r * 0.5;
              pool.fillStyle(0x3a4426, (1 - q) * 0.4).fillCircle(wx, bb.y - q * 60, 8 + q * 18); }
          }
          for (let k = 0; k < 3; k++) { // ゆっくり湧いて、はじける濁った泡
            const b = blobs[(Math.floor(n / 700) + k * 2) % (lobes + 1)], q = ((n / 700) + k * 0.33) % 1;
            const bx = b.x + Math.cos(k * 2.1) * b.r * 0.45, by = b.y + Math.sin(k * 2.1) * b.r * 0.45 * SQ;
            pool.fillStyle(0x24320e, 0.9 * (1 - q * q)).fillCircle(bx, by, 1.5 + q * 3.5).lineStyle(1, 0x5a6a3a, 0.5 * (1 - q)).strokeCircle(bx, by, 1.5 + q * 3.5);
          }
        };
        this.extraObjs.push({ update: (n) => {
          if (!burst && n - t0 >= P.lureMs) { // 毒をまき散らす
            burst = true; poolUntil = n + P.poolMs * ED;
            if (evo) this.evoSparks(cx, cy, 16, R);
            this.lures = this.lures.filter((l) => l !== lure);
            this.tweens.killTweensOf(ch); ch.destroy(); aura.destroy();
            for (let k = 0; k < 14; k++) {
              const d = this.add.circle(cx, cy, 3 + Math.random() * 4, Math.random() < 0.5 ? 0x2a3a10 : 0x101806, 0.95).setDepth(8);
              const b = blobs[(k % (blobs.length - 1)) + 1];
              this.tweens.add({ targets: d, x: b.x, y: b.y, alpha: 0, duration: 420, onComplete: () => d.destroy() });
            }
            hitPool((e) => this.damageEnemy(e, dmg));
            this.cameras.main.shake(90, 0.0025); // はじけた手ごたえ
            pool.setVisible(true);
          }
          if (burst) { // 毒だまり：上にいる敵を少しずつ削る
            hitPool((e) => { if (!(last.get(e) > n - P.poolTick)) { last.set(e, n); this.damageEnemy(e, P.poolDamage * (dmg / P.damage), true); } });
            const grow = Math.min(1, (n - (poolUntil - P.poolMs * ED)) / 200); // 一瞬で広がる
            drawPool(Math.min(grow, (poolUntil - n) / 1200), n); // 最後の1.2秒で消えていく
            if (n >= poolUntil) { pool.destroy(); return false; }
          }
          return true;
        } });
        return true;
      }
      default: return false;
    }
  }

  // ------------------------------------------------ 必殺技
  useSpecial() {
    if (this.over || this.special < C.special.max || this.specialFx) return;
    this.special -= C.special.max; // 1回分だけ使う(ためた分は残る)
    sfx(this, 'special', 0.8, 0);
    const SP = C.special;
    // 画面が赤い満月の色に染まる
    const moon = this.add.rectangle(0, 0, VIEW.width, VIEW.height, SP.moonColor, 0).setOrigin(0).setScrollFactor(0).setDepth(60).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.tweens.add({ targets: moon, fillAlpha: SP.moonAlpha, duration: 200 });
    const { width: W, height: H } = VIEW;
    const cam = this.cameras.main;
    // 派手な始まり：光る・揺れる・ぐっと寄る
    cam.flash(260, 255, 70, 90);
    cam.shake(260, 0.008);
    // 赤い満月の写真を、戦いの画面全体に透かして重ねる(黒い所は透けるので、月だけが浮かぶ)
    const moonDisc = this.add.image(W / 2, H / 2, 'blood_moon').setScrollFactor(0).setDepth(55).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const mBase = Math.max(W / moonDisc.width, H / moonDisc.height) * SP.moonScale; // 月が画面いっぱいになる
    moonDisc.setScale(mBase * 1.25);
    this.tweens.add({ targets: moonDisc, alpha: SP.moonImageAlpha, scale: mBase, duration: 600, ease: 'Cubic.easeOut' }); // ゆっくり浮かび上がる
    this.tweens.add({ targets: moonDisc, scale: mBase * 1.04, delay: 600, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // かすかに脈打つ
    // カットイン：用意した画像(special_<名前>.jpg)があれば画面いっぱいに出す。無いときは、大きな歩く絵と技の名前の帯
    const spKey = `special_${this.ch.key}`;
    const cut = this.add.container(0, 0).setScrollFactor(0).setDepth(102);
    if (this.textures.exists(spKey)) {
      const src = this.textures.get(spKey).getSourceImage();
      const pic = this.add.image(W / 2, H / 2, spKey).setScale(Math.max(W / src.width, H / src.height) * 1.08);
      const shade = this.add.rectangle(0, H - 150, W, 150, 0x000000, 0.6).setOrigin(0); // 技の名前を読みやすくする帯
      const edge = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setStrokeStyle(16, 0xa01020, 0.9); // 赤いふち
      const title = ja(this, W - 40, H - 92, this.ch.special, 46, '#ffffff', { stroke: '#a01020', strokeThickness: 9 }).setOrigin(1, 0.5);
      const sub = en(this, W - 40, H - 40, `${this.ch.nameEn}  -  SPECIAL`, 18, '#ffb0a0').setOrigin(1, 0.5);
      cut.add([pic, shade, edge, title, sub]);
      cut.setAlpha(0);
      this.tweens.add({ targets: cut, alpha: 1, duration: 120 });
      this.tweens.add({ targets: pic, scale: pic.scale / 1.08, duration: C.special.cutinMs, ease: 'Sine.easeOut' }); // 少しずつ寄る
      title.x += 120; this.tweens.add({ targets: title, x: W - 40, duration: 260, ease: 'Cubic.easeOut' });
      this.time.delayedCall(C.special.cutinMs - 180, () => this.tweens.add({ targets: cut, alpha: 0, duration: 180, onComplete: () => cut.destroy() }));
    } else {
      const band = this.add.rectangle(W / 2, H / 2, W, 130, 0x000000, 0.75);
      const stripe = this.add.rectangle(W / 2, H / 2, W, 130, this.ch.color, 0.18);
      const portrait = this.add.sprite(-120, H / 2 + 10, this.ch.key).setScale(1.6).setTint(charTintOf(this.ch.key));
      const title = ja(this, W + 200, H / 2 - 6, this.ch.special, 40, '#ffffff', { stroke: '#a01020', strokeThickness: 8 }).setOrigin(0.5);
      const sub = en(this, W + 200, H / 2 + 38, `${this.ch.nameEn}  -  SPECIAL`, 16, '#ffb0a0').setOrigin(0.5);
      cut.add([band, stripe, portrait, title, sub]);
      band.scaleY = 0; stripe.scaleY = 0;
      this.tweens.add({ targets: [band, stripe], scaleY: 1, duration: 120 });
      this.tweens.add({ targets: portrait, x: 180, duration: 220, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: [title, sub], x: W / 2 + 90, duration: 260, ease: 'Cubic.easeOut' });
      this.time.delayedCall(800, () => this.tweens.add({ targets: cut, alpha: 0, duration: 220, onComplete: () => cut.destroy() }));
    }
    const nameTxt = moonDisc; // 終わるときに、満月も一緒に消す
    const fx = { moon, nameTxt, start: this.time.now, hit: new Map() };
    const make = { mona: () => this.spMona(fx), miu: () => this.spMiu(fx), rinka: () => this.spRinka(fx), momoka: () => this.spMomoka(fx) }[this.ch.key];
    this.specialFx = fx;
    // カットインのあいだは、ゲームの時間を止める。終わってから技が始まる
    this.cutin = true;
    this.physics.pause();
    this.setActorsPaused(true);
    this.time.delayedCall(C.special.cutinMs, () => {
      if (this.over) return;
      this.cutin = false;
      this.physics.resume();
      this.setActorsPaused(false);
      fx.start = this.time.now;
      make();
    });
  }

  endSpecial() {
    const fx = this.specialFx;
    if (!fx) return;
    if (fx.cleanup) fx.cleanup();
    this.tweens.add({ targets: fx.moon, fillAlpha: 0, duration: 300, onComplete: () => fx.moon.destroy() });
    this.tweens.killTweensOf(fx.nameTxt);
    this.tweens.add({ targets: fx.nameTxt, alpha: 0, duration: 400, onComplete: () => fx.nameTxt.destroy() });
    this.specialFx = null;
  }

  // 同じ敵に、tickMs より短い間かくで何度も当てない
  canHit(fx, e, tickMs) {
    const now = this.time.now, last = fx.hit.get(e);
    if (last !== undefined && now - last < tickMs) return false;
    fx.hit.set(e, now);
    return true;
  }

  // もな：桃色の糸が8方向へ、ジグザグに縫い進む(縫い目に白い針目)。1回だけ(2回だと強すぎたため)
  spMona(fx) {
    const P = C.special.mona;
    const g = this.add.graphics().setDepth(9);
    const cx = this.player.x, cy = this.player.y - 10, t0 = this.time.now;
    // 8本の糸の先頭に、上下に動く縫い針
    const needles = [];
    for (let i = 0; i < P.threads; i++) needles.push(this.add.image(cx, cy, 'needle').setScale(0.9).setDepth(10).setRotation(Math.PI * 3 / 4)); // 絵の針先は右上なので、135度回して針先を下に向ける
    fx.cleanup = () => { g.destroy(); needles.forEach((n) => n.destroy()); };
    fx.update = (now) => {
      const age = now - t0;
      const len = Math.min(P.maxLen, (P.speed * age) / 1000);
      const fade = Math.max(0, Math.min(1, (P.durationMs - age) / P.fadeMs));
      g.clear();
      const segs = [];
      for (let i = 0; i < P.threads; i++) {
        const a = (i / P.threads) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
        // 下糸(うっすら)と、ミシン目(点線の上糸)
        g.lineStyle(2, 0xb07888, 0.35 * fade).lineBetween(cx, cy, cx + ux * len, cy + uy * len);
        for (let d = 0; d < len; d += P.stitch + P.gap) {
          const d2 = Math.min(len, d + P.stitch);
          g.lineStyle(4, 0xe8c3cc, 0.95 * fade).lineBetween(cx + ux * d, cy + uy * d, cx + ux * d2, cy + uy * d2);
          g.lineStyle(1.5, 0xffffff, 0.8 * fade).lineBetween(cx + ux * d, cy + uy * d - 1, cx + ux * d2, cy + uy * d2 - 1);
          g.fillStyle(0x5a2030, 0.8 * fade).fillCircle(cx + ux * d2, cy + uy * d2, 1.6); // 針穴
        }
        segs.push({ x1: cx, y1: cy, x2: cx + ux * len, y2: cy + uy * len });
        // 先頭の針：縫い進むあいだは、上下にトントン動く
        const n = needles[i], going = len < P.maxLen;
        n.setPosition(cx + ux * len, cy + uy * len - 14 - (going ? Math.abs(Math.sin(now / 35)) * 10 : 0)).setAlpha(going ? 1 : Math.max(0, fade - 0.3));
      }
      // 糸に縫われた敵：しびれて止まり、出血する
      this.enemies.children.iterate((e) => {
        if (!e || !e.active) return;
        for (const sg of segs) {
          const q = Phaser.Geom.Line.GetNearestPoint(new Phaser.Geom.Line(sg.x1, sg.y1, sg.x2, sg.y2), new Phaser.Geom.Point(e.x, e.y));
          const along = (q.x - cx) * (sg.x2 - cx) + (q.y - cy) * (sg.y2 - cy);
          if (along >= 0 && Phaser.Math.Distance.Between(q.x, q.y, e.x, e.y) < P.hitWidth + 12) {
            if (this.canHit(fx, e, P.tickMs)) {
              e.stunUntil = now + P.stunMs; // しびれ
              e.bleedUntil = now + P.bleedMs; e.bleedDmg = P.bleedDamage; // 出血
              this.damageEnemy(e, this.specialDamage(P.damage));
            }
            break;
          }
        }
      });
      if (age >= P.durationMs) this.endSpecial();
    };
  }

  // 美雨：前の向きの扇形に、注射が雨のように降りそそぐ。0.1秒ごとに当たる
  spMiu(fx) {
    const P = C.special.miu, half = Phaser.Math.DegToRad(P.halfAngleDeg);
    let nextDrop = 0;
    fx.update = (now) => {
      const px = this.player.x, py = this.player.y, face = this.facing;
      if (now >= nextDrop) {
        nextDrop = now + 30;
        for (let i = 0; i < 6; i++) { // 注射を6本ずつ降らせる
          const a = face + (Math.random() * 2 - 1) * half, r = 40 + Math.random() * (P.range - 40);
          const tx = px + Math.cos(a) * r, ty = py + Math.sin(a) * r;
          const s = this.add.image(tx, ty - 120, 'syringe_v2').setDepth(9).setScale(0.45).setRotation(Math.PI * 3 / 4); // 本物らしい注射器(絵の針先は右上なので、135度回して下に向ける)
          this.tweens.add({ targets: s, y: ty, duration: 160, ease: 'Quad.easeIn', onComplete: () => {
            const splash = this.add.circle(tx, ty, 4, 0xd01828, 0.8).setDepth(8); // 赤いしぶき
            this.tweens.add({ targets: splash, scale: 4, alpha: 0, duration: 260, onComplete: () => splash.destroy() });
            this.tweens.add({ targets: s, alpha: 0, duration: 120, onComplete: () => s.destroy() });
          } });
        }
      }
      this.enemies.children.iterate((e) => {
        if (!e || !e.active) return;
        const d = Phaser.Math.Distance.Between(px, py, e.x, e.y);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - py, e.x - px) - face));
        if (d < P.range && diff < half && this.canHit(fx, e, P.tickMs)) this.damageEnemy(e, this.specialDamage(P.damage));
      });
      if (now - fx.start >= P.durationMs) this.endSpecial();
    };
  }

  // 凛花：金棒をかついで力をため、3回つづけて振り下ろす(どん・どん・どん)。大地が揺れ、割れ、土ぼこりが上がる
  spRinka(fx) {
    const P = C.special.rinka;
    const club = this.add.image(this.player.x, this.player.y, 'kanabo').setScale(P.clubScale).setDepth(11).setOrigin(0.2, 0.9);
    let done = 0;
    fx.cleanup = () => { this.tweens.killTweensOf(club); club.destroy(); };
    const slam = () => {
      const px = this.player.x, py = this.player.y, face = this.facing;
      const sx = px + Math.cos(face) * P.shockOffset, sy = py + Math.sin(face) * P.shockOffset;
      const right = Math.cos(face) >= 0;
      // 金棒を振りかぶって、たたきつける
      club.setPosition(px + (right ? 14 : -14), py - 10).setFlipX(!right);
      club.setRotation(right ? -2.2 : 2.2);
      this.tweens.add({ targets: club, rotation: right ? 0.6 : -0.6, duration: 120, ease: 'Quad.easeIn' });
      this.time.delayedCall(110, () => {
        this.cameras.main.shake(300, 0.026);
        this.cameras.main.flash(120, 120, 80, 40);
        // 地割れ
        const crack = this.add.graphics().setDepth(2);
        // 地割れ：まん中から放射状に、ぎざぎざに伸びて枝分かれし、先へいくほど細くなる
        const crackLine = (x0, y0, a, len, w, depth) => {
          let cx = x0, cy = y0; const steps = 6;
          for (let s2 = 0; s2 < steps; s2++) {
            const k = 1 - s2 / steps; a += (Math.random() - 0.5) * 0.7;
            const nx = cx + Math.cos(a) * len / steps, ny = cy + Math.sin(a) * len / steps * 0.62;
            crack.lineStyle(w * k + 2, 0x000000, 0.95).lineBetween(cx, cy, nx, ny);
            crack.lineStyle(Math.max(1, w * k * 0.3), 0x2a2a2a, 0.7 * k).lineBetween(cx - 1, cy - 1, nx - 1, ny - 1); // 割れ目のふちのかすかな明かり
            if (depth < 1 && Math.random() < 0.3) crackLine(nx, ny, a + (Math.random() < 0.5 ? -0.8 : 0.8), len * 0.4, w * k * 0.6, depth + 1); // 枝分かれ
            cx = nx; cy = ny;
          }
        };
        for (let i = 0; i < 9; i++) crackLine(sx, sy, (i / 9) * Math.PI * 2 + Math.random() * 0.4, P.shockRadius * (0.55 + Math.random() * 0.35), 7, 0);
        this.tweens.add({ targets: crack, alpha: 0, delay: 700, duration: 700, onComplete: () => crack.destroy() });
        // 大地の波(茶色の輪)
        const ring = this.add.ellipse(sx, sy, 40, 24, 0x000000, 0).setStrokeStyle(10, 0x8a6a3a, 0.9).setDepth(3);
        this.tweens.add({ targets: ring, scaleX: P.shockRadius / 20, scaleY: P.shockRadius / 20, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
        // 土ぼこり
        for (let i = 0; i < 18; i++) {
          const d = this.add.circle(sx, sy, 12 + Math.random() * 14, 0x7a6448, 0.55).setDepth(8);
          const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * P.shockRadius;
          this.tweens.add({ targets: d, x: sx + Math.cos(a) * r, y: sy + Math.sin(a) * r * 0.6 - 10, scale: 2.2, alpha: 0, duration: 600 + Math.random() * 300, onComplete: () => d.destroy() });
        }
        // 岩の破片
        for (let i = 0; i < 20; i++) {
          const r = this.add.image(sx, sy, 'rock').setDepth(9).setScale(2 + Math.random() * 1.5);
          const a = Math.random() * Math.PI * 2, dist = 50 + Math.random() * P.shockRadius;
          this.tweens.add({ targets: r, x: sx + Math.cos(a) * dist, y: sy + Math.sin(a) * dist * 0.7 - 30, angle: 360, alpha: 0, duration: 460, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
        }
        // 当たり：前の半円と、地響きの円
        this.enemies.children.iterate((e) => {
          if (!e || !e.active) return;
          const d = Phaser.Math.Distance.Between(px, py, e.x, e.y);
          const inFront = d < P.radius && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - py, e.x - px) - face)) <= Math.PI / 2;
          const inShock = Phaser.Math.Distance.Between(sx, sy, e.x, e.y) < P.shockRadius;
          if (inFront || inShock) this.damageEnemy(e, this.specialDamage(P.damage));
        });
      });
    };
    fx.update = (now) => {
      const t = now - fx.start;
      if (done < P.slams && t >= P.chargeMs + done * P.slamGapMs) { done += 1; slam(); }
      if (t >= P.chargeMs + P.slams * P.slamGapMs + 200) this.endSpecial();
    };
  }

  // 百花：歌声が音の雷になって16方向へ飛ぶ(1.5秒あけて2回)。画面の端で3回まで跳ね返る。当たった敵は5秒止まる
  spMomoka(fx) {
    const P = C.special.momoka;
    const bolts = [];
    let waves = 0;
    // 1回分の音の雷を、キャラから全方向へ放つ。2回目は向きを半分ずらす(サトシさんの判断で2回)
    const addWave = () => {
      this.cameras.main.flash(300, 120, 220, 255);
      const off = waves * Math.PI / P.bolts;
      for (let i = 0; i < P.bolts; i++) {
        const a = off + (i / P.bolts) * Math.PI * 2;
        const b = this.add.image(this.player.x, this.player.y, 'soundbolt').setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
        b.vx = Math.cos(a) * P.speed; b.vy = Math.sin(a) * P.speed; b.bounces = 0; b.grow = 1;
        bolts.push(b);
      }
      waves += 1;
    };
    addWave();
    fx.cleanup = () => bolts.forEach((b) => b.destroy());
    fx.update = (now, delta) => {
      if (waves < P.waves && now - fx.start >= waves * P.waveGapMs) addWave();
      const cm = this.cameras.main, view = { left: cm.scrollX, right: cm.scrollX + VIEW.width, top: cm.scrollY, bottom: cm.scrollY + VIEW.height }, dt = delta / 1000; // 見えている範囲
      bolts.forEach((b) => {
        if (!b.active) return;
        b.x += b.vx * dt; b.y += b.vy * dt;
        // 回さずに、飛ぶ向きへまっすぐ向ける(絵の稲妻は右を向いている)
        b.rotation = Math.atan2(b.vy, b.vx);
        // 画面の端で跳ね返る。跳ね返るたびに少し大きくなる
        let bounced = false;
        if (b.x < view.left && b.vx < 0) { b.vx *= -1; bounced = true; }
        if (b.x > view.right && b.vx > 0) { b.vx *= -1; bounced = true; }
        if (b.y < view.top && b.vy < 0) { b.vy *= -1; bounced = true; }
        if (b.y > view.bottom && b.vy > 0) { b.vy *= -1; bounced = true; }
        if (bounced) {
          b.bounces += 1; b.grow += 0.35;
          if (b.bounces > P.bounces) { b.destroy(); return; }
        }
        b.setScale(b.grow * (0.9 + Math.sin(now / 60) * 0.1));
        if (!b.lastTrail || now - b.lastTrail > 40) { // 残像
          b.lastTrail = now;
          const tr = this.add.image(b.x, b.y, 'soundbolt').setDepth(8).setScale(b.scale).setRotation(b.rotation).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: tr, alpha: 0, scale: b.scale * 0.6, duration: 260, onComplete: () => tr.destroy() });
        }
        this.enemies.children.iterate((e) => {
          if (!e || !e.active) return;
          if (Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < 26 * b.grow) {
            e.frozenUntil = now + P.freezeMs; // 5秒止まる
            if (this.canHit(fx, e, 1000)) this.damageEnemy(e, P.damage, true);
          }
        });
      });
      const allOut = waves >= P.waves;
      if (allOut && (now - fx.start >= P.durationMs + (P.waves - 1) * P.waveGapMs || bolts.every((b) => !b.active))) this.endSpecial();
    };
  }

  specialDamage(base) {
    return base * (1 + C.stat.powerPerLv * (this.ch.powerLv - 3));
  }

  // 戦いの画面で、キャラの頭上に吹き出しを出す
  sayBubble(line) { drawBubble(this, this.player.x, this.player.y - 40, line, 200, false); }

  // 倍速：ゲームの時間をまとめて速める(1倍→2倍→4倍)
  cycleSpeed() {
    const list = [1, 2, 4]; window.gurenSpeed = list[(list.indexOf(window.gurenSpeed || 1) + 1) % list.length];
    if (this.hudSpeed) this.hudSpeed.setText(`▶▶ SPEED x${window.gurenSpeed}${IS_TOUCH ? '' : '  [X]'}`).setColor(window.gurenSpeed > 1 ? '#ffd060' : DS.ter);
  }

  openPause() {
    if (this.over || this.scene.isActive('LevelUp') || this.scene.isActive('Pause')) return;
    this.scene.pause();
    this.scene.launch('Pause', { game: this });
  }

  finish(cleared, how = 'time') {
    if (this.over) return;
    this.over = true;
    this.sound.getAll('bgm_battle').forEach((bgm) => fadeSound(this, bgm, 0.35, 0, 1500, () => bgm.stop())); // 曲を静かに止める(入れものが複数あってもすべて)
    this.sound.getAllPlaying().forEach((sn) => { if (sn.key.startsWith('bgm_evo_')) fadeSound(this, sn, 0.45, 0, 1500, () => sn.stop()); }); // 最終進化の曲も止める
    if (cleared) localStorage.setItem('guren_cleared', '1'); // 1回クリアすると、途中でキャラを変えられるようになる
    this.endSpecial();
    this.physics.pause();
    const res = { cleared, how, charKey: this.ch.key, time: this.elapsed, level: this.level, kills: this.kills };
    if (how === 'god') localStorage.setItem('guren_secret', '1'); // 神を倒した印(シークレット衣装の解放に使う)
    this.player.anims.stop();
    this.time.delayedCall(300, () => this.sayBubble(cleared ? this.ch.clearLine : this.ch.loseLine)); // ステージ終了直後のセリフ
    this.time.delayedCall(2300, () => this.scene.start('Story', { cuts: cleared ? (how === 'god' ? STORY.endingB(this.ch) : STORY.endingA(this.ch)) : STORY.gameover(this.ch), next: { key: 'Result', data: res } }));
  }
}

// ---------------------------------------------------------------- レベルが上がったときの3択(名前は英語、説明は日本語)
const UPGRADES = [
  // 武器ではない強化(主人公そのもの)。about：名前の下の一行(速さと体力は脚本ノート「5. 画面の文」の文、鱗粉は Claude の案)
  { name: 'LIGHT STEPS', icon: 'stat_speed', weaponName: '軽い足どり', about: '闇の中を滑るように進む。', desc: '動く速さ10%アップ', ok: (s) => s.speed < 400, apply: (s) => { s.speed *= 1.1; } },
  { name: 'MORE STITCHES', icon: 'stat_hp', weaponName: '縫い直した心臓', about: '光に焼かれぬための、冷たい器。', desc: '体力の上限20アップと、20回復', ok: () => true, apply: (s) => { s.maxHp += 20; s.hp = Math.min(s.maxHp, s.hp + 20); } },
  { name: 'MOTH SCALES', icon: 'stat_magnet', weaponName: '鱗粉', about: '蛾の鱗粉が、散った輝きを呼び寄せる。', desc: '経験値の宝石を拾える範囲30%アップ', ok: (s) => s.magnet < 300, apply: (s) => { s.magnet *= 1.3; } },
];

// 武器はどれも5段階(手に入れたときが LV1、最大 LV5)。steps は LV2・LV3・LV4・LV5 に上がるときの強くなり方
const MAX_WEAPON_LV = 5;
const extraStep = (id, dmg, rate) => (g) => { const w = g.extra[id]; w.dmgMul *= dmg; w.rateMul *= rate; };
const WEAPON_DEFS = {
  knife: { nameEn: 'BEWITCHING KNIFE', nameJa: '魔性の短剣', icon: 'dagger', iconScale: 0.8, desc: '一番近い敵へ投げる、魔性少女のナイフ',
    obtain: () => {},
    steps: [
      ['一度に投げるナイフ1本追加', (g) => { g.stats.knifeCount += 1; }],
      ['ナイフのダメージ30%アップ', (g) => { g.stats.knifeDamage *= 1.3; }],
      ['ナイフが当たる敵の数1体追加', (g) => { g.stats.knifePierce += 1; }],
      ['ナイフ1本追加と、投げる頻度25%アップ', (g) => { g.stats.knifeCount += 1; g.stats.knifeInterval *= 0.8; }],
    ] },
  cleaver: { nameEn: 'HUNGRY CLEAVER', nameJa: '喰らいの包丁', icon: 'knife', iconScale: 0.8, desc: '前へまっすぐ突き通す、いちばん重い一撃。5体まで貫き、倒すと食べて体力が戻る',
    obtain: (g) => { g.stats.hasCleaver = true; },
    steps: [
      ['ダメージ30%アップ', (g) => { g.stats.cleaverDamage *= 1.3; }],
      ['切りつける頻度18%アップ', (g) => { g.stats.cleaverInterval *= 0.85; }],
      ['ダメージ30%アップ', (g) => { g.stats.cleaverDamage *= 1.3; }],
      ['ダメージ50%アップと、頻度18%アップ', (g) => { g.stats.cleaverDamage *= 1.5; g.stats.cleaverInterval *= 0.85; }],
    ] },
  sword: { nameEn: 'PHANTOM SWORD', nameJa: '亡霊君主の剣', icon: 'sword', iconScale: 0.6, desc: '前方を扇形になぎ払う、三日月の風の刃。敵の弾も切り消す',
    obtain: (g) => { g.stats.hasSword = true; },
    steps: [
      ['ダメージ30%アップ', (g) => { g.stats.swordDamage *= 1.3; }],
      ['届く長さ20%アップ', (g) => { g.stats.swordRadius *= 1.2; }],
      ['なぎ払う頻度18%アップ', (g) => { g.stats.swordInterval *= 0.85; }],
      ['ダメージ30%アップと、届く長さ20%アップ', (g) => { g.stats.swordDamage *= 1.3; g.stats.swordRadius *= 1.2; }],
    ] },
};
const EXTRA_DEFS = {
  axe: { nameEn: 'PHANTOM AXE', nameJa: '亡霊君主の斧', icon: 'axe', iconScale: 0.7, desc: '上へ放ると、回りながら弧を描いて落ちる両刃の斧' },
  pentagram: { nameEn: 'KOKKURI PENTAGRAM', nameJa: '狐狗狸の五芒陣', icon: 'pentagram_icon', iconScale: 1, desc: '入った敵を呪う、足元の五芒陣。陣があるあいだは守る力アップ、陣に入った敵の弾は消える' },
  rope: { nameEn: 'CRIMSON ROPE', nameJa: '真紅の縛り縄', icon: 'rope_card', iconScale: 0.9, desc: '投げ縄のように飛んで敵に巻きつき、次の敵へと渡っていく真紅の毛糸。巻きついた敵を2秒しばる' },
  rose: { nameEn: 'MAN-EATING ROSE', nameJa: '人喰い薔薇の渦', icon: 'rose_card', iconScale: 0.9, desc: '自分のまわりで渦を巻き、敵をかじる薔薇の花びら。使用中は守る力アップ、敵の弾も消す' },
  umbrella: { nameEn: 'MOONFLOWER FAN', nameJa: '月下美人の扇子', icon: 'fan', iconScale: 0.9, desc: '前へ投げると戻ってくる扇子。行きと帰りの2回攻撃で、敵の弾も払い消す' },
  guillotine: { nameEn: 'GUILLOTINE', nameJa: '首刈り姫のギロチン', icon: 'guillotine', iconScale: 0.4, iconScaleX: 0.6, desc: 'まわりのどこかに落ちて、敵をまとめて切る大きな刃' },
  bloodpetal: { nameEn: 'POISON CHOCOLATE', nameJa: '毒入りの本命チョコ', icon: 'chocolate', iconScale: 0.325, desc: '甘い香りで敵を誘い寄せ、毒をまき散らす禁断の菓子。毒だまりがしばらく残る' },
};
for (const [id, d] of Object.entries(EXTRA_DEFS)) {
  WEAPON_DEFS[id] = { ...d,
    obtain: (g) => { g.extra[id] = { timer: 0, dmgMul: 1, rateMul: 1 }; },
    steps: [
      ['ダメージ30%アップ', extraStep(id, 1.3, 1)],
      ['使う頻度18%アップ', extraStep(id, 1, 0.85)],
      ['ダメージ30%アップ', extraStep(id, 1.3, 1)],
      ['ダメージ30%アップと、頻度18%アップ', extraStep(id, 1.3, 0.85)],
    ] };
}

// 武器の札：まだ持っていない武器は NEW(LV1)、持っている武器は次の段階(LV5まで)
const SIG_ICONS = { mona: ['needle', 1], miu: ['syringe_v2', 0.85], rinka: ['fist', 0.5], momoka: ['scream', 0.55] }; // 百花：叫ぶ女性の開いた口
// はじめて手に入るときに、札の絵の下に出す武器の特長(Claude の案。実際の動きをもとに書いた)
// 札の名前のすぐ下に出す、武器にまつわる短い1文の物語(Claude の下書き。サトシさんが直す前提)
// 図鑑に出す、長い武器の説明(脚本ノート「4. 武器の説明（フレーバー）」の文)
const FLAVOR = { // 2026-12-03：曲の歌詞のテーマ・映像・ゲームの舞台と結びつけて書き直した(1本88字まで。歌詞の文そのものは使っていない)
  sword: '天国か地獄か、選ばせるのは亡霊の女王。曼陀羅華と蛇の紋を刻んだ長剣は、生まれ変わるたびに同じ相手を探し出す。逃げ道はない。女王の愛を拒む者には、地獄より深い場所が待つ。',
  axe: 'かつての君主が圧殺に愛用していた、重く鈍い刃の斧。亡霊の女王に仕える今も、玉座の間に招かれざる客が来るたび振り下ろされる。聖なる秩序も祈りの声も、力まかせに叩き割る。',
  pentagram: 'お揃いのお守りを分け合い、指を重ねて霊を呼んだ仲良しの陣。内緒の約束は写真一枚で崩れ、誰が嘘つきかも分からない。五芒星の隅に独り残された者が、今も「おともだち」を呼ぶ。',
  guillotine: '美貌を誇る姫は、恋人たちに自分のための争いを求めた。生き血を浴びるほど美しくなると信じ、姫はいつも断頭台での処刑を楽しみにしていた。刃は誘蛾灯のように求婚者を招く。',
  rope: '愛しさが煮えたぎり、罰と断罪にすり替わった者の紅い縄。反省など許さず、相手の首にからみついて離れない。熱は冷めることなく、絡め取った獲物を自分だけの地獄へ引きずりこむ。',
  knife: '魔性の少女たちに魅入られた男が、彼女たちを殺めて首だけを飾るのに使った凶器。永遠に自分だけのものにしたかったのだという。今は人形の手の中で、刃はかつての持ち主の首を探している。',
  umbrella: '水銀灯の揺れる路地裏で、素性を隠して嘘を重ねた乙女の扇。夜光蝶の髪飾りを揺らして舞うたび、救いたい心と殺めたい心が入れ替わる。群がる野次馬の喉元を、冷たい刃が裂く。',
  rose: '人の目に品定めされ続け、嘘で飾ったまま美しく散ると決めた少女の薔薇。造花のように完璧な花弁は、妬む者を誘いこんで貪る。喰われた者は、地の底の不思議の国へ沈んでいく。',
  cleaver: '偽りの好意をまとう客ばかりが集う、地獄の果ての中華料理店の包丁。甘い言葉に疲れた店員たちは、本物の心を探して客を切り分ける。皿に残るのは、いちごジャムのような赤だけ。',
  bloodpetal: '花占いの花びらの代わりに血の雫を落とし、「すき」と「きらい」を混ぜこんだ贈り物。甘い香りで誘いこみ、触れた瞬間に毒をまき散らす。愛も憎しみも、味わえば同じ闇へ溶けていく。',
};
const LORE = {
  knife: '惑わす少女が袖に忍ばせた細い刃。',
  cleaver: '飢えを知る者だけが握れる包丁。',
  sword: '滅びた王国の亡霊が離さぬ剣。',
  axe: 'かつての君主が圧殺に愛用していた。',
  pentagram: '遊びで呼ばれ、帰れなくなった何か。',
  rope: '人形の髪から紡がれた赤い糸。',
  rose: '血だけを吸って咲く、館の薔薇。',
  umbrella: '月夜に舞った舞姫の形見の扇子。',
  guillotine: '姫はいつも断頭台での処刑を楽しみにしていた。',
  bloodpetal: 'すきときらいを溶かした贈り物。',
  sig_mona: '壊れた家族を縫おうとした針。',
  sig_miu: 'あの手術台から持ち出した注射器。',
  sig_rinka: '折った角のかわりに握った拳。',
  sig_momoka: '湖の底で届かなかった最後の叫び。',
};

const FEATURES = {
  knife: 'いつも近い敵をねらう\n2体まで貫く\n遠くまで届く',
  cleaver: '威力がいちばん高い\nまっすぐ5体まで貫く\n倒すと体力が戻る',
  sword: '前の広い範囲をまとめて斬る\n敵の弾を切り消す',
  axe: '当たった敵すべてに大きな威力\n群れの中に落ちると強い',
  pentagram: '呪いで少しずつ削る\n陣の中は守る力アップ\n敵の弾を消す',
  rope: '敵をしばって止める\n次の敵へ渡っていく',
  rose: '自分のまわりをずっと守る\n守る力アップ\n敵の弾を消す',
  umbrella: '行きと帰りの2回当たる\n5体まで貫く\n敵の弾を払い消す',
  guillotine: '横に広い範囲をまとめて切る\n威力が高い',
  bloodpetal: '敵を誘い寄せて集める\n毒だまりが長く残る',
};

const SIG_DESCS = {
  mona: '一番近い敵へ突き刺す、糸を引いた縫い針。通り道の敵にも',
  miu: '近くの敵に2回すばやく刺す注射器',
  rinka: '素手の重い一撃。衝撃はまわりの敵にも',
  momoka: '前へ広がる音の波。段階が上がるほど扇が広がり、最終進化で全方向へ。扇の中の敵の弾もかき消す',
};
function signatureDef(game) {
  const k = game.ch.key, [icon, iconScale] = SIG_ICONS[k];
  const step = (dmg, rate, range) => (g) => { g.sig.dmgMul *= dmg; g.sig.rateMul *= rate; g.sig.rangeMul *= range; };
  return { nameJa: C.signature[k].nameJa, icon, iconScale, desc: SIG_DESCS[k],
    // もなは後半ほど伸びる：はじめの段階はひかえめ、LV3・LV4 と最終進化で大きく強くなる(サトシさんの判断 2026-12-02)
    steps: k === 'mona' ? [
      ['ダメージ20%アップ', step(1.2, 1, 1)],
      ['攻撃頻度25%アップと、届く範囲15%アップ', step(1, 0.8, 1.15)],
      ['ダメージ50%アップ、攻撃頻度25%アップ、届く範囲15%アップ', step(1.5, 0.8, 1.15)],
    ] : [
      ['ダメージ30%アップ', step(1.3, 1, 1)],
      ['攻撃頻度18%アップ', step(1, 0.85, 1)],
      ['届く範囲20%アップ', step(1, 1, 1.2)],
      ['ダメージ30%アップと、頻度18%アップ', step(1.3, 0.85, 1)],
    ] };
}
// LV5 で一気に強くなる(最終進化)。evoIcon は札に出す最終進化版の絵
const EVO = {
  sig: { desc: (g) => g.ch.key === 'rinka' ? '最終進化。百裂拳：殴る回数2倍。ダメージ1.3倍、金の拳になる' : g.ch.key === 'mona' ? '最終進化。ダメージ2.5倍、回数2倍、範囲60%アップ。金の光をまとう' : '最終進化。ダメージ2倍、回数2倍、範囲40%アップ。金の光をまとう',
    run: (g) => { if (g.ch.key === 'rinka') { g.sig.rateMul *= 0.5; g.sig.dmgMul *= 1.3; g.sig.rangeMul *= 1.1; return; } if (g.ch.key === 'momoka') { g.sig.dmgMul *= 2; g.sig.rateMul *= 0.85; g.sig.rangeMul *= 1.4; return; } if (g.ch.key === 'mona') { g.sig.dmgMul *= 2.5; g.sig.rateMul *= C.evo.rate; g.sig.rangeMul *= 1.6; return; } g.sig.dmgMul *= 2; g.sig.rateMul *= C.evo.rate; g.sig.rangeMul *= 1.4; } }, // 凛花は百裂拳(サトシさんの判断)
  knife: { icon: 'dagger_evo', desc: '最終進化。ナイフ2本追加、ダメージ2倍、回数2倍。大きな金の短剣になる', run: (g) => { g.stats.knifeCount += 2; g.stats.knifeDamage *= 2; g.stats.knifeInterval *= C.evo.rate; } },
  cleaver: { icon: 'cleaver_evo', desc: '最終進化。ダメージ2.5倍、回数2倍、8体まで貫く。大きな金の包丁になる', run: (g) => { g.stats.cleaverDamage *= 2.5; g.stats.cleaverInterval *= C.evo.rate; } },
  rose: { desc: '最終進化。ダメージ2倍、大輪の薔薇と茨の輪が加わり、2.5倍長く続く', run: (g) => { g.extra.rose.dmgMul *= 2; } }, // 回数より続く時間(サトシさんの判断)
  pentagram: { desc: '最終進化。ダメージ2倍、陣が2倍以上長く続き、まわりの敵を陣の中へ吸い込む', run: (g) => { g.extra.pentagram.dmgMul *= 2; } }, // 出る回数は上げない(サトシさんの判断)
  sword: { icon: 'sword_evo', desc: '最終進化。ダメージ2倍、届く長さ25%アップ、回数1.5倍。金の刃になる', run: (g) => { g.stats.swordDamage *= 2; g.stats.swordRadius *= 1.25; g.stats.swordInterval *= 0.67; } },
};
const EVO_ICONS = { axe: 'axe_evo', umbrella: 'fan_evo', guillotine: 'guillotine_evo' };
const SIG_EVO_ICONS = { mona: 'needle_evo', miu: 'syringe_evo' };
function evolve(id, g) {
  if (EVO[id]) EVO[id].run(g);
  else { g.extra[id].dmgMul *= 2; g.extra[id].rateMul *= id === 'guillotine' ? 0.8 : C.evo.rate; } // ギロチンは出すぎないように
  g.evo[id] = true;
  const d = id === 'sig' ? null : WEAPON_DEFS[id];
  g.evoBurst(id === 'sig' ? C.signature[g.ch.key].nameJa : d && d.nameJa); // 進化した瞬間の演出(ゲームに戻ったときに見える)
  g.playEvoTheme(id); // その武器のもとになった曲を流す
}
function weaponUpgrades(game) {
  const list = [];
  for (const [id, d] of Object.entries({ sig: signatureDef(game), ...WEAPON_DEFS })) {
    const lv = game.wlv[id] || 0;
    const base = { icon: d.icon, iconScale: d.iconScale, iconScaleX: d.iconScaleX, weaponName: d.nameJa, name: d.nameEn, about: LORE[id === 'sig' ? `sig_${game.ch.key}` : id] }; // about：名前のすぐ下に出す、武器の短い物語
    if (lv === 0) {
      // はじめて手に入るときは、絵の下に特長
      list.push({ ...base, isNew: true, toLv: 1, desc: FEATURES[id] || d.desc, ok: () => true, apply: (s, g) => { d.obtain(g); g.wlv[id] = 1; } });
    } else if (lv < MAX_WEAPON_LV) {
      if (lv + 1 === MAX_WEAPON_LV) { // 最終進化の札
        const icon = (EVO[id] && EVO[id].icon) || EVO_ICONS[id] || (id === 'sig' && SIG_EVO_ICONS[game.ch.key]) || d.icon;
        const evoScale = { syringe_evo: 2.2, needle_evo: 1 }[icon]; // 最終進化の絵が小さいものは、札で大きく出す
        const ed = EVO[id] && EVO[id].desc;
        const desc = (typeof ed === 'function' ? ed(game) : ed) || '最終進化。ダメージ2倍、回数2倍、大きく長く。金の光をまとう';
        list.push({ ...base, icon, ...(evoScale ? { iconScale: evoScale } : {}), isEvo: true, toLv: lv + 1, desc, ok: () => true, apply: (s, g) => { evolve(id, g); g.wlv[id] = lv + 1; } });
      } else {
        const [desc, fn] = d.steps[lv - 1];
        list.push({ ...base, toLv: lv + 1, desc, ok: () => true, apply: (s, g) => { fn(g); g.wlv[id] = lv + 1; } });
      }
    }
  }
  return list;
}

class LevelUpScene extends Phaser.Scene {
  constructor() { super('LevelUp'); }
  // デザイン：入る文を洗い出して決めた(名前9字まで・一行のお話22字まで=2行・説明は最長58字=4行)。
  // 札は上から、印(NEW/LV/EVOLVE)と番号 → 絵 → 名前 → 一行のお話 → 線 → 説明。文は左そろえ
  create(data) {
    const game = data.game;
    const { width, height } = VIEW;
    this.add.rectangle(0, 0, width, height, DS.bg, 0).setOrigin(0); // 背景は0%(後ろの戦いがそのまま見える。札は不透明のまま。サトシさんの判断)
    en(this, 48, 44, 'LEVEL UP', TYPE.h2, DS.pri, { max: 40 }).setOrigin(0, 0.5);
    const sub = en(this, 48, 76, `LV ${game.level}   CHOOSE ONE`, TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5); if (sub.setLetterSpacing) sub.setLetterSpacing(2);
    this.add.rectangle(48, 96, width - 96, 1, DS.line).setOrigin(0, 0.5);
    const all = [...UPGRADES, ...weaponUpgrades(game)];
    const okList = all.filter((u) => u.ok(game.stats, game));
    const canNew = game.weaponCount() < C.maxWeapons;
    const news = Phaser.Utils.Array.Shuffle(okList.filter((u) => u.isNew && canNew));
    const rest = Phaser.Utils.Array.Shuffle(okList.filter((u) => !u.isNew));
    const pool = [...news.slice(0, 1), ...rest, ...news.slice(1)].slice(0, 3); // まだ持っていない武器を1つは入れる
    game.setHudVisible(false); // 戦いの画面の表示は、札の見出しとかさなるので隠す
    const pick = (u) => { u.apply(game.stats, game); game.setHudChar(); game.setHudVisible(true); this.scene.stop(); this.scene.resume('Game'); }; // 属性の段階の表示も更新する
    const cw = 272, ch = 356, gap = 24, top = 112, pad = 20; // 高さは、いちばん長い説明(4行)が収まり、下に余裕が残るように測って決めた
    pool.forEach((u, i) => {
      const x0 = 48 + i * (cw + gap), cx = x0 + cw / 2;
      const card = this.add.rectangle(x0, top, cw, ch, DS.panel, 0.98).setOrigin(0).setStrokeStyle(u.isEvo ? 2 : 1, u.isEvo ? 0xb08a40 : DS.line).setInteractive({ useHandCursor: true });
      const accent = this.add.rectangle(cx, top, 56, 3, DS.redN).setOrigin(0.5, 0).setAlpha(0);
      // 印と番号
      const badge = u.isEvo ? ['EVOLVE', 0xb08a40, '#1a0e08'] : u.isNew ? ['NEW', 0xc01828, '#ffffff'] : u.toLv ? [`LV ${u.toLv}`, null, u.toLv === MAX_WEAPON_LV ? '#ffd060' : DS.gold] : null;
      if (badge) {
        const bt = en(this, x0 + pad + 8, top + pad + 10, badge[0], TYPE.tiny, badge[2], { max: 18, strokeThickness: 0 }).setOrigin(0, 0.5);
        const bw = bt.width + 16;
        const br = this.add.rectangle(x0 + pad, top + pad + 10, bw, 22, badge[1] || 0x000000, badge[1] ? 1 : 0).setOrigin(0, 0.5).setStrokeStyle(1, badge[1] || 0xb08a60);
        bt.setDepth(1); br.setDepth(0.5);
      }
      en(this, x0 + cw - pad, top + pad + 10, `${i + 1}`, TYPE.tiny, DS.ter, { max: 14 }).setOrigin(1, 0.5);
      // 絵：どの武器も同じくらいの大きさで、96×88の枠に収める
      const icon = u.icon === 'knife' ? `knife_${game.ch.key}` : u.icon === 'self' ? game.ch.key : (u.icon || 'dagger');
      const key = this.textures.exists(`${icon}_${game.ch.key}`) ? `${icon}_${game.ch.key}` : icon;
      const fr = this.textures.getFrame(key, 0) || this.textures.getFrame(key);
      const sc = fr ? Math.min(120 / (fr.width * (u.iconScaleX || 1)), 88 / fr.height) : 1;
      for (let k = 3; k >= 1; k--) this.add.ellipse(cx, top + 104, 60 + k * 26, 40 + k * 18, 0x3a1416, 0.12);
      this.add.image(cx, top + 104, glowTexture(this, key, sc), 0).setScale(sc * (u.iconScaleX || 1), sc);
      // 名前・一行のお話・線・説明(左そろえ)
      const weaponName = u.weaponName || { dagger: '魔性の短剣', knife: '喰らいの包丁', sword: '亡霊君主の剣', crystal: '鱗粉', self: `${game.ch.nameJa}の強化` }[u.icon || 'dagger'];
      const nm = ja(this, x0 + pad, top + 168, weaponName, TYPE.h3, DS.pri).setOrigin(0, 0.5);
      if (u.about) ja(this, x0 + pad, top + 186, u.about, TYPE.tiny, DS.sec, { wordWrap: { width: cw - pad * 2 } });
      this.add.rectangle(x0 + pad, top + 230, cw - pad * 2, 1, DS.line).setOrigin(0, 0.5); // 一行のお話が2行になっても、かからない位置
      ja(this, x0 + pad, top + 244, String(u.desc).replace(/\n/g, '、'), TYPE.small, u.isNew ? '#ffd8a0' : '#e2d4c2', { wordWrap: { width: cw - pad * 2 }, lineSpacing: 5 }); // 説明(はじめてのときは特長)
      card.on('pointerover', () => { card.setStrokeStyle(2, DS.redN); accent.setAlpha(1); nm.setColor('#ffffff'); });
      card.on('pointerout', () => { card.setStrokeStyle(u.isEvo ? 2 : 1, u.isEvo ? 0xb08a40 : DS.line); accent.setAlpha(0); nm.setColor(DS.pri); });
      card.on('pointerdown', () => pick(u));
      this.input.keyboard.once(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => pick(u));
    });
    // シャッフル：3択を引き直す(1回の遊びで回数に限りがある)
    const left = game.shufflesLeft || 0;
    const sh = en(this, 48, 486, `SHUFFLE [R]   ${left} LEFT`, TYPE.small, left ? '#ffd060' : DS.ter, { max: 20 }).setOrigin(0, 0.5);
    if (left) {
      const doShuffle = () => { game.shufflesLeft -= 1; this.scene.restart({ game }); };
      sh.setInteractive({ useHandCursor: true }).on('pointerdown', doShuffle).on('pointerover', () => sh.setColor('#ff6050')).on('pointerout', () => sh.setColor('#ffd060'));
      this.input.keyboard.once('keydown-R', doShuffle);
    }
    ja(this, width - 48, 486, 'クリック か 数字キー（1・2・3）で選ぶ', TYPE.tiny, DS.ter).setOrigin(1, 0.5);
  }
}

// ---------------------------------------------------------------- ポーズ画面
class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  // デザイン：左に今の状態(キャラ・時間・レベル・倒した数)、右に項目。項目は「続ける」と「やめる(記録が消える)」の見出しで分ける
  create(data) {
    const game = data.game;
    const { width, height } = VIEW;
    this.add.rectangle(0, 0, width, height, DS.bg, 0.82).setOrigin(0); // 後ろの戦いの様子が、うっすら見えるくらい(60%では透けすぎたので82%に。サトシさんの依頼)
    game.setHudVisible(false); // 戦いの画面の表示はかさなるので隠す(戻るときに出す)
    this.add.rectangle(480, 112, 1, 364, DS.line).setOrigin(0.5, 0); // 左右を分ける細い線(項目の一番下まで)
    // 左：今の状態
    const lx = 104;
    const pz = en(this, lx, 128, 'PAUSED', TYPE.tiny, DS.gold, { max: 16 }).setOrigin(0, 0.5); if (pz.setLetterSpacing) pz.setLetterSpacing(3);
    en(this, lx, 170, game.ch.nameEn, TYPE.h1, DS.pri, { max: 52 }).setOrigin(0, 0.5);
    ja(this, lx, 226, `${game.ch.nameJa}　/　${game.ch.element.charAt(0)}${game.ch.element.slice(1).toLowerCase()}`, TYPE.small, DS.sec).setOrigin(0, 0.5);
    const spr = this.add.sprite(404, 196, game.ch.key).setScale(0.62).setTint(charTintOf(game.ch.key)); spr.play(`${game.ch.key}-walk`, true);
    this.add.ellipse(404, 236, 64, 12, game.ch.color, 0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(-1);
    this.add.rectangle(lx, 268, 320, 1, DS.line).setOrigin(0, 0.5);
    [['TIME', fmtTime(game.elapsed)], ['LEVEL', `${game.level}`], ['KILLS', `${game.kills}`]].forEach(([k, v], i) => {
      en(this, lx + i * 112, 296, k, TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5);
      en(this, lx + i * 112, 330, v, TYPE.h3, DS.pri, { max: 34 }).setOrigin(0, 0.5);
    });
    // 右：項目
    const canChange = C.changeDollAnytime || localStorage.getItem('guren_cleared') === '1';
    this.game_ = game;
    this.mainItems = [
      // 並び：戦いに直接かかわる項目を上に、かかわらない項目(図鑑・設定)を一番下に(2026-12-03 サトシさんの判断)
      { header: 'CONTINUE' },
      { label: 'BACK TO GAME', run: () => this.resumeGame() }, // Resume は分かりにくいので、ほかの項目と同じ「Back to 〜」の形に
      ...(canChange ? [{ label: 'CHANGE DOLL', run: () => this.showDolls() }] : []),
      { header: 'LEAVE', note: '選ぶと、今の記録は消えます' },
      { label: 'RETRY', dim: true, run: () => this.goTo('Game', { charKey: game.ch.key, test: game.testMode }) },
      { label: 'BACK TO CHARACTER SELECT', dim: true, run: () => this.goTo('Select') },
      { label: 'BACK TO TITLE', dim: true, run: () => this.goTo('Title') },
      { header: 'OTHERS' },
      { label: 'DETAILS OF WEAPONS', run: () => { this.scene.launch('Dictionary', { game }); this.scene.sleep(); } }, // 武器の図鑑
      { label: 'SETTINGS', run: () => this.showSettings() }, // 画面・倍速・音・血しぶき
    ];
    this.settingItems = [
      { header: 'SETTINGS' },
      { label: () => `FULLSCREEN : ${this.scale.isFullscreen ? 'ON' : 'OFF'}${IS_TOUCH ? '' : '  [F]'}`, run: () => { this.scale.toggleFullscreen(); this.time.delayedCall(100, () => this.setCursor(this.cursor)); } },
      { label: () => `SPEED : x${window.gurenSpeed || 1}${IS_TOUCH ? '' : '  [X]'}`, run: () => { game.cycleSpeed(); this.setCursor(this.cursor); } },
      { label: () => `SOUND : ${soundOn() ? 'ON' : 'OFF'}`, run: () => { localStorage.setItem('guren_sound', soundOn() ? '0' : '1'); this.sound.mute = !soundOn(); this.setCursor(this.cursor); } },
      { label: () => `BLOOD : ${bloodOn() ? 'ON' : 'OFF'}`, run: () => { localStorage.setItem('guren_blood', bloodOn() ? '0' : '1'); this.setCursor(this.cursor); } },
      { header: '' },
      { label: 'BACK', run: () => this.buildMenu(this.mainItems) },
    ];
    this.texts = []; this.heads = [];
    this.bar = this.add.rectangle(0, 0, 3, 18, DS.redN).setOrigin(0.5); // 選んでいる行の目印(左の赤い線)
    this.buildMenu(this.mainItems);
    ja(this, width / 2, height - 22, IS_TOUCH ? 'タップで選んでください' : '↑ ↓ で選んで Enter で決定　　P でゲームに戻る', TYPE.tiny, DS.ter).setOrigin(0.5);

    this.input.keyboard.on('keydown-UP', () => this.setCursor((this.cursor + this.items.length - 1) % this.items.length));
    this.input.keyboard.on('keydown-DOWN', () => this.setCursor((this.cursor + 1) % this.items.length));
    this.input.keyboard.on('keydown-W', () => this.setCursor((this.cursor + this.items.length - 1) % this.items.length));
    this.input.keyboard.on('keydown-S', () => this.setCursor((this.cursor + 1) % this.items.length));
    this.input.keyboard.on('keydown-ENTER', () => this.items[this.cursor].run());
    this.input.keyboard.on('keydown-SPACE', () => this.items[this.cursor].run());
    this.input.keyboard.on('keydown-P', () => this.resumeGame());
  }

  // 右の項目を作り直す(メイン ↔ 設定 ↔ 人形を選ぶ)。header は見出し(選べない)、それ以外は選べる項目
  buildMenu(list) {
    const rx = 528;
    this.texts.forEach((t) => t.destroy()); this.heads.forEach((t) => t.destroy());
    this.texts = []; this.heads = []; this.items = [];
    let y = 128;
    list.forEach((it, idx) => {
      if (it.header !== undefined) {
        if (!it.header) { y += 16; return; } // 見出しのない区切りは、すき間だけ
        if (idx > 0) y += 18; // まとまりの間のすき間
        {
          const h = en(this, rx, y, it.header, TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5); if (h.setLetterSpacing) h.setLetterSpacing(3);
          this.heads.push(h);
          if (it.note) this.heads.push(ja(this, rx + h.width + 16, y, it.note, TYPE.tiny, DS.ter).setOrigin(0, 0.5));
        }
        y += 30;
        return;
      }
      const i = this.items.length;
      const tx = en(this, rx, y, typeof it.label === 'function' ? it.label() : it.label, TYPE.body, DS.sec, { max: 26 }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
      tx.on('pointerover', () => this.setCursor(i));
      tx.on('pointerdown', it.run);
      this.texts.push(tx); this.items.push(it);
      y += 34;
    });
    this.setCursor(0);
  }

  // 設定(画面の大きさ・倍速・音・血しぶき)の一覧
  showSettings() { this.buildMenu(this.settingItems); }

  // 変える先の人形を選ぶ(今のキャラ以外の3人)
  showDolls() {
    const game = this.game_;
    const dolls = C.characters.filter((c) => c.key !== game.ch.key)
      .map((c) => ({ label: c.nameEn, run: () => { game.swapCharacter(c.key); this.resumeGame(); } }));
    this.buildMenu([{ header: 'CHANGE DOLL' }, ...dolls, { header: '' }, { label: 'BACK', run: () => this.buildMenu(this.mainItems) }]);
  }

  setCursor(i) {
    this.cursor = i;
    this.texts.forEach((tx, j) => {
      tx.setColor(j === i ? DS.pri : this.items[j].dim ? '#8a7c70' : DS.sec);
      const lab = typeof this.items[j].label === 'function' ? this.items[j].label() : this.items[j].label;
      tx.setText(lab);
    });
    const t = this.texts[i]; this.bar.setPosition(t.x - 14, t.y);
  }

  resumeGame() {
    if (this.game_) this.game_.setHudVisible(true);
    this.scene.stop();
    this.scene.resume('Game');
  }

  goTo(key, data) {
    this.scene.stop('Game');
    this.scene.start(key, data);
  }
}

// ---------------------------------------------------------------- 武器の図鑑(ポーズ画面から開く)
// 左に武器の一覧、右に武器選択画面と同じ絵と説明。選んだ武器のもとになった曲のオルゴール(ループ版)を流す
class DictionaryScene extends Phaser.Scene {
  constructor() { super('Dictionary'); }
  // デザインの決まり：情報の優先順位は ①絵と名前 ②一行のお話 ③長い説明 ④もとになった曲。大きさと明るさで差をつけ、余白は8の倍数でそろえる
  create(data) {
    const game = data.game, { width, height } = VIEW;
    this.game_ = game;
    this.C = { pri: '#f2e4d2', sec: '#a8988a', ter: '#6e6258', gold: '#b08a60', red: '#e0594a', line: 0x3a2622 };
    this.add.rectangle(0, 0, width, height, 0x0a0607, 1).setOrigin(0); // 後ろの画面は見せない
    // 見出し：左そろえ。下に細い線を引いて、ページの上下を分ける
    if (this.textures.exists('book_icon')) this.add.image(84, 44, 'book_icon').setDisplaySize(40, 40 * this.textures.getFrame('book_icon').height / this.textures.getFrame('book_icon').width); // 古い魔導書のアイコン
    en(this, 116, 44, 'DETAILS OF WEAPONS', TYPE.h2, this.C.pri, { max: 40 }).setOrigin(0, 0.5);
    this.add.rectangle(64, 76, width - 128, 1, this.C.line).setOrigin(0, 0.5);
    // 流れていた曲(戦いの曲・最終進化の曲)は一時停止して、閉じたら続きから戻す
    this.paused = this.sound.getAllPlaying().filter((sn) => sn.key.startsWith('bgm_'));
    this.paused.forEach((sn) => sn.pause());
    // 左：武器の一覧
    const ids = Object.keys(EVO_SONG);
    en(this, 64, 104, `WEAPONS  ${ids.length}`, TYPE.tiny, this.C.gold, { max: 16 }).setOrigin(0, 0.5);
    this.items = [...ids.map((id) => ({ id, label: WEAPON_DEFS[id].nameJa })), { id: null, label: 'BACK' }];
    this.rows = this.items.map((it, i) => {
      const y = it.id ? 132 + i * 30 : 132 + i * 30 + 16; // BACK だけ、少し離す
      if (it.id) { // 名前の左に、その武器の小さな絵(24×24の枠に収める)
        const d = WEAPON_DEFS[it.id], ch = game.ch.key, ic = d.icon === 'knife' ? `knife_${ch}` : d.icon, k = this.textures.exists(`${ic}_${ch}`) ? `${ic}_${ch}` : ic;
        const f = this.textures.getFrame(k, 0) || this.textures.getFrame(k);
        if (f) { const sc = Math.min(24 / f.width, 24 / f.height); this.add.image(76, y, k, f.name).setScale(sc); }
      }
      const t = it.id ? ja(this, 98, y, it.label, TYPE.body, this.C.sec) : en(this, 64, y, it.label, TYPE.small, this.C.sec, { max: 20 });
      t.setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerdown', () => { this.select(i); if (!it.id) this.close(); });
      return t;
    });
    this.bar = this.add.rectangle(52, 0, 3, 18, 0xe0594a).setOrigin(0.5); // 選んでいる行の目印(左の赤い線)
    this.card = this.add.container(0, 0);
    ja(this, width / 2, height - 22, (IS_TOUCH ? 'タップで選ぶ　　Back で戻る' : '↑ ↓ で選ぶ　　Backspace か Back で戻る'), TYPE.tiny, this.C.ter).setOrigin(0.5);
    const move = (k) => this.select((this.cursor + k + this.items.length) % this.items.length);
    this.input.keyboard.on('keydown-UP', () => move(-1)); this.input.keyboard.on('keydown-W', () => move(-1));
    this.input.keyboard.on('keydown-DOWN', () => move(1)); this.input.keyboard.on('keydown-S', () => move(1));
    this.input.keyboard.on('keydown-ENTER', () => { if (!this.items[this.cursor].id) this.close(); });
    this.input.keyboard.on('keydown-BACKSPACE', () => this.close());
    this.cursor = -1; // 2回目に開いたときも、はじめの武器を描くように(前に開いたときの選択を消す)
    this.select(0);
  }

  // 武器を選ぶ：右の欄を描きかえ、その曲のループ版を流す
  select(i) {
    if (this.cursor === i) return;
    this.cursor = i;
    const C = this.C;
    this.rows.forEach((t, j) => t.setColor(j === i ? C.pri : C.sec));
    this.bar.setY(this.rows[i].y);
    this.card.removeAll(true);
    const id = this.items[i].id;
    if (!id) return;
    const d = WEAPON_DEFS[id], ch = this.game_.ch.key;
    const x0 = 316, y0 = 96, w = 580, h = 404, pad = 32; // 長い説明が4行になっても、曲名とかさならない高さ(測って決めた)
    const add = (o) => { this.card.add(o); return o; };
    add(this.add.rectangle(x0, y0, w, h, 0x120a0b, 1).setOrigin(0).setStrokeStyle(1, C.line));
    // ①絵：左上の枠の中に、どの武器も同じくらいの大きさで収める。後ろにうっすら明かり
    const ix = x0 + 128, iy = y0 + 112;
    for (let k = 4; k >= 1; k--) add(this.add.ellipse(ix, iy, 60 + k * 34, 50 + k * 30, 0x3a1416, 0.12));
    const icon = d.icon === 'knife' ? `knife_${ch}` : d.icon, key = this.textures.exists(`${icon}_${ch}`) ? `${icon}_${ch}` : icon;
    const fr = this.textures.getFrame(key, 0) || this.textures.getFrame(key);
    const sc = fr ? Math.min(176 / (fr.width * (d.iconScaleX || 1)), 140 / fr.height) : 1;
    add(this.add.image(ix, iy, glowTexture(this, key, sc), 0).setScale(sc * (d.iconScaleX || 1), sc));
    // ①名前：英語は小さな見出し(金)、日本語を大きく
    const tx = x0 + 256;
    const enName = add(en(this, tx, y0 + 52, d.nameEn, TYPE.tiny, C.gold, { max: 18 }).setOrigin(0, 0.5));
    if (enName.setLetterSpacing) enName.setLetterSpacing(2);
    add(ja(this, tx, y0 + 86, d.nameJa, TYPE.h2, C.pri).setOrigin(0, 0.5));
    // ②一行のお話
    if (LORE[id]) add(ja(this, tx, y0 + 120, LORE[id], TYPE.small, C.sec, { wordWrap: { width: x0 + w - pad - tx } }).setOrigin(0, 0));
    // 区切りの線
    add(this.add.rectangle(x0 + pad, y0 + 224, w - pad * 2, 1, C.line).setOrigin(0, 0.5));
    // ③長い説明：左そろえ、行の間を広めに(読みやすさを優先)
    const fl = add(ja(this, x0 + pad, y0 + 248, FLAVOR[id] || FEATURES[id] || d.desc, TYPE.body, '#e2d4c2', { wordWrap: { width: w - pad * 2 }, lineSpacing: 10 }).setOrigin(0, 0));
    const themeY = Math.max(y0 + h - 30, fl.y + fl.height + 22); // 説明が長いときは、曲名を下げる
    // ④もとになった曲：いちばん下に、小さく
    add(en(this, x0 + pad, themeY, 'THEME', TYPE.tiny, C.gold, { max: 16 }).setOrigin(0, 0.5));
    add(ja(this, x0 + pad + 64, themeY, `♪ ${SONG_NAME[EVO_SONG[id]]}`, TYPE.small, '#d4b6e0').setOrigin(0, 0.5));
    this.playLoop(`bgm_dict_${EVO_SONG[id]}`);
  }

  playLoop(key) {
    const cur = this.sound.getAllPlaying().find((sn) => sn.key.startsWith('bgm_dict_'));
    if (cur && cur.key === key) return; // 同じ曲(斧と剣)はそのまま
    this.sound.getAllPlaying().forEach((sn) => { if (sn.key.startsWith('bgm_dict_')) sn.stop(); });
    if (this.cache.audio.exists(key)) this.sound.play(key, { loop: true, volume: 0.5 });
  }

  close() {
    this.sound.getAllPlaying().forEach((sn) => { if (sn.key.startsWith('bgm_dict_')) sn.stop(); });
    this.paused.forEach((sn) => { if (sn.isPaused) sn.resume(); });
    this.scene.stop();
    this.scene.wake('Pause');
  }
}

// ---------------------------------------------------------------- 結果の画面
class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  // デザイン：入る文を洗い出して決めた(見出し20字・独り言33字=2行・倒した数5けた・項目24字)。
  // 左に「結果の見出し → 独り言 → 数字 → 次へ進む項目」、右に大きくキャラ。ポーズ画面と同じ決まり(左そろえ・3段階の色・赤い線の印)
  create(data) {
    const { width, height } = VIEW;
    const ch = charByKey(data.charKey);
    const won = !!data.cleared;
    this.add.rectangle(0, 0, width, height, won ? 0x1a0a0e : DS.bg).setOrigin(0);
    const vig = this.add.graphics(); for (let i = 0; i < 16; i++) vig.lineStyle(12, 0x000000, 0.05).strokeRect(i * 6, i * 5, width - i * 12, height - i * 10); // ふちを暗く
    // 右：キャラ(勝ちは歩き、負けは色をぬいて止まる)
    const cx = 748, cy = 236;
    this.add.ellipse(cx, cy + 74, 120, 20, won ? ch.color : 0x30303a, won ? 0.22 : 0.3).setBlendMode(won ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    const spr = this.add.sprite(cx, cy, ch.key).setScale(1.05).setFrame(0).setTint(won ? charTintOf(ch.key) : 0x6a6a74);
    if (won) spr.play(`${ch.key}-walk`, true);
    // 左：結果の見出し
    const lx = 96;
    const eb = en(this, lx, 112, won ? 'MISSION COMPLETE' : 'MISSION FAILED', TYPE.tiny, won ? '#e8b060' : '#c08080', { max: 16 }).setOrigin(0, 0.5); if (eb.setLetterSpacing) eb.setLetterSpacing(3);
    en(this, lx, 160, won ? (data.how === 'god' ? 'THE GOD HAS FALLEN' : 'THE RED MOON HAS SET') : 'THE DOLL IS BROKEN', TYPE.h1, won ? '#ff7060' : DS.pri, { max: 56, fit: 520 }).setOrigin(0, 0.5);
    this.add.rectangle(lx, 204, 520, 1, DS.line).setOrigin(0, 0.5);
    // 独り言(クリアはエンディングの独り言、負けは夜を手放したくない想い)
    ja(this, lx, 226, won ? ch.endingLine : '光に押し返された。もっとこの夜にいたいのに。', TYPE.h3, '#e6c4d4', { wordWrap: { width: 520 } });
    // 数字
    [['TIME', fmtTime(data.time)], ['LEVEL', `${data.level}`], ['KILLS', `${data.kills}`]].forEach(([k, v], i) => {
      en(this, lx + i * 128, 308, k, TYPE.tiny, DS.gold, { max: 14 }).setOrigin(0, 0.5);
      en(this, lx + i * 128, 340, v, TYPE.h3, DS.pri, { max: 34 }).setOrigin(0, 0.5);
    });
    this.add.rectangle(lx, 378, 520, 1, DS.line).setOrigin(0, 0.5);
    // 次へ進む項目(ポーズ画面と同じ名前・同じ印)
    this.labels = ['RETRY', 'BACK TO CHARACTER SELECT', 'BACK TO TITLE'];
    const items = [
      { run: () => this.scene.start('Game', { charKey: ch.key }) },
      { run: () => this.scene.start('Select') },
      { run: () => this.scene.start('Title') },
    ];
    this.ready = false;
    this.cursor = 0;
    this.bar = this.add.rectangle(0, 0, 3, 18, DS.redN).setOrigin(0.5);
    this.texts = items.map((it, i) => {
      const tx = en(this, lx, 408 + i * 34, this.labels[i], TYPE.body, DS.sec, { max: 26 }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
      tx.on('pointerover', () => this.setCursor(i));
      tx.on('pointerdown', () => { if (this.ready) it.run(); });
      return tx;
    });
    this.setCursor(0);
    ja(this, width / 2, height - 14, '↑ ↓ で選んで Enter かスペースで決定', TYPE.tiny, DS.ter).setOrigin(0.5);
    const move = (d) => this.setCursor((this.cursor + d + items.length) % items.length);
    for (const k of ['LEFT', 'A', 'UP', 'W']) this.input.keyboard.on(`keydown-${k}`, () => move(-1));
    for (const k of ['RIGHT', 'D', 'DOWN', 'S']) this.input.keyboard.on(`keydown-${k}`, () => move(1));
    const decide = () => { if (this.ready) items[this.cursor].run(); };
    this.input.keyboard.on('keydown-ENTER', decide);
    this.input.keyboard.on('keydown-SPACE', decide);
    this.time.delayedCall(600, () => { this.ready = true; }); // 前の画面のクリックで、すぐ進まないように
  }

  setCursor(i) {
    this.cursor = i;
    this.texts.forEach((tx, j) => tx.setColor(j === i ? DS.pri : DS.sec).setText(this.labels[j]));
    const t = this.texts[i]; this.bar.setPosition(t.x - 14, t.y);
  }
}


// ---------------------------------------------------------------- 物語の場面(脚本：20_Projects/ファントムシータのゲーム_脚本.md)
// 1つの場面 = { blackout: 次の場面へ黒をはさんで切りかえる, bg: 背景の絵, dolls: ケースの人形を並べる, focus: 目立たせる人, glowOthers: ほかの3体の目を光らせる,
//               portrait: 必殺技の画像を大きく出す人, gray: 色をぬく, lines: [[種類, 文, 話す人]] }
// 種類：tel=画面のまん中の字幕、nar=ナレーション、say=セリフ、voice=遠くの大勢の声
const STORY = {
  opening: () => [
    { bg: null, lines: [['tel', '赤い月の夜にだけ、開く館がある。']] },
    { bg: 'st_op_mansion', lines: [['nar', '人形を集める主人が住んでいた館。今では主人の姿は、もうどこにもない。'], ['nar', '残っているのは、ガラスケースの中の4つの人形だけ。'], ['nar', '館の外では、神は人に命を与え、人は神に祈りを捧げている。']] },
    { bg: 'st_op_case', dolls: true, blackout: true, lines: [['nar', 'では、誰にも祈られず、ただ飾られるためだけに作られた人形には、何が宿るのか。']] }, // blackout：次の場面へは、黒へ消えて一拍おいてから浮かび上がる
    { bg: 'st_op_procession', lines: [['nar', 'そんな中、日が沈むと同時に、招かれざる客人がこちらに向かっている。'], ['nar', '光翼騎士団。光と祈りで、世界のすべてを正しい形に戻そうとする者たち。']] },
    { bg: 'st_op_case', dolls: true, twitch: true, lines: [['nar', '聖職者たちは人形の存在を「穢れ」と呼び、天使たちは「誤り」として断じようとした。'], ['nar', 'だがしかし、今夜、4つの器に、仄暗い霊が宿る……。']] },
  ],
  sortie: (ch) => [
    { bg: 'st_op_case', dolls: true, focus: ch.key, lines: [['say', ch.sortieLine, ch.nameJa]] },
    { bg: 'st_op_procession', lines: [['tel', 'この闇を、誰にも奪わせるな。'], ['tel', '聖なる狂気に呑まれるな。']] },
  ],
  endingA: (ch) => [
    { bg: 'st_ed_moonset', lines: [['nar', '赤い満月が、ゆっくりと沈んでいく。静まりかえった広間に、消えゆく後光の残り火。']] },
    { bg: 'st_op_case', dolls: true, lines: [['nar', '赤い月は沈んだ。けれど、夜はまだ人形たちのもの。'], ['nar', '4つの影が揃うとき、この夜の闇はさらに濃くなるだろう……。']] },
  ],
  // エンディングB：清き無貌の神を倒した(脚本 3-4)。そのまま衣装の解放(3-5)へ
  endingB: (ch) => [
    { bg: 'st_ed_godfall', lines: [['nar', '顔のない神の体に、ひびが走る。白い光がはがれ落ち、砕けた翼の聖印が散らばる。']] },
    { bg: 'st_op_case', dolls: true, lines: [['nar', 'ひとつの人形が、神さえも退けた。'], ['nar', 'だが、呪われた舞台はまだ幕を下ろさない。'], ['nar', '4つの影が揃い、この夜を完全に自分たちのものにするまでは。']] },
    { bg: 'st_op_case', dolls: true, shimmer: true, lines: [['nar', '聖なる秩序を退けた夜、ガラスケースの奥に隠されていた別の姿が目を覚ます。'], ['nar', '人形はひとつの形にとどまらない。この夜が続く限り、何度でも姿を変える。'], ['tel', '禁忌の衣が解かれた。']] },
  ],
  gameover: (ch) => [
    { portrait: ch.key, gray: true, lines: [['tel', '秩序は保たれた。人形は再び眠りにつく。']] }, // 色あせた顔に、字幕を重ねる
  ],
};

class StoryScene extends Phaser.Scene {
  constructor() { super('Story'); }
  create(data) {
    this.cuts = data.cuts; this.next = data.next;
    this.ci = 0; this.li = 0; this.layer = null; this.busy = false;
    this.done = false; // 2回目以降(オープニングのあとのゲームオーバーなど)も、ちゃんと終われるように戻す
    this.typing = false;
    const { width: W, height: H } = VIEW;
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);
    this.stage = this.add.container(0, 0);
    // 古いフィルムの質感：ふちを暗く、ちらつき、縦の傷
    const vig = this.add.graphics().setDepth(50);
    for (let i = 0; i < 18; i++) vig.lineStyle(14, 0x000000, 0.05 + i * 0.012).strokeRect(i * 7, i * 6, W - i * 14, H - i * 12);
    this.flicker = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setDepth(51);
    this.black = this.add.rectangle(0, 0, W, H, 0x000000, 1).setOrigin(0).setDepth(55).setAlpha(0); // 場面の切りかえで使う黒
    this.scratch = this.add.graphics().setDepth(52);
    // 字幕の帯
    // 字幕の帯は、いちばん下の操作の案内の分だけ上げる
    this.band = this.add.rectangle(0, H - 134, W, 134, 0x000000, 0.72).setOrigin(0).setDepth(60).setVisible(false);
    this.who = ja(this, 72, H - 126, '', TYPE.small, '#ff8070', { stroke: '#000', strokeThickness: 4 }).setDepth(61);
    this.text = ja(this, 72, H - 102, '', TYPE.h3, '#f0e0c0', { wordWrap: { width: W - 144 } }).setDepth(61); // 字幕：見出し3の大きさ、行の間1.3
    this.tel = ja(this, W / 2, H / 2, '', TYPE.h2, '#f0e0c0', { stroke: '#000', strokeThickness: 6, align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5).setDepth(61);
    ja(this, W / 2, H - 8, (IS_TOUCH ? 'タップ：進む' : 'Click or Space：進む　　右クリック or Backspace：戻る　　S：スキップ'), Math.round(TYPE.h3 * 0.6), '#b0a090', { stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(62); // 操作の案内：画面のいちばん下のまん中
    const adv = () => this.advance();
    this.input.mouse.disableContextMenu(); // 右クリックのメニューを出さない(右クリックは「戻る」に使う)
    this.input.on('pointerdown', (p) => (p.rightButtonDown() ? this.goBack() : this.advance()));
    this.input.keyboard.on('keydown-LEFT', () => this.goBack());
    this.input.keyboard.on('keydown-BACKSPACE', () => this.goBack());
    this.input.keyboard.on('keydown-RIGHT', adv);
    this.input.keyboard.on('keydown-SPACE', adv);
    this.input.keyboard.on('keydown-ENTER', adv);
    this.input.keyboard.on('keydown-S', () => this.finish()); // スキップは S(Esc は全画面のときブラウザが「全画面をやめる」に使うため)
    this.showCut();
  }

  update(time) {
    // ちらつきと縦の傷
    this.flicker.setFillStyle(0x000000, Math.random() < 0.08 ? 0.12 : 0.03);
    this.scratch.clear();
    if (Math.random() < 0.3) {
      const x = Math.random() * VIEW.width;
      this.scratch.lineStyle(1, 0xffffff, 0.12 + Math.random() * 0.15).lineBetween(x, 0, x + (Math.random() - 0.5) * 6, VIEW.height);
    }
    if (this.twitchDolls && this.twitchDolls.length && Math.random() < 0.03) {
      this.twitchDolls.forEach(d => this.tweens.add({ targets: d, angle: { from: -4, to: 4 }, duration: 60, yoyo: true, repeat: 1, onComplete: () => d.setAngle(0) }));
    }
  }

  showCut() {
    const cut = this.cuts[this.ci];
    const { width: W, height: H } = VIEW;
    const old = this.layer;
    if (old) this.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    const L = this.add.container(0, 0).setAlpha(0);
    this.layer = L; this.twitchDolls = [];
    if (cut.bg && this.textures.exists(cut.bg)) {
      const bg = this.add.image(W / 2, H / 2, cut.bg).setDisplaySize(W * 1.06, H * 1.06);
      L.add(bg);
      this.tweens.add({ targets: bg, scale: bg.scale * 0.95, duration: 7000, ease: 'Sine.easeOut' }); // ゆっくり寄る
    }
    if (cut.portrait) {
      const key = `special_${cut.portrait}`;
      if (this.textures.exists(key)) {
        const src = this.textures.get(key).getSourceImage();
        const pic = this.add.image(W / 2, H / 2, key).setScale(Math.max(W / src.width, H / src.height));
        if (cut.gray) { pic.setTint(0x9a9aa8); if (pic.preFX) pic.preFX.addColorMatrix().grayscale(0.85); }
        L.add(pic);
        this.tweens.add({ targets: pic, scale: pic.scale * 1.06, duration: 7000, ease: 'Sine.easeOut' });
        if (cut.gray) { const noise = this.add.rectangle(0, 0, W, H, 0xffffff, 0.18).setOrigin(0); L.add(noise); this.tweens.add({ targets: noise, alpha: 0.02, duration: 120, yoyo: true, repeat: -1 }); }
      }
    }
    if (cut.dolls) { // ガラスケースの中に、4体の人形を並べる
      C.characters.forEach((ch, i) => {
        const x = 398 + i * 62, y = 352; // 空のケースの床に、4体を並べる
        const key = this.textures.exists(`${ch.key}_down`) ? `${ch.key}_down` : ch.key;
        const d = this.add.sprite(x, y, key, 0).setOrigin(0.5, 1).setScale(0.55);
        const dim = cut.focus && cut.focus !== ch.key;
        d.setTint(dim ? 0x3a3040 : (cut.focus ? 0xffffff : 0x9a8a98));
        L.add(d);
        if (cut.twitch) this.twitchDolls.push(d);
        if (cut.shimmer) { // 装いがわずかに揺らめく(別の衣装の色が、一瞬ずつ映る)
          const cols = [0x5a6aa0, 0x8a1020, 0x2a7a5a, 0x9a8a98];
          this.time.addEvent({ delay: 700 + i * 130, loop: true, callback: () => { d.setTint(cols[Math.floor(Math.random() * 3)]); this.time.delayedCall(140, () => d.setTint(0x9a8a98)); } });
        }
        if (cut.glowOthers && cut.focus !== ch.key) { // 暗がりで光る目
          for (const dx of [-4, 4]) { // 小さな2つの目が、暗がりで赤く光る
            const eye = this.add.circle(x + dx, y - 58, 1.4, 0xff3040, 1).setBlendMode(Phaser.BlendModes.ADD); L.add(eye);
            this.tweens.add({ targets: eye, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });
          }
        }
        if (cut.focus === ch.key) {
          const halo = this.add.ellipse(x, y - 40, 70, 110, 0xff4050, 0.18); L.addAt(halo, L.length - 1);
          this.tweens.add({ targets: d, y: y + 6, duration: 1200, ease: 'Sine.easeInOut' }); // ケースから一歩ふみ出す
        }
      });
    }
    this.stage.add(L);
    this.tweens.add({ targets: L, alpha: 1, duration: 500 });
    this.li = 0;
    this.showLine();
  }

  showLine() {
    const [kind, str, who] = this.cuts[this.ci].lines[this.li];
    if (this.typeEv) this.typeEv.remove(); this.typing = false; // 前の文の1文字ずつの表示を止める(戻ったときに残らないように)
    this.tel.setText(''); this.text.setText(''); this.who.setText('');
    this.band.setVisible(kind !== 'tel');
    if (kind === 'tel') { this.tel.setText(str).setAlpha(0); this.tweens.add({ targets: this.tel, alpha: 1, duration: 600 }); return; }
    if (kind === 'say') this.who.setText(who || '');
    if (kind === 'voice') this.who.setText('遠くの声');
    const quote = t => `「${t.replace(/。$/, '')}」`; // 閉じカギカッコの前に句点は付けない
    const full = kind === 'say' || kind === 'voice' ? quote(str) : str;
    this.text.setColor(kind === 'voice' ? '#ffe8a0' : '#f0e0c0');
    // 1文字ずつ出す
    let n = 0; this.typing = true;
    if (this.typeEv) this.typeEv.remove();
    this.typeEv = this.time.addEvent({ delay: 38, repeat: full.length - 1, callback: () => { n += 1; this.text.setText(full.slice(0, n)); if (n >= full.length) this.typing = false; } });
    this.fullText = full;
  }

  advance() {
    if (this.busy) return; // 黒をはさんだ切りかえのあいだは進めない
    if (this.typing) { if (this.typeEv) this.typeEv.remove(); this.text.setText(this.fullText); this.typing = false; return; } // まず全文を出す
    const cut = this.cuts[this.ci];
    if (this.li < cut.lines.length - 1) { this.li += 1; this.showLine(); return; }
    if (this.ci < this.cuts.length - 1) {
      if (cut.blackout) { // 黒へゆっくり消え、一拍おいてから、次の場面が黒から浮かび上がる
        if (this.busy) return;
        this.busy = true;
        this.tweens.add({ targets: [this.text, this.who, this.band], alpha: 0, duration: 500 });
        this.tweens.add({ targets: this.black, alpha: 1, duration: 900, onComplete: () => this.time.delayedCall(1200, () => {
          [this.text, this.who, this.band].forEach((o) => o.setAlpha(1));
          if (this.layer) { this.layer.destroy(); this.layer = null; }
          this.ci += 1; this.showCut();
          this.tweens.add({ targets: this.black, alpha: 0, duration: 900, onComplete: () => { this.busy = false; } });
        }) });
        return;
      }
      this.ci += 1; this.showCut(); return;
    }
    this.finish();
  }

  // 1つ前の文へ戻る(場面の最初の文なら、前の場面の最後の文へ)
  goBack() {
    if (this.busy || this.done) return;
    if (this.li > 0) { this.li -= 1; this.showLine(); return; }
    if (this.ci > 0) {
      this.ci -= 1; this.showCut();
      this.li = this.cuts[this.ci].lines.length - 1; this.showLine();
    }
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.time.delayedCall(420, () => this.scene.start(this.next.key, this.next.data));
  }
}

// ---------------------------------------------------------------- 起動
// フォントを読みこんでから、ゲームを始める(無いフォントは飛ばす)
async function loadGurenFonts() {
  const list = [['GurenEN', C.fonts.en], ['GurenENTitle', C.fonts.enTitle], ['GurenJA', C.fonts.ja], ['GurenJATitle', C.fonts.jaTitle]];
  await Promise.all(list.map(async ([name, file]) => {
    try { const f = new FontFace(name, `url(${file})`); await f.load(); document.fonts.add(f); } catch (e) { /* ファイルが無いときは、ふつうのフォント */ }
  }));
}
window.gurenGame = null;
// すべての場面のカメラを RES 倍に拡大する(左上を基準)。場面が始まるたびに設定する
function setupCameras(game) {
  game.scene.scenes.forEach((sc) => sc.sys.events.on('create', () => { sc.cameras.main.setOrigin(0, 0).setZoom(RES); }));
}

// 倍速のしくみ：ゲーム全体の時計を k 倍で進める(戦いの画面が動いているときだけ)
function installSpeed(game) {
  if (!game.__speedReady) { game.__speedReady = true; game.events.once('step', () => installSpeed(game)); return; } // 時計が動きだしてから(最初の1コマのあとに)差しかえる
  const loop = game.loop, orig = loop.callback; let vt = null;
  loop.callback = (time, delta) => {
    const k = game.scene.isActive('Game') ? (window.gurenSpeed || 1) : 1;
    vt = vt === null ? time : vt + delta * k;
    game.scene.scenes.forEach((sc) => { if (sc.tweens) sc.tweens.timeScale = k; if (sc.anims) sc.anims.globalTimeScale = k; });
    orig(vt, delta * k);
  };
  loop.callback.__speed = true;
}
loadGurenFonts().then(() => { window.gurenGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: C.width * RES, // 2倍の細かさで描く
  height: C.height * RES,
  backgroundColor: '#0c0a10',
  pixelArt: false, // 縮めた絵をなめらかに見せる
  physics: { default: 'arcade', arcade: { debug: false } },
  // 絵は、ブラウザで直接開く読みこみ方にする(データで受けとってから絵にする方法だと、Chrome の一時置き場の具合で絵が空になることがあったため 2026-12-02)
  loader: { imageLoadType: 'HTMLImageElement' },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, AskScene, LogoScene, TitleScene, StoryScene, SelectScene, GameScene, LevelUpScene, PauseScene, DictionaryScene, ResultScene],
}); window.gurenGame.events.once('ready', () => { installSpeed(window.gurenGame); setupCameras(window.gurenGame); }); });
