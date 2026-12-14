import { tangAssetMeta } from './tangAssetMeta.js';
import { hairPlacement, accessoryPlacement, accessoryMeta } from './tangPlacement.js';

export const makeupGroups = {
  base: {
    key: 'base',
    stateKey: 'base',
    mode: 'exclusive',
    archiveLabel: '唐 · 底妆',
    tab: '底妆',
    heading: '敷粉',
    lead: '素颜与白粉，二者择一，其余妆容皆不动。',
    thumb: { w: 46, h: 46 },
    layout: 'list',
  },
  eyebrow: {
    key: 'eyebrow',
    stateKey: 'eyebrow',
    mode: 'exclusive',
    archiveLabel: '唐 · 眉式',
    tab: '眉妆',
    heading: '择眉',
    lead: '择一眉式，为镜中人妆点。',
    thumb: { w: 78, h: 34 },
    layout: 'list',
  },
  blush: {
    key: 'blush',
    stateKey: 'blush',
    mode: 'exclusive',
    archiveLabel: '唐 · 颊妆',
    tab: '胭脂',
    heading: '匀面',
    lead: '八种胭脂，浓淡各别，一次只施一种。',
    thumb: { w: 62, h: 46 },
    layout: 'list',
  },
  eye: {
    key: 'eye', stateKey: 'eye', mode: 'exclusive', archiveLabel: '唐 · 眼妆',
    tab: '眼妆', heading: '绘眼', lead: '择一眼妆，可与眉妆同时施用。',
    thumb: { w: 78, h: 40 }, layout: 'list',
  },
  lip: {
    key: 'lip',
    stateKey: 'lip',
    mode: 'exclusive',
    archiveLabel: '唐 · 唇式',
    tab: '唇妆',
    heading: '点唇',
    lead: '择一唇色，朱唇之上只留一种。',
    thumb: { w: 50, h: 36 },
    layout: 'list',
  },
  foreheadYellow: {
    key: 'foreheadYellow',
    stateKey: 'foreheadYellow',
    mode: 'toggle',
    archiveLabel: '唐 · 额妆',
    tab: '额黄',
    heading: '涂黄',
    lead: '额黄可与花钿同时施用，可开可关。',
    thumb: { w: 70, h: 40 },
    layout: 'list',
  },
  huadian: {
    key: 'huadian',
    stateKey: 'huadian',
    mode: 'exclusive',
    archiveLabel: '唐 · 花钿',
    tab: '花钿',
    heading: '花钿',
    lead: '十一种额间纹样，一次择一。',
    thumb: { w: 36, h: 36 },
    layout: 'grid',
  },
  mianye: {
    key: 'mianye',
    stateKey: 'mianye',
    mode: 'toggle',
    archiveLabel: '唐 · 面靥',
    tab: '面靥',
    heading: '点靥',
    lead: '两颊点饰，可独立开关。',
    thumb: { w: 58, h: 30 },
    layout: 'list',
  },
  xiehong: {
    key: 'xiehong',
    stateKey: 'xiehong',
    mode: 'exclusive',
    archiveLabel: '唐 · 斜红',
    tab: '斜红',
    heading: '斜红',
    lead: '面侧红饰，可与花钿、面靥并用。',
    thumb: { w: 58, h: 30 },
    layout: 'list',
  },
  hair: {
    key: 'hair',
    stateKey: 'hair',
    mode: 'exclusive',
    archiveLabel: '唐 · 发髻',
    tab: '发髻',
    heading: '绾髻',
    lead: '七款完整髻式，一次只挽一种。',
    thumb: { w: 54, h: 58 },
    layout: 'list',
  },
  flower: {
    key: 'flower',
    stateKey: 'flower',
    mode: 'exclusive',
    archiveLabel: '唐 · 簪花',
    tab: '簪花',
    heading: '簪花',
    lead: '花饰簪于髻上，一次择一，可与簪钗同用。',
    thumb: { w: 44, h: 34 },
    layout: 'grid',
  },
  comb: {
    key: 'comb',
    stateKey: 'comb',
    mode: 'exclusive',
    archiveLabel: '唐 · 梳背',
    tab: '梳背',
    heading: '插梳',
    lead: '梳背插于髻前，一次择一。',
    thumb: { w: 56, h: 36 },
    layout: 'list',
  },
  buyao: {
    key: 'buyao',
    stateKey: 'buyao',
    mode: 'exclusive',
    archiveLabel: '唐 · 步摇',
    tab: '步摇',
    heading: '步摇',
    lead: '步摇垂珠随步而动，一次择一。',
    thumb: { w: 56, h: 44 },
    layout: 'list',
  },
  hairpin: {
    key: 'hairpin',
    stateKey: 'hairpin',
    mode: 'exclusive',
    archiveLabel: '唐 · 簪钗',
    tab: '簪钗',
    heading: '簪钗',
    lead: '七款簪钗，一次择一，佩戴于髻上。',
    thumb: { w: 44, h: 32 },
    layout: 'grid',
  },
};

