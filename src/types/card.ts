export type PaperStock = "crisp-white" | "warm-alabaster" | "vintage-cream";
export type PrintSize = "95x210" | "100x215" | "a5";
export type CoverShadowStyle = "none" | "soft" | "deep";

export interface VinylCardData {
  id: string;
  genre: string;
  title: string;
  coverUrl: string;
  personnel: string;
  originalLabel: string;
  originalYear: string;
  originalRegion: string;
  reissueLabel: string;
  reissueYear: string;
  reissueRegion: string;
  catalogNumber: string;
  purchaseChannel: string;
  purchaseDate: string;
  purchasePrice: string;
  showPurchaseFlap: boolean;
  tagline: string;
  editionInfo: string;
  awardsAndReviews: string[];
  tracklist: string[];
  musicalCharacteristics: string[];
  coverArtCredit: string;
  coverArtNote: string;
  paperStock: PaperStock;
  printSize: PrintSize;
  coverShadow: CoverShadowStyle;
  showCropMarks: boolean;
  updatedAt: number;
}

export const PAPER_STOCK_OPTIONS: Record<
  PaperStock,
  { label: string; bgHex: string; inkHex: string; ruleHex: string; subtleRuleHex: string }
> = {
  "crisp-white": {
    label: "典藏纯白",
    bgHex: "#FFFFFF",
    inkHex: "#141414",
    ruleHex: "#141414",
    subtleRuleHex: "#A8A59E",
  },
  "warm-alabaster": {
    label: "暖白道林纸",
    bgHex: "#FAF8F3",
    inkHex: "#161513",
    ruleHex: "#1C1A17",
    subtleRuleHex: "#B5AFA4",
  },
  "vintage-cream": {
    label: "复古棉纸",
    bgHex: "#F3EDE0",
    inkHex: "#1A1815",
    ruleHex: "#1E1B16",
    subtleRuleHex: "#ABA292",
  },
};

export const PRINT_SIZE_OPTIONS: Record<
  PrintSize,
  {
    label: string;
    widthMm: number;
    frontHeightMm: number;
    backHeightMm: number;
    fixedHeightMm: number;
    widthPxPreview: number;
    frontHeightPxPreview: number;
    backHeightPxPreview: number;
    heightPxPreview: number;
  }
> = {
  "95x210": {
    label: "80 × 188 mm（标准典藏 · 一体展开 8.0×26.8 cm）",
    widthMm: 80,
    frontHeightMm: 188,
    backHeightMm: 80,
    fixedHeightMm: 188,
    widthPxPreview: 384,
    frontHeightPxPreview: 902,
    backHeightPxPreview: 384,
    heightPxPreview: 902,
  },
  "100x215": {
    label: "75 × 193 mm（窄版书签 · 一体展开 7.5×26.8 cm）",
    widthMm: 75,
    frontHeightMm: 193,
    backHeightMm: 75,
    fixedHeightMm: 193,
    widthPxPreview: 360,
    frontHeightPxPreview: 926,
    backHeightPxPreview: 360,
    heightPxPreview: 926,
  },
  a5: {
    label: "84 × 184 mm（加宽侧标 · 一体展开 8.4×26.8 cm）",
    widthMm: 84,
    frontHeightMm: 184,
    backHeightMm: 84,
    fixedHeightMm: 184,
    widthPxPreview: 403,
    frontHeightPxPreview: 883,
    backHeightPxPreview: 403,
    heightPxPreview: 883,
  },
};

export const COVER_SHADOW_OPTIONS: Record<
  CoverShadowStyle,
  { label: string; cssBoxShadow: string }
> = {
  none: {
    label: "无阴影",
    cssBoxShadow: "none",
  },
  soft: {
    label: "柔和投影",
    cssBoxShadow: "0 0 12px rgba(20, 18, 15, 0.22), 0 3px 8px rgba(20, 18, 15, 0.14)",
  },
  deep: {
    label: "深邃浮雕",
    cssBoxShadow: "0 0 20px rgba(20, 18, 15, 0.36), 0 6px 14px rgba(20, 18, 15, 0.24)",
  },
};

