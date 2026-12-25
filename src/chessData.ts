export type SynergyId = 'jiangxiang' | 'beichao' | 'zhanguo' | 'ruishou';

export interface UnitDef {
  id: string;
  name: string;
  title: string;
  cost: number; // 1..3 coins
  model: string;
  synergies: SynergyId[];
  hp: number;
  atk: number;
  range: number; // 1 = melee, 2.6 = mid, 4.2 = ranged
  atkSpd: number;
  skillName: string;
  skillDesc: string;
  idiomStory: string;
  accent: string;
  color: number;
}

export const UNITS: Record<string, UnitDef> = {
  lanling: {
    id: 'lanling',
    name: '兰陵王',
    title: '捧面入阵',
    cost: 2,
    model: 'cixian/hero_lanling',
    synergies: ['beichao'],
    hp: 620,
    atk: 64,
    range: 1.35,
    atkSpd: 1.05,
    skillName: '兰陵入阵斩',
    skillDesc: '横扫金色月牙破阵斩，对前方扇形敌人造成 240% 伤害并回复生命',
    idiomStory: '【北齐 · 磁县】高长恭貌柔心壮，邙山之战戴面具突围，三军共歌《兰陵王入阵曲》。',
    accent: '#ff6b4a',
    color: 0xff6b4a,
  },
  zhaowuling: {
    id: 'zhaowuling',
    name: '赵武灵王',
    title: '胡服骑射',
    cost: 2,
    model: 'cixian/hero_zhaowuling',
    synergies: ['zhanguo'],
    hp: 460,
    atk: 72,
    range: 4.5,
    atkSpd: 1.15,
    skillName: '胡服骑射雨',
    skillDesc: '向敌阵齐射 3 支穿透金箭，每支造成 175% 暴击伤害',
    idiomStory: '【战国 · 邯郸】赵武灵王锐意变法“胡服骑射”，使赵国精骑威震诸侯。',
    accent: '#ffb338',
    color: 0xffb338,
  },
  linxiangru: {
    id: 'linxiangru',
    name: '蔺相如',
    title: '完璧归赵',
    cost: 2,
    model: 'cixian/hero_linxiangru',
    synergies: ['jiangxiang'],
    hp: 500,
    atk: 54,
    range: 3.6,
    atkSpd: 0.95,
    skillName: '完璧归赵盾',
    skillDesc: '祭出和氏璧，为全队附加 220 点护盾并对最近敌人造成 180% 伤害',
    idiomStory: '【战国 · 邯郸】蔺相如携和氏璧入秦智斗秦王，终使玉璧完好归赵。',
    accent: '#28d8a8',
    color: 0x28d8a8,
  },
  lianpo: {
    id: 'lianpo',
    name: '廉颇',
    title: '负荆请罪',
    cost: 3,
    model: 'cixian/hero_lianpo',
    synergies: ['jiangxiang', 'zhanguo'],
    hp: 860,
    atk: 62,
    range: 1.35,
    atkSpd: 0.85,
    skillName: '一言九鼎砸',
    skillDesc: '召唤真实 3D 战国九龙大圆鼎从天而降，砸伤范围敌人 250% 伤害并眩晕',
    idiomStory: '【战国 · 邯郸】廉颇肉袒负荆向蔺相如请罪，成就千古“将相和”美谈。',
    accent: '#f5c242',
    color: 0xf5c242,
  },
  feitian: {
    id: 'feitian',
    name: '响堂飞天',
    title: '琵琶仙音',
    cost: 2,
    model: 'cixian/hero_feitian',
    synergies: ['beichao'],
    hp: 450,
    atk: 56,
    range: 4.2,
    atkSpd: 1.0,
    skillName: '黄粱一梦曲',
    skillDesc: '奏响响堂仙音冰环，冻伤全体敌人 145% 伤害并减速 2 秒',
    idiomStory: '【北齐 · 响堂山】磁县响堂山石窟飞天抱琵琶凌空曼舞，余音绕梁千年。',
    accent: '#4cd8ff',
    color: 0x4cd8ff,
  },
  cizhou: {
    id: 'cizhou',
    name: '磁州瓷匠',
    title: '白地黑花',
    cost: 1,
    model: 'cixian/hero_cizhou',
    synergies: ['beichao'],
    hp: 480,
    atk: 58,
    range: 3.8,
    atkSpd: 0.95,
    skillName: '围魏救赵爆',
    skillDesc: '抛射磁州窑彩瓷火弹，轰炸最远敌方后排造成 220% 范围伤害',
    idiomStory: '【磁县 · 磁州窑】“南有景德，北有彭城”，白地黑花豪放潇洒独步天下。',
    accent: '#c078ff',
    color: 0xc078ff,
  },
  chariot: {
    id: 'chariot',
    name: '铜车马骑士',
    title: '围魏救赵',
    cost: 1,
    model: 'cixian/mob_chariot',
    synergies: ['zhanguo'],
    hp: 580,
    atk: 52,
    range: 1.35,
    atkSpd: 1.0,
    skillName: '战车冲锋',
    skillDesc: '铜车铁骑猛烈撞击目标，造成 210% 伤害并击退',
    idiomStory: '【战国 · 邯郸】战国青铜双马战车奔袭千里，演绎“围魏救赵”奇谋。',
    accent: '#e89642',
    color: 0xe89642,
  },
  lion: {
    id: 'lion',
    name: '鎏金小石狮',
    title: '北朝瑞兽',
    cost: 1,
    model: 'cixian/mob_lion',
    synergies: ['ruishou'],
    hp: 720,
    atk: 46,
    range: 1.35,
    atkSpd: 0.9,
    skillName: '瑞狮咆哮',
    skillDesc: '发出鎏金护城狮吼，回复自身 25% 血量并震伤周围敌人',
    idiomStory: '【北朝 · 磁县】鎏金招财小石狮镇守古城门阙，驱邪纳福威风凛凛。',
    accent: '#ff5247',
    color: 0xff5247,
  },
  qilin: {
    id: 'qilin',
    name: '翡翠小麒麟',
    title: '祥云护城',
    cost: 3,
    model: 'cixian/mob_qilin',
    synergies: ['ruishou'],
    hp: 780,
    atk: 68,
    range: 2.2,
    atkSpd: 0.95,
    skillName: '翡翠祥云阵',
    skillDesc: '降下祥云翡翠雷柱劈击敌军，造成 230% 范围伤害并治疗友军',
    idiomStory: '【磁县 · 祥瑞】磁县翡翠祥云小麒麟踏云而来，所到之处百邪退散。',
    accent: '#38e8b8',
    color: 0x38e8b8,
  },
};