export const tangMakeups = [
  {
    "id": "TANG_M007",
    "name": "素颜",
    "category": "base",
    "assetPath": "assets/tang/portrait/bare.png",
    "archiveId": "A_TANG_M007",
    "layerOrder": 10,
    "exclusiveGroup": "base",
    "value": "bare",
    "intro": "未叠加粉妆的初始人物底图。"
  },
  {
    "id": "TANG_M006",
    "databaseId": "TANG_V2_M001",
    "name": "白妆",
    "category": "base",
    "assetPath": "assets/tang/portrait/powder.png",
    "archiveId": "A_TANG_V2_M001",
    "layerOrder": 10,
    "exclusiveGroup": "base",
    "value": "powder",
    "intro": "薄施白粉，保留自然面部轮廓"
  },
  {
    "id": "TANG_V2_M002",
    "databaseId": "TANG_V2_M002",
    "name": "桃花妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_桃花妆.png",
    "archiveId": "A_TANG_V2_M002",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "两颊浅红，柔和晕染"
  },
  {
    "id": "TANG_V2_M003",
    "databaseId": "TANG_V2_M003",
    "name": "飞霞妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_飞霞妆.png",
    "archiveId": "A_TANG_V2_M003",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "薄施朱色后覆粉，白里透红"
  },
  {
    "id": "TANG_V2_M004",
    "databaseId": "TANG_V2_M004",
    "name": "圆形红晕妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_圆形红晕妆.png",
    "archiveId": "A_TANG_V2_M004",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "双颊圆形红晕，边缘较明确"
  },
  {
    "id": "TANG_V2_M005",
    "databaseId": "TANG_V2_M005",
    "name": "红妆1",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆1.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "额际、眼睑、双颊、下颌施红"
  },
  {
    "id": "TANG_V2_M006",
    "databaseId": "TANG_V2_M006",
    "name": "红妆2",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆2.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "眼睑、脸颊与下颌局部点染"
  },
  {
    "id": "TANG_V2_M007",
    "databaseId": "TANG_V2_M007",
    "name": "红妆3",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆3.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "脸颊与眼睑浅施红色"
  },
  {
    "id": "TANG_V2_M025",
    "databaseId": "TANG_V2_M025",
    "name": "红妆4",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆4.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "红晕扩展至鼻翼与眼眶"
  },
  {
    "id": "TANG_V2_M027",
    "databaseId": "TANG_V2_M027",
    "name": "酒晕妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_酒晕妆.png",
    "archiveId": "A_TANG_V2_M027",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "大片浓红晕染，似酒后泛红"
  },
  {
    "id": "TANG_V2_M062",
    "databaseId": "TANG_V2_M062",
    "name": "额黄",
    "category": "foreheadYellow",
    "assetPath": "assets/tang/makeup/额黄/额黄1.png",
    "archiveId": "A_TANG_V2_M062",
    "layerOrder": 30,
    "exclusiveGroup": "foreheadYellow",
    "intro": "额部涂黄的数字示意，沿用已确认的额黄造型。论文第67页还讨论额部与两颊施黄粉；此互动只表示额部涂黄，非两颊黄妆的复原。"
  },
  {
    "id": "TANG_V2_M008",
    "databaseId": "TANG_V2_M008",
    "name": "初唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M009",
    "databaseId": "TANG_V2_M009",
    "name": "初唐 · 月眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_月眉.png",
    "archiveId": "A_TANG_V2_M009",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "弯如月形，较柳叶眉宽",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M010",
    "databaseId": "TANG_V2_M010",
    "name": "短细平眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_短细平眉.png",
    "archiveId": "A_TANG_V2_M010",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短细且平直",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M011",
    "databaseId": "TANG_V2_M011",
    "name": "倒八字眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_倒八字眉.png",
    "archiveId": "A_TANG_V2_M011",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉尾上斜，区别于低颦八字眉",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M012",
    "databaseId": "TANG_V2_M012",
    "name": "粗弯眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_粗弯眉.png",
    "archiveId": "A_TANG_V2_M012",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "宽而弯曲",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M013",
    "databaseId": "TANG_V2_M013",
    "name": "翘尾细眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_翘尾细眉.png",
    "archiveId": "A_TANG_V2_M013",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细眉尾端上翘",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M028",
    "databaseId": "TANG_V2_M028",
    "name": "近心眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_近心眉.png",
    "archiveId": "A_TANG_V2_M028",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "浓密粗阔、眉头靠近",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M029",
    "databaseId": "TANG_V2_M029",
    "name": "远心眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_远心眉.png",
    "archiveId": "A_TANG_V2_M029",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "中段宽厚、眉梢渐尖",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M030",
    "databaseId": "TANG_V2_M030",
    "name": "上挑阔眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_上挑阔眉.png",
    "archiveId": "A_TANG_V2_M030",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头尖、眉梢宽而上挑",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M031",
    "databaseId": "TANG_V2_M031",
    "name": "分梢上翘眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_分梢上翘眉.png",
    "archiveId": "A_TANG_V2_M031",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉梢上挑且分梢",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M032",
    "databaseId": "TANG_V2_M032",
    "name": "勾头翘尾眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_勾头翘尾眉.png",
    "archiveId": "A_TANG_V2_M032",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头圆而下勾，眉尾向上",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M033",
    "databaseId": "TANG_V2_M033",
    "name": "双尖阔眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_双尖阔眉.png",
    "archiveId": "A_TANG_V2_M033",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "两端尖、中段浓阔",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M034",
    "databaseId": "TANG_V2_M034",
    "name": "头尾分梢眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_头尾分梢眉.png",
    "archiveId": "A_TANG_V2_M034",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "两端较宽并分梢",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M008__2",
    "databaseId": "TANG_V2_M008",
    "name": "盛唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M009__2",
    "databaseId": "TANG_V2_M009",
    "name": "盛唐 · 月眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_月眉.png",
    "archiveId": "A_TANG_V2_M009",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "弯如月形，较柳叶眉宽",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M046",
    "databaseId": "TANG_V2_M046",
    "name": "桂叶眉1",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_桂叶眉1.png",
    "archiveId": "A_TANG_V2_M046",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短阔浓厚，近叶形，中唐可作圆厚变体",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M047",
    "databaseId": "TANG_V2_M047",
    "name": "细长蛾眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_细长蛾眉.png",
    "archiveId": "A_TANG_V2_M047",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长弯曲，形似蛾须",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M048",
    "databaseId": "TANG_V2_M048",
    "name": "远山眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_远山眉.png",
    "archiveId": "A_TANG_V2_M048",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "淡色平缓、如远山横卧",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M008__3",
    "databaseId": "TANG_V2_M008",
    "name": "中唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M058",
    "databaseId": "TANG_V2_M058",
    "name": "桂叶眉2",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_桂叶眉2.png",
    "archiveId": "A_TANG_V2_M046",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短阔圆润，有浓淡层次",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M059",
    "databaseId": "TANG_V2_M059",
    "name": "中唐 · 八字低眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_八字低眉.png",
    "archiveId": "A_TANG_V2_M059",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头高、眉尾下倾，晚唐更近八字",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M008__4",
    "databaseId": "TANG_V2_M008",
    "name": "晚唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M059__2",
    "databaseId": "TANG_V2_M059",
    "name": "晚唐 · 八字低眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_八字低眉.png",
    "archiveId": "A_TANG_V2_M059",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头高、眉尾下倾，晚唐更近八字",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M067",
    "databaseId": "TANG_V2_M067",
    "name": "粗阔长眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_粗阔长眉.png",
    "archiveId": "A_TANG_V2_M067",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "宽且长的眉形",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M014",
    "databaseId": "TANG_V2_M014",
    "name": "凤梢1",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢1.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "黑色上眼线向外上方延长"
  },
  {
    "id": "TANG_V2_M015",
    "databaseId": "TANG_V2_M015",
    "name": "凤梢2",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢2.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼尾弯曲微翘"
  },
  {
    "id": "TANG_V2_M016",
    "databaseId": "TANG_V2_M016",
    "name": "眼妆1",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/眼妆1.png",
    "archiveId": "A_TANG_V2_M016",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼睛上下染绯红"
  },
  {
    "id": "TANG_V2_M035",
    "databaseId": "TANG_V2_M035",
    "name": "凤梢3",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢3.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眉下白线与深色眼线对比，眼皮淡红渐白"
  },
  {
    "id": "TANG_V2_M050",
    "databaseId": "TANG_V2_M050",
    "name": "眼妆2",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/眼妆2.png",
    "archiveId": "A_TANG_V2_M016",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼周大面积淡紫或红色"
  },
  {
    "id": "TANG_V2_M018",
    "databaseId": "TANG_V2_M018",
    "name": "初唐 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/初唐_唇妆1.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "执失奉节墓（658年）壁画女子在唇部只点一个红色圆点，不画满原唇。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/初唐_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/初唐_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M036",
    "databaseId": "TANG_V2_M036",
    "name": "武周 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/武周_唇妆1.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "图3-38《舞乐屏风图》：上唇两个小峰，下唇为圆弧，两侧略描红角，整体如花朵。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/武周_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/武周_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M037",
    "databaseId": "TANG_V2_M037",
    "name": "武周 · 唇妆2",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/武周_唇妆2.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "图3-39《弈棋仕女图》：上下两唇呈娇小花瓣形；孟可第14页亦称类似造型为蝴蝶唇。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/武周_唇妆2.png",
      "powder": "assets/tang/makeup/唇妆/白粉/武周_唇妆2.png"
    }
  },
  {
    "id": "TANG_V2_M051",
    "databaseId": "TANG_V2_M051",
    "name": "盛唐 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆1.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第1个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M052",
    "databaseId": "TANG_V2_M052",
    "name": "盛唐 · 唇妆2",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆2.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第2个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆2.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆2.png"
    }
  },
  {
    "id": "TANG_V2_M053",
    "databaseId": "TANG_V2_M053",
    "name": "盛唐 · 唇妆3",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆3.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第3个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆3.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆3.png"
    }
  },
  {
    "id": "TANG_V2_M054",
    "databaseId": "TANG_V2_M054",
    "name": "盛唐 · 唇妆4",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆4.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第4个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆4.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆4.png"
    }
  },
  {
    "id": "TANG_V2_M060",
    "databaseId": "TANG_V2_M060",
    "name": "乌膏唇",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/中晚唐_乌膏唇.png",
    "archiveId": "A_TANG_V2_M060",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "白居易《时世妆》记乌膏注唇唇似泥。乌膏唇为深暗近黑的唇色，非固定唇形；互动仅复用已验收唇形作色彩示意，不能声称为某件史料的准确色相或轮廓。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/中晚唐_乌膏唇.png",
      "powder": "assets/tang/makeup/唇妆/白粉/中晚唐_乌膏唇.png"
    }
  },
  {
    "id": "TANG_V2_M019",
    "databaseId": "TANG_V2_M019",
    "name": "花钿1",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿1.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "眉间单一小圆点"
  },
  {
    "id": "TANG_V2_M020",
    "databaseId": "TANG_V2_M020",
    "name": "花钿2",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿2.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "额间水滴状图案"
  },
  {
    "id": "TANG_V2_M021",
    "databaseId": "TANG_V2_M021",
    "name": "花钿3",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿3.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "扇面形纹样"
  },
  {
    "id": "TANG_V2_M022",
    "databaseId": "TANG_V2_M022",
    "name": "花钿4",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿4.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "盛开花朵状纹样"
  },
  {
    "id": "TANG_V2_M038",
    "databaseId": "TANG_V2_M038",
    "name": "花钿5",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿5.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "蓝色桃形内饰黄心红瓣小花"
  },
  {
    "id": "TANG_V2_M039",
    "databaseId": "TANG_V2_M039",
    "name": "花钿6",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿6.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "三瓣式黄红渐染花钿，中央与两侧花瓣相连；为定稿数字设计，不是原史料同心圆的精确复原。"
  },
  {
    "id": "TANG_V2_M040",
    "databaseId": "TANG_V2_M040",
    "name": "花钿7",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿7.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "褐红双凤相对的简化形"
  },
  {
    "id": "TANG_V2_M041",
    "databaseId": "TANG_V2_M041",
    "name": "花钿8",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿8.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "类似羽毛的细长纹样"
  },
  {
    "id": "TANG_V2_M056",
    "databaseId": "TANG_V2_M056",
    "name": "花钿9",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿9.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "花瓣形小额饰"
  },
  {
    "id": "TANG_V2_M064",
    "databaseId": "TANG_V2_M064",
    "name": "花钿10",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿10.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "金黄色额间花饰"
  },
  {
    "id": "TANG_V2_M073",
    "databaseId": "TANG_V2_M073",
    "name": "花钿11",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿11.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "四瓣花形"
  },
  {
    "id": "TANG_V2_M023",
    "databaseId": "TANG_V2_M023",
    "name": "面靥1",
    "category": "mianye",
    "assetPath": "assets/tang/makeup/面靥/面靥1.png",
    "archiveId": "A_TANG_V2_M023",
    "layerOrder": 62,
    "exclusiveGroup": "mianye",
    "intro": "两颊各点小圆"
  },
  {
    "id": "TANG_V2_M024",
    "databaseId": "TANG_V2_M024",
    "name": "斜红1",
    "category": "xiehong",
    "assetPath": "assets/tang/makeup/斜红/斜红1.png",
    "archiveId": "A_TANG_V2_M024",
    "layerOrder": 64,
    "exclusiveGroup": "xiehong",
    "intro": "眼角外侧各绘月牙形红纹"
  },
  {
    "id": "TANG_V2_M043",
    "databaseId": "TANG_V2_M043",
    "name": "斜红2",
    "category": "xiehong",
    "assetPath": "assets/tang/makeup/斜红/斜红2.png",
    "archiveId": "A_TANG_V2_M024",
    "layerOrder": 64,
    "exclusiveGroup": "xiehong",
    "intro": "眼角外侧竖直胭脂红卷云纹。《伏羲女娲图》为神话图像；论文正文称卷云状斜红，图注称花钿。现有竖直双侧卷云纹为参考性数字设计，不等同原图精确复原，世俗应用未证实。"
  },
  {
    "id": "TANG_V2_M088",
    "databaseId": "TANG_V2_M088",
    "name": "步摇01",
    "category": "buyao",
    "assetPath": "assets/tang/makeup/发饰/步摇01.png",
    "archiveId": "A_TANG_V2_M088",
    "layerOrder": 70,
    "exclusiveGroup": "buyao",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "步摇01"
  },
  {
    "id": "TANG_V2_M103",
    "databaseId": "TANG_V2_M103",
    "name": "步摇02",
    "category": "buyao",
    "assetPath": "assets/tang/makeup/发饰/步摇02.png",
    "archiveId": "A_TANG_V2_M088",
    "layerOrder": 70,
    "exclusiveGroup": "buyao",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "步摇02"
  },
  {
    "id": "TANG_V2_M095",
    "databaseId": "TANG_V2_M095",
    "name": "玉簪",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/玉簪.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考玉镂雕丹凤纹簪等资料的数字设计；簪身为解释性复原。",
    "positionKey": "玉簪"
  },
  {
    "id": "TANG_V2_M106",
    "databaseId": "TANG_V2_M106",
    "name": "簪钗01",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗01.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗01"
  },
  {
    "id": "TANG_V2_M093",
    "databaseId": "TANG_V2_M093",
    "name": "簪钗02",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗02.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗02"
  },
  {
    "id": "TANG_V2_M107",
    "databaseId": "TANG_V2_M107",
    "name": "簪钗03",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗03.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗03"
  },
  {
    "id": "TANG_V2_M108",
    "databaseId": "TANG_V2_M108",
    "name": "簪钗04",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗04.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗04"
  },
  {
    "id": "TANG_V2_M109",
    "databaseId": "TANG_V2_M109",
    "name": "簪钗05",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗05.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗05"
  },
  {
    "id": "TANG_V2_M110",
    "databaseId": "TANG_V2_M110",
    "name": "簪钗06",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗06.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗06"
  },
  {
    "id": "TANG_V2_M077",
    "databaseId": "TANG_V2_M077",
    "name": "半翻髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/半翻髻.png",
    "archiveId": "A_TANG_V2_M077",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发束顶部向下半翻",
    "positionKey": "半翻髻"
  },
  {
    "id": "TANG_V2_M080",
    "databaseId": "TANG_V2_M080",
    "name": "惊鸿髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/惊鸿髻.png",
    "archiveId": "A_TANG_V2_M080",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "两股发绾如飞鸟展翅",
    "positionKey": "惊鸿髻"
  },
  {
    "id": "TANG_V2_M083",
    "databaseId": "TANG_V2_M083",
    "name": "双鬟望仙髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/双鬟望仙髻.png",
    "archiveId": "A_TANG_V2_M083",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "左右分股，系于头顶后分别结鬟",
    "positionKey": "双鬟望仙髻"
  },
  {
    "id": "TANG_V2_M084",
    "databaseId": "TANG_V2_M084",
    "name": "堕马髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/堕马髻.png",
    "archiveId": "A_TANG_V2_M084",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "髻向一侧倾斜",
    "positionKey": "堕马髻"
  },
  {
    "id": "TANG_V2_M097",
    "databaseId": "TANG_V2_M097",
    "name": "宝髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/宝髻.png",
    "archiveId": "A_TANG_V2_M097",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发盘成元宝形，常配饰物",
    "positionKey": "宝髻"
  },
  {
    "id": "TANG_V2_M096",
    "databaseId": "TANG_V2_M096",
    "name": "峨髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/峨髻.png",
    "archiveId": "A_TANG_V2_M096",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发髻高耸，参考画中高髻轮廓",
    "positionKey": "峨髻"
  },
  {
    "id": "TANG_V2_M085",
    "databaseId": "TANG_V2_M085",
    "name": "抛家髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/抛家髻.png",
    "archiveId": "A_TANG_V2_M085",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "《新唐书·五行志》记唐末妇人梳发两鬓抱面，状如椎髻，谓抛家髻；《宫乐图》为孟可图像参考。中唐椎髻不直接等同抛家髻。",
    "positionKey": "抛家髻"
  },
  {
    "id": "TANG_V2_M092",
    "databaseId": "TANG_V2_M092",
    "name": "簪花01",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花01.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第1位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花01"
  },
  {
    "id": "TANG_V2_M100",
    "databaseId": "TANG_V2_M100",
    "name": "簪花02",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花02.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第3位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花02"
  },
  {
    "id": "TANG_V2_M101",
    "databaseId": "TANG_V2_M101",
    "name": "簪花03",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花03.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第5位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花03"
  },
  {
    "id": "TANG_V2_M102",
    "databaseId": "TANG_V2_M102",
    "name": "簪花04",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花04.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第6位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花04"
  },
  {
    "id": "TANG_V2_M094",
    "databaseId": "TANG_V2_M094",
    "name": "玉背角篦·正插",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/玉背角篦·正插.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考水邱氏墓玉背角篦的数字设计；正插佩戴。",
    "positionKey": "玉背角篦·正插"
  },
  {
    "id": "TANG_V2_M105",
    "databaseId": "TANG_V2_M105",
    "name": "玉背角篦·倒插",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/玉背角篦·倒插.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "同一玉背角篦素材倒插；佩戴参数独立。",
    "positionKey": "玉背角篦·倒插"
  },
  {
    "id": "TANG_V2_M089",
    "databaseId": "TANG_V2_M089",
    "name": "梳背01",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/梳背01.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "梳背01"
  },
  {
    "id": "TANG_V2_M104",
    "databaseId": "TANG_V2_M104",
    "name": "梳背02",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/梳背02.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "梳背02"
  }
];

