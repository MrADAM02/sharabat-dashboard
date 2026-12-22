// The product catalog: ~19 products, ~89 SKUs. Prices are VAT-inclusive SAR.
import type { LocalizedText } from '../../shared/types/common'
import type { CollectionCode, PackType, SizeCode } from '../../shared/types/enums'

export interface CatalogProduct {
  id: string
  /** Short code used in SKU codes. */
  short: string
  name: LocalizedText
  collection: CollectionCode
  colorway: LocalizedText
  colorHex: string
  sizes: SizeCode[]
  packs: PackType[]
  /** 0 = cheapest end of each pack's price band, 1 = most expensive. */
  tier: number
  /** Relative popularity before seasonal effects. */
  popularity: number
  /** Only sold inside the National Day window. */
  limited?: 'nationalDay'
  /** Stops selling this many days before the anchor (archived product). */
  archivedDaysAgo?: number
  description: LocalizedText
}

/** Price bands (SAR) per pack, from the brief. */
export const PRICE_BANDS: Record<PackType, [number, number]> = {
  single: [29, 49],
  pack3: [79, 119],
  pack5: [119, 179],
  giftBox: [149, 249],
}

const ADULT: SizeCode[] = ['s', 'm', 'l', 'xl']
const KIDS: SizeCode[] = ['kidsS', 'kidsM', 'kidsL']