export const UNIT_POOL = Object.values(UNITS);

export interface SynergyDef {
  id: SynergyId;
  name: string;
  need: number;
  desc: string;
  story: string;
  color: string;
}

export const SYNERGIES: Record<SynergyId, SynergyDef> = {
  jiangxiang: {
    id: 'jiangxiang',
    name: '将相和',
    need: 2,
    desc: '廉颇+蔺相如：全队开局护盾 +200，攻速 +25%',
    story: '廉颇负荆请罪，与蔺相如结为刎颈之交，同心卫赵。',
    color: '#28d8a8',
  },
  beichao: {
    id: 'beichao',
    name: '磁州北朝',
    need: 2,
    desc: '2人激活：全队技能伤害 +35%，开局回蓝 +30',
    story: '北齐建都邺城，磁县响堂山、兰陵王墓与磁州窑辉耀千古。',
    color: '#ff6b4a',
  },
  zhanguo: {
    id: 'zhanguo',
    name: '战国雄师',
    need: 2,
    desc: '2人激活：全队暴击率 +35%，暴击伤害 2×',
    story: '赵武灵王胡服骑射、廉颇守疆、战国车马纵横中原。',
    color: '#ffb338',
  },
  ruishou: {
    id: 'ruishou',
    name: '瑞兽护城',
    need: 2,
    desc: '小石狮+小麒麟：全队减伤 +25%，每秒自动回血',
    story: '北朝鎏金石狮与磁县翡翠麒麟齐聚，佑护磁州古城安宁。',
    color: '#38e8b8',
  },
};

export interface AugmentDef {
  id: string;
  name: string;
  tag: string;
  desc: string;
  story: string;
}

export const AUGMENTS: AugmentDef[] = [
  {
    id: 'pofu',
    name: '破釜沉舟',
    tag: '狂暴输出',
    desc: '全队攻击力 +55% 且普攻附带 25% 吸血，越战越勇！',
    story: '项羽巨鹿之战破釜沉舟、仅带三日粮，以少胜多震动天下。',
  },
  {
    id: 'dianshi',
    name: '点石成金',
    tag: '经济滚雪球',
    desc: '立刻获得 ✦ +8 磁币，且每击破 1 名敌人额外爆 ✦ +2 磁币！',
    story: '以智聚财、广纳名将，迅速凑齐 3★ 传说典藏盲盒阵容。',
  },
  {
    id: 'caochuan',
    name: '草船借箭',
    tag: '无限大招',
    desc: '全队开局满 60 蓝，且每次攻击与受击回蓝速度翻倍！',
    story: '借敌之锋、反制强敌，成语大招连绵不绝轰炸全场。',
  },
  {
    id: 'binggui',
    name: '兵贵神速',
    tag: '锦囊狂甩',
    desc: '战斗中「主公军令」回复速度 +85%，开局自带 5 令！',
    story: '战机转瞬即逝，亲手连环砸下九龙大鼎与奇兵扭转乾坤。',
  },
  {
    id: 'shenbing',
    name: '神兵天降',
    tag: '天胡白嫖',
    desc: '立刻空降 1 尊 2★ 典藏手办加入你的阵容，且人口上限 +1！',
    story: '精兵奇降、直捣黄龙，瞬间战力飙升碾压敌阵。',
  },
  {
    id: 'tiebi',
    name: '铜墙铁壁',
    tag: '不死防线',
    desc: '全队气血上限 +45%，开战立刻获得 300 点鎏金护盾！',
    story: '固若金汤、稳如磐石，任凭敌军猛攻纹丝不动。',
  },
];