export const makeupById = new Map(tangMakeups.map((m) => [m.id, m]));

export const makeupByCategory = tangMakeups.reduce((acc, m) => {
  (acc[m.category] ||= []).push(m);
  return acc;
}, {});

/** 某一分组当前选中的妆容对象（含 toggle 型分组） */
export function selectedOfCategory(state, category) {
  const group = makeupGroups[category];
  if (!group) return null;
  const v = state[group.stateKey];
  if (!v || v === true || v === 'bare') return null;
  return makeupById.get(v) || null;
}

/** 所有坐标均为原人物像素。发髻尺寸已烘焙；发饰使用用户确认的中心点及遮挡。 */
export function resolveLayers(state) {
  const base = makeupById.get(state.base === 'powder' ? 'TANG_M006' : 'TANG_M007');
  const layers = [{key:'base',src:base.assetPath,z:10}];
  const hair = makeupById.get(state.hair);
  for (const key of ['blush','foreheadYellow','eyebrow','eye','lip','huadian','mianye','xiehong','hair','flower','comb','buyao','hairpin']) {
    const option = makeupById.get(state[key]);
    if (!option) continue;
    const layer={key,src:option.variants?.[state.base] || option.assetPath,z:option.layerOrder};
    if (key==='hair') {
      const p=hairPlacement[option.positionKey];
      Object.assign(layer,{x:p.x,y:p.y,w:p.width,h:p.height});
    } else if (['flower','comb','buyao','hairpin'].includes(key)) {
      if (!hair) continue;
      const n=option.positionKey,p=accessoryPlacement[hair.positionKey+' / '+n],m=accessoryMeta[n];
      if (!p || p.hide) continue;
      // CSS clip-path cuts the same original-source side as the adjustment panel, before rotation.
      const right=key==='hairpin'||key==='buyao';
      Object.assign(layer,{x:p.x-m.width/2,y:p.y-m.height/2,w:m.width,h:m.height,
        transform:`rotate(${p.rotation}deg) scale(${p.scale})`,
        clipPath:right?`inset(0 ${p.crop}% 0 0)`:`inset(0 0 ${p.crop}% 0)`,
        opacity:p.opacity/100,z:p.behind?(key==='buyao'?70:key==='hairpin'?72:key==='flower'?74:76):(key==='buyao'?86:key==='hairpin'?88:key==='flower'?90:92)});
    }
    layers.push(layer);
  }
  return layers.sort((a,b)=>a.z-b.z);
}

/** 缩略图裁切参数：把 1199×1312 图层中真正有内容的部分放进小预览框 */
export function thumbTransform(assetPath, box) {
  // tangAssetMeta 的键相对 assets/tang/，这里做一次归一化，兼容带前缀的路径
  const key = String(assetPath)
    .replace(/^\.?\//, '')
    .replace(/^assets\/tang\//, '');
  const meta = tangAssetMeta[key];
  if (!meta || !meta.bbox) return null;
  const { bbox } = meta;
  const k = Math.min(box.w / bbox.w, box.h / bbox.h);
  const tx = (box.w - bbox.w * k) / 2 - bbox.x0 * k;
  const ty = (box.h - bbox.h * k) / 2 - bbox.y0 * k;
  return { k, tx, ty, meta };
}