export const BLOWIN_PRESET: VinylCardData = {
  id: "preset-blowin-blues-away",
  genre: "Jazz / Bop",
  title: "Blowin' the Blues Away",
  coverUrl: "",
  personnel:
    "Horace Silver / Blue Mitchell / Junior Cook / Eugene Taylor / Louis Hayes",
  originalLabel: "Blue Note",
  originalYear: "1959",
  originalRegion: "US",
  reissueLabel: "Blue Note",
  reissueYear: "2022",
  reissueRegion: "EU",
  catalogNumber: "ST-84017",
  purchaseChannel: "Discogs",
  purchaseDate: "2024-06-18",
  purchasePrice: "¥285",
  showPurchaseFlap: true,
  tagline: "硬波普集大成之作，精密的作曲结构与不可遏制的放克律动。",
  editionInfo:
    "2022年 Blue Note 再版，属于其经典目录重刻系列。此版采用标准立体声母带重刻，保留了原版的曲目顺序与完整信息。",
  awardsAndReviews: [
    "AllMusic: 5星（“这是 Horace Silver 最经典的 Blue Note 唱片之一。”）",
    "企鹅爵士唱片指南: 4星（最高评价）",
    "《滚石》爵士唱片指南: 4星（最高评价）",
  ],
  tracklist: [
    "1. Blowin' the Blues Away",
    "2. The St. Vitus Dance",
    "3. Break City",
    "4. Peace",
    "5. Sister Sadie",
    "6. The Baghdad Blues",
    "7. Melancholy Mood",
  ],
  musicalCharacteristics: [
    "爵士钢琴家 Horace Silver 的经典专辑，硬波普风格的巅峰代表作之一。这张专辑标志着 Silver “经典五重奏”阵容的顶峰，成员间的默契达到了炉火纯青的地步。",
    "专辑的核心是紧凑、充满欢乐感染力的硬波普，在保持 Funk 律动的同时，展现了出色的节奏把控，整张专辑在快慢曲风间流畅切换，能够让人充分感受到 1950 年代末爵士乐那种既精巧又充满原始生命力的状态。",
  ],
  coverArtCredit:
    "封面绘画: Paula Donohue   封面设计: Reid Miles (Blue Note 传奇艺术总监)",
  coverArtNote:
    "以蓝色水墨速写描绘了一个坐在椅子上的背影，笔触粗犷而富有情感张力。这幅由 Donohue 创作的绘画，在 Reid Miles 的编排下，与专辑标题 “Blowin' the Blues Away” 形成了一种忧伤与释然并存的视觉隐喻，是 Blue Note 1950 年代末期封面艺术的典范之一。",
  paperStock: "crisp-white",
  printSize: "95x210",
  coverShadow: "soft",
  showCropMarks: false,
  updatedAt: Date.now(),
};

export const WYNTON_PRESET: VinylCardData = {
  id: "preset-wynton-kelly",
  genre: "Jazz / Hard Bop",
  title: "Kelly Blue",
  coverUrl: "/src/assets/images/sample_jazz_cover_1796807969093.jpg",
  personnel:
    "Wynton Kelly / Nat Adderley / Bobby Jaspar / Benny Golson / Paul Chambers / Jimmy Cobb",
  originalLabel: "Riverside",
  originalYear: "1959",
  originalRegion: "US",
  reissueLabel: "OJC / Craft",
  reissueYear: "2023",
  reissueRegion: "US",
  catalogNumber: "RLP 12-298",
  purchaseChannel: "线下独立唱片店",
  purchaseDate: "2024-11-02",
  purchasePrice: "¥310",
  showPurchaseFlap: true,
  tagline: "摇摆与布鲁斯的轻盈化身，钢琴触键里流淌着黄金年代的优雅。",
  editionInfo:
    "Original Jazz Classics 高规格全模拟重刻版，由 Kevin Gray 在 Cohearent Audio 从原始模拟母带直刻，180 克黑胶由 RTI 压制并还原 Tip-on 厚卡纸封套。",
  awardsAndReviews: [
    "AllMusic: 4.5星（“Wynton Kelly 最具代表性的个人领衔录音室专辑。”）",
    "DownBeat: 五星历史经典复刻推荐",
  ],
  tracklist: [
    "1. Kelly Blue",
    "2. Softly, as in a Morning Sunrise",
    "3. Green Dolphin Street",
    "4. Willow Weep for Me",
    "5. Keep It Moving",
    "6. Old Folks",
  ],
  musicalCharacteristics: [
    "作为 Miles Davis 经典六重奏中的灵魂钢琴手，Wynton Kelly 在这张 1959 年的专辑中同时驾驭六重奏与纯钢琴三重奏两种编制，展现出令人惊叹的即兴流畅度。",
    "开篇同名长曲以从容的律动建立起宽松而精确的摇摆张力，Paul Chambers 与 Jimmy Cobb 构筑的节奏基底令每段独奏都举重若轻。",
  ],
  coverArtCredit: "封面设计: Paul Bacon   摄制监修: Riverside Studio",
  coverArtNote:
    "青灰与钴蓝交织的手绘水墨速写呈现钢琴家俯身键盘的剪影，呼应了专辑标题里的“Blue”与夜色沙龙般的亲密听感。",
  paperStock: "warm-alabaster",
  printSize: "95x210",
  coverShadow: "soft",
  showCropMarks: false,
  updatedAt: Date.now(),
};

export const BLANK_CARD: VinylCardData = {
  id: "custom-blank",
  genre: "Genre / Style",
  title: "Album Title",
  coverUrl: "",
  personnel: "Artist / Musician 1 / Musician 2",
  originalLabel: "Original Label",
  originalYear: "1970",
  originalRegion: "US",
  reissueLabel: "",
  reissueYear: "",
  reissueRegion: "",
  catalogNumber: "CAT-001",
  purchaseChannel: "",
  purchaseDate: "",
  purchasePrice: "",
  showPurchaseFlap: true,
  tagline: "用一句话概括这张唱片最具代表性的听感与历史地位。",
  editionInfo: "在此填写唱片的压片版本、母带重刻工艺或装帧特点。",
  awardsAndReviews: ["媒体或榜单评价: 评分与简短引语"],
  tracklist: ["A1. 曲目名称", "A2. 曲目名称"],
  musicalCharacteristics: [
    "在此撰写专辑的创作背景、录音阵容及曲风特点。",
  ],
  coverArtCredit: "封面设计: 设计师 / 摄影师",
  coverArtNote: "在此记录专辑封面视觉概念或背后的艺术故事。",
  paperStock: "crisp-white",
  printSize: "95x210",
  coverShadow: "none",
  showCropMarks: false,
  updatedAt: Date.now(),
};