export const catalog: CatalogProduct[] = [
  {
    id: 'classic-navy', short: 'CLNV', collection: 'classic', colorHex: '#1C2E45', tier: 0.4, popularity: 10,
    name: { ar: 'جورب كلاسيك', en: 'Classic Crew' }, colorway: { ar: 'كحلي', en: 'Navy' },
    sizes: ADULT, packs: ['single', 'pack3'],
    description: { ar: 'قطن مسرّح ناعم بلون كحلي هادئ، للدوام واللبس اليومي.', en: 'Soft combed cotton in a calm navy, made for office days and everyday wear.' },
  },
  {
    id: 'classic-cream', short: 'CLCR', collection: 'classic', colorHex: '#F4EFE6', tier: 0.4, popularity: 6,
    name: { ar: 'جورب كلاسيك', en: 'Classic Crew' }, colorway: { ar: 'كريمي', en: 'Cream' },
    sizes: ['m', 'l'], packs: ['single', 'pack3', 'pack5'],
    description: { ar: 'لون كريمي محايد يناسب الثوب والبنطال.', en: 'A neutral cream that works with a thobe or trousers.' },
  },
  {
    id: 'classic-charcoal', short: 'CLCH', collection: 'classic', colorHex: '#3A3F47', tier: 0.5, popularity: 7,
    name: { ar: 'جورب كلاسيك', en: 'Classic Crew' }, colorway: { ar: 'رمادي فحمي', en: 'Charcoal' },
    sizes: ['m', 'l', 'xl'], packs: ['pack3', 'pack5'],
    description: { ar: 'عبوات اقتصادية بلون رمادي فحمي لا يبهت.', en: 'Value packs in a charcoal grey that keeps its colour.' },
  },
  {
    id: 'sports-run', short: 'SPRN', collection: 'sports', colorHex: '#C96A4F', tier: 0.7, popularity: 8,
    name: { ar: 'جورب الجري', en: 'Run Cushion' }, colorway: { ar: 'أبيض وتيراكوتا', en: 'White / Terracotta' },
    sizes: ['s', 'm', 'l'], packs: ['single', 'pack3'],
    description: { ar: 'تبطين في الكعب والمقدمة وتهوية للمسافات الطويلة.', en: 'Cushioned heel and toe with mesh venting for long runs.' },
  },
  {
    id: 'sports-training', short: 'SPTR', collection: 'sports', colorHex: '#222222', tier: 0.6, popularity: 7,
    name: { ar: 'جورب التمرين', en: 'Training Crew' }, colorway: { ar: 'أسود', en: 'Black' },
    sizes: ['m', 'l', 'xl'], packs: ['single', 'pack3'],
    description: { ar: 'دعم لقوس القدم ونسيج يطرد الرطوبة للنادي.', en: 'Arch support and moisture-wicking knit for the gym.' },
  },
  {
    id: 'sports-padel', short: 'SPPD', collection: 'sports', colorHex: '#2E6E8E', tier: 0.75, popularity: 5,
    name: { ar: 'جورب البادل', en: 'Padel Grip' }, colorway: { ar: 'أزرق بترولي', en: 'Petrol Blue' },
    sizes: ['m', 'l'], packs: ['single', 'pack3'],
    description: { ar: 'نقاط مانعة للانزلاق داخل الحذاء للحركات السريعة.', en: 'Anti-slip grip dots for quick lateral moves.' },
  },
  {
    id: 'ankle-sand', short: 'ANSD', collection: 'ankle', colorHex: '#B8A994', tier: 0.3, popularity: 7,
    name: { ar: 'جورب قصير', en: 'Ankle Everyday' }, colorway: { ar: 'رملي', en: 'Sand' },
    sizes: ['s', 'm', 'l'], packs: ['pack3', 'pack5'],
    description: { ar: 'قصير فوق الكاحل، خفيف لأيام الصيف.', en: 'Sits just above the ankle; light for summer days.' },
  },
  {
    id: 'ankle-sage', short: 'ANSG', collection: 'ankle', colorHex: '#7A9E86', tier: 0.3, popularity: 4,
    name: { ar: 'جورب قصير', en: 'Ankle Everyday' }, colorway: { ar: 'أخضر مريمي', en: 'Sage' },
    sizes: ['s', 'm'], packs: ['single', 'pack3'],
    description: { ar: 'لون أخضر مريمي هادئ بنفس الخامة الخفيفة.', en: 'A soft sage green in the same light knit.' },
  },
  {
    id: 'noshow-invisible', short: 'NSIV', collection: 'noShow', colorHex: '#D8C3A5', tier: 0.4, popularity: 8,
    name: { ar: 'جورب مخفي', en: 'Invisible No-show' }, colorway: { ar: 'بيج', en: 'Beige' },
    sizes: ['s', 'm', 'l'], packs: ['pack3', 'pack5'],
    description: { ar: 'سيليكون في الكعب يمنع الانزلاق، لا يظهر مع الحذاء.', en: 'Silicone heel grip so it stays put and out of sight.' },
  },
  {
    id: 'noshow-black', short: 'NSBK', collection: 'noShow', colorHex: '#1F1F1F', tier: 0.4, popularity: 5,
    name: { ar: 'جورب مخفي', en: 'Invisible No-show' }, colorway: { ar: 'أسود', en: 'Black' },
    sizes: ['m', 'l'], packs: ['pack3', 'pack5'],
    description: { ar: 'نفس الجورب المخفي باللون الأسود.', en: 'The same no-show in black.' },
  },
  {
    id: 'crew-wool', short: 'CRWL', collection: 'crew', colorHex: '#7A2E3A', tier: 0.95, popularity: 5,
    name: { ar: 'جورب صوف شتوي', en: 'Winter Wool Crew' }, colorway: { ar: 'عنابي', en: 'Burgundy' },
    sizes: ['m', 'l'], packs: ['single', 'pack3'],
    description: { ar: 'صوف ميرينو دافئ لليالي الشتاء في الشمال.', en: 'Warm merino wool for winter nights up north.' },
  },
  {
    id: 'crew-mustard', short: 'CRMS', collection: 'crew', colorHex: '#D9A441', tier: 0.6, popularity: 3, archivedDaysAgo: 120,
    name: { ar: 'جورب طويل', en: 'Ribbed Crew' }, colorway: { ar: 'خردلي', en: 'Mustard' },
    sizes: ['m', 'l'], packs: ['single'],
    description: { ar: 'تصميم مضلّع بلون خردلي من مجموعة سابقة.', en: 'A ribbed mustard crew from a past collection.' },
  },
  {
    id: 'funky-coffee', short: 'FKCF', collection: 'funky', colorHex: '#8B5A2B', tier: 0.5, popularity: 6,
    name: { ar: 'جورب تمر وقهوة', en: 'Dates & Coffee' }, colorway: { ar: 'بني', en: 'Brown' },
    sizes: ['m', 'l'], packs: ['single', 'pack3'],
    description: { ar: 'رسومات دلة وفناجين وتمر، هدية خفيفة للضيافة.', en: 'Dallah, cups and dates: a fun nod to Saudi hospitality.' },
  },
  {
    id: 'funky-camel', short: 'FKCM', collection: 'funky', colorHex: '#C96A4F', tier: 0.5, popularity: 4,
    name: { ar: 'جورب الجمال', en: 'Camels' }, colorway: { ar: 'تيراكوتا', en: 'Terracotta' },
    sizes: ['s', 'm', 'l'], packs: ['single'],
    description: { ar: 'قافلة جمال صغيرة تمشي حول الكاحل.', en: 'A little camel caravan walking round the ankle.' },
  },
  {
    id: 'funky-national', short: 'FKND', collection: 'funky', colorHex: '#006C35', tier: 0.6, popularity: 3, limited: 'nationalDay',
    name: { ar: 'جورب اليوم الوطني', en: 'National Day' }, colorway: { ar: 'أخضر', en: 'Green' },
    sizes: ['m', 'l'], packs: ['single', 'pack3'],
    description: { ar: 'إصدار محدود باللون الأخضر احتفالاً باليوم الوطني.', en: 'A limited green edition for Saudi National Day.' },
  },
  {
    id: 'kids-dino', short: 'KDDN', collection: 'kids', colorHex: '#7A9E86', tier: 0.15, popularity: 6,
    name: { ar: 'جورب الديناصورات', en: 'Little Dinos' }, colorway: { ar: 'أخضر', en: 'Green' },
    sizes: KIDS, packs: ['single', 'pack3'],
    description: { ar: 'ديناصورات ملونة ونعل مانع للانزلاق للصغار.', en: 'Colourful dinos with a non-slip sole for little feet.' },
  },
  {
    id: 'kids-school', short: 'KDSC', collection: 'kids', colorHex: '#F2F2F2', tier: 0.1, popularity: 5,
    name: { ar: 'جورب المدرسة', en: 'School Day' }, colorway: { ar: 'أبيض', en: 'White' },
    sizes: KIDS, packs: ['pack3', 'pack5'],
    description: { ar: 'جوارب بيضاء متينة للزي المدرسي.', en: 'Hard-wearing white socks for the school uniform.' },
  },
  {
    id: 'gift-eid', short: 'GFED', collection: 'funky', colorHex: '#B0553C', tier: 0.6, popularity: 2,
    name: { ar: 'صندوق العيد', en: 'Eid Gift Box' }, colorway: { ar: 'تشكيلة', en: 'Assorted' },
    sizes: ['m', 'l'], packs: ['giftBox'],
    description: { ar: 'خمسة أزواج مختارة في صندوق هدايا مع بطاقة عيدية.', en: 'Five hand-picked pairs in a gift box with an Eid card.' },
  },
  {
    id: 'gift-signature', short: 'GFSG', collection: 'classic', colorHex: '#1C2E45', tier: 0.85, popularity: 2,
    name: { ar: 'صندوق شرابات المميز', en: 'Signature Gift Box' }, colorway: { ar: 'كحلي وكريمي', en: 'Navy & Cream' },
    sizes: ['m', 'l'], packs: ['giftBox'],
    description: { ar: 'تشكيلة كلاسيكية في صندوق فاخر، هدية مناسبة لكل وقت.', en: 'A classic selection in a premium box, a gift for any occasion.' },
  },
]