export interface TacticalSpell {
  id: 'ding' | 'rally' | 'shield' | 'summon';
  name: string;
  cost: number;
  icon: string;
  desc: string;
  color: string;
}

export const TACTICAL_SPELLS: TacticalSpell[] = [
  { id: 'ding', name: '一言九鼎', cost: 4, icon: '鼎', desc: '天降3D九龙鼎砸晕敌群', color: '#f5c242' },
  { id: 'rally', name: '背水一战', cost: 3, icon: '燃', desc: '全队回血30%+狂暴攻速', color: '#ff6b4a' },
  { id: 'shield', name: '完璧归赵', cost: 3, icon: '盾', desc: '全队+280翡翠护盾罩', color: '#28d8a8' },
  { id: 'summon', name: '草木皆兵', cost: 5, icon: '兵', desc: '空降2尊鎏金石狮夹击', color: '#4cd8ff' },
];

export interface StageWave {
  stage: number;
  title: string;
  idiomHint: string;
  enemies: { unitId: string; col: number; row: number; star: number; isBoss?: boolean }[];
}

export const STAGES: StageWave[] = [
  {
    stage: 1,
    title: '第一回 · 鼓楼初试',
    idiomHint: '「脱颖而出」：凑齐 3 个相同手办即可自动合成 2★ 巨型典藏手办！',
    enemies: [
      { unitId: 'lion', col: 2, row: 1, star: 1 },
      { unitId: 'chariot', col: 3, row: 1, star: 1 },
    ],
  },
  {
    stage: 2,
    title: '第二回 · 磁州窑火',
    idiomHint: '「将相和」：同时上阵廉颇与蔺相如，全队开局获得巨额护盾！',
    enemies: [
      { unitId: 'lion', col: 1, row: 1, star: 1 },
      { unitId: 'chariot', col: 4, row: 1, star: 1 },
      { unitId: 'cizhou', col: 2, row: 0, star: 1 },
    ],
  },
  {
    stage: 3,
    title: '第三回 · 胡服骑射',
    idiomHint: '「战国雄师」：上阵 2 位战国英雄，暴击率暴涨 35%！',
    enemies: [
      { unitId: 'chariot', col: 1, row: 1, star: 1 },
      { unitId: 'chariot', col: 4, row: 1, star: 1 },
      { unitId: 'zhaowuling', col: 2, row: 0, star: 1 },
      { unitId: 'feitian', col: 3, row: 0, star: 1 },
    ],
  },
  {
    stage: 4,
    title: '第四回 · 邙山破阵',
    idiomHint: '「磁州北朝」：兰陵王、响堂飞天、磁州瓷匠任意 2 人即可提升大招伤害 35%！',
    enemies: [
      { unitId: 'lanling', col: 2, row: 1, star: 2 },
      { unitId: 'lion', col: 3, row: 1, star: 1 },
      { unitId: 'feitian', col: 1, row: 0, star: 1 },
      { unitId: 'cizhou', col: 4, row: 0, star: 1 },
    ],
  },
  {
    stage: 5,
    title: '第五回 · 完璧归赵',
    idiomHint: '把高血量前排（廉颇/小石狮/兰陵王）放在前排第 3 行，远程射手放后排！',
    enemies: [
      { unitId: 'lianpo', col: 2, row: 1, star: 2 },
      { unitId: 'qilin', col: 3, row: 1, star: 1 },
      { unitId: 'linxiangru', col: 1, row: 0, star: 2 },
      { unitId: 'zhaowuling', col: 4, row: 0, star: 1 },
    ],
  },
  {
    stage: 6,
    title: '终回 · 湾漳大墓镇墓兽',
    idiomHint: '终极国宝 Boss【北齐彩绘陶镇墓兽】降临棋盘！凑齐 2★ 阵容与成语羁绊一举镇服！',
    enemies: [
      { unitId: 'boss_zhenmushou', col: 2, row: 1, star: 3, isBoss: true },
      { unitId: 'qilin', col: 1, row: 1, star: 2 },
      { unitId: 'lion', col: 4, row: 1, star: 2 },
      { unitId: 'feitian', col: 2, row: 0, star: 2 },
      { unitId: 'zhaowuling', col: 3, row: 0, star: 2 },
    ],
  },
];
