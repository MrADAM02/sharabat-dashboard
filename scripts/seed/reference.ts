// Curated reference data: lookups, Saudi geography, warehouses, carriers, demo staff.
// Lists follow the enum order in shared/utils/enum-values.ts (the dataset stores indexes).
import type { UserDto } from '../../shared/types/dto/access'
import type { LookupItem, WarehouseDto } from '../../shared/types/dto/lookups'
import type {
  Channel, CollectionCode, OrderStatus, PackType, PaymentMethod, SizeCode,
} from '../../shared/types/enums'
import type { EncodedCity, EncodedRegion } from '../../server/data/format'

export const channels: LookupItem<Channel>[] = [
  { code: 'website', name: { ar: 'المتجر الإلكتروني', en: 'Website' } },
  { code: 'salla', name: { ar: 'سلة', en: 'Salla' } },
  { code: 'noon', name: { ar: 'نون', en: 'Noon' } },
  { code: 'amazon', name: { ar: 'أمازون', en: 'Amazon' } },
  { code: 'social', name: { ar: 'إنستغرام وواتساب', en: 'Instagram & WhatsApp' } },
]

export const paymentMethods: LookupItem<PaymentMethod>[] = [
  { code: 'mada', name: { ar: 'مدى', en: 'mada' } },
  { code: 'applePay', name: { ar: 'Apple Pay', en: 'Apple Pay' } },
  { code: 'tabby', name: { ar: 'تابي', en: 'Tabby' } },
  { code: 'tamara', name: { ar: 'تمارا', en: 'Tamara' } },
  { code: 'cod', name: { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' } },
]

export const statuses: LookupItem<OrderStatus>[] = [
  { code: 'pending', name: { ar: 'قيد الانتظار', en: 'Pending' } },
  { code: 'paid', name: { ar: 'مدفوع', en: 'Paid' } },
  { code: 'shipped', name: { ar: 'تم الشحن', en: 'Shipped' } },
  { code: 'delivered', name: { ar: 'تم التوصيل', en: 'Delivered' } },
  { code: 'returned', name: { ar: 'مرتجع', en: 'Returned' } },
]

export const collections: LookupItem<CollectionCode>[] = [
  { code: 'classic', name: { ar: 'كلاسيك', en: 'Classic' } },
  { code: 'sports', name: { ar: 'رياضية', en: 'Sports' } },
  { code: 'funky', name: { ar: 'مرحة', en: 'Funky' } },
  { code: 'kids', name: { ar: 'أطفال', en: 'Kids' } },
  { code: 'ankle', name: { ar: 'قصيرة', en: 'Ankle' } },
  { code: 'crew', name: { ar: 'طويلة', en: 'Crew' } },
  { code: 'noShow', name: { ar: 'مخفية', en: 'No-show' } },
]

export const packTypes: LookupItem<PackType>[] = [
  { code: 'single', name: { ar: 'زوج واحد', en: 'Single pair' } },
  { code: 'pack3', name: { ar: 'عبوة 3 أزواج', en: '3-pack' } },
  { code: 'pack5', name: { ar: 'عبوة 5 أزواج', en: '5-pack' } },
  { code: 'giftBox', name: { ar: 'صندوق هدايا', en: 'Gift box' } },
]

export const sizes: LookupItem<SizeCode>[] = [
  { code: 'kidsS', name: { ar: 'أطفال S', en: 'Kids S' } },
  { code: 'kidsM', name: { ar: 'أطفال M', en: 'Kids M' } },
  { code: 'kidsL', name: { ar: 'أطفال L', en: 'Kids L' } },
  { code: 's', name: { ar: 'S', en: 'S' } },
  { code: 'm', name: { ar: 'M', en: 'M' } },
  { code: 'l', name: { ar: 'L', en: 'L' } },
  { code: 'xl', name: { ar: 'XL', en: 'XL' } },
]

/** ISO 3166-2:SA (there is no SA-13). mapName = Natural Earth admin-1 `name`, for the M4 map. */
export const regions: EncodedRegion[] = [
  { code: 'SA-01', name: { ar: 'منطقة الرياض', en: 'Riyadh' }, mapName: 'Ar Riyad' },
  { code: 'SA-02', name: { ar: 'منطقة مكة المكرمة', en: 'Makkah' }, mapName: 'Makkah' },
  { code: 'SA-03', name: { ar: 'منطقة المدينة المنورة', en: 'Madinah' }, mapName: 'Al Madinah' },
  { code: 'SA-04', name: { ar: 'المنطقة الشرقية', en: 'Eastern Province' }, mapName: 'Ash Sharqiyah' },
  { code: 'SA-05', name: { ar: 'منطقة القصيم', en: 'Qassim' }, mapName: 'Al Quassim' },
  { code: 'SA-06', name: { ar: 'منطقة حائل', en: 'Ha\'il' }, mapName: 'Ha\'il' },
  { code: 'SA-07', name: { ar: 'منطقة تبوك', en: 'Tabuk' }, mapName: 'Tabuk' },
  { code: 'SA-08', name: { ar: 'منطقة الحدود الشمالية', en: 'Northern Borders' }, mapName: 'Al Hudud ash Shamaliyah' },
  { code: 'SA-09', name: { ar: 'منطقة جازان', en: 'Jazan' }, mapName: 'Jizan' },
  { code: 'SA-10', name: { ar: 'منطقة نجران', en: 'Najran' }, mapName: 'Najran' },
  { code: 'SA-11', name: { ar: 'منطقة الباحة', en: 'Al Bahah' }, mapName: 'Al Bahah' },
  { code: 'SA-12', name: { ar: 'منطقة الجوف', en: 'Al Jawf' }, mapName: 'Al Jawf' },
  { code: 'SA-14', name: { ar: 'منطقة عسير', en: 'Asir' }, mapName: '`Asir' },
]

/** Cities with a rough weight of online orders (population × e-commerce adoption). */
export const cities: (EncodedCity & { weight: number })[] = [
  { code: 'riyadh', name: { ar: 'الرياض', en: 'Riyadh' }, regionCode: 'SA-01', weight: 29 },
  { code: 'al-kharj', name: { ar: 'الخرج', en: 'Al Kharj' }, regionCode: 'SA-01', weight: 1.6 },
  { code: 'jeddah', name: { ar: 'جدة', en: 'Jeddah' }, regionCode: 'SA-02', weight: 15 },
  { code: 'makkah', name: { ar: 'مكة المكرمة', en: 'Makkah' }, regionCode: 'SA-02', weight: 5.5 },
  { code: 'taif', name: { ar: 'الطائف', en: 'Taif' }, regionCode: 'SA-02', weight: 3 },
  { code: 'madinah', name: { ar: 'المدينة المنورة', en: 'Madinah' }, regionCode: 'SA-03', weight: 5 },
  { code: 'yanbu', name: { ar: 'ينبع', en: 'Yanbu' }, regionCode: 'SA-03', weight: 1.2 },
  { code: 'dammam', name: { ar: 'الدمام', en: 'Dammam' }, regionCode: 'SA-04', weight: 6 },
  { code: 'khobar', name: { ar: 'الخبر', en: 'Khobar' }, regionCode: 'SA-04', weight: 4.2 },
  { code: 'dhahran', name: { ar: 'الظهران', en: 'Dhahran' }, regionCode: 'SA-04', weight: 1.4 },
  { code: 'al-ahsa', name: { ar: 'الأحساء', en: 'Al Ahsa' }, regionCode: 'SA-04', weight: 3 },
  { code: 'jubail', name: { ar: 'الجبيل', en: 'Jubail' }, regionCode: 'SA-04', weight: 1.5 },
  { code: 'hafar-al-batin', name: { ar: 'حفر الباطن', en: 'Hafar Al Batin' }, regionCode: 'SA-04', weight: 1 },
  { code: 'buraidah', name: { ar: 'بريدة', en: 'Buraidah' }, regionCode: 'SA-05', weight: 2.8 },
  { code: 'unaizah', name: { ar: 'عنيزة', en: 'Unaizah' }, regionCode: 'SA-05', weight: 1 },
  { code: 'hail', name: { ar: 'حائل', en: 'Ha\'il' }, regionCode: 'SA-06', weight: 1.7 },
  { code: 'tabuk', name: { ar: 'تبوك', en: 'Tabuk' }, regionCode: 'SA-07', weight: 2 },
  { code: 'arar', name: { ar: 'عرعر', en: 'Arar' }, regionCode: 'SA-08', weight: 0.8 },
  { code: 'jazan', name: { ar: 'جازان', en: 'Jazan' }, regionCode: 'SA-09', weight: 1.9 },
  { code: 'najran', name: { ar: 'نجران', en: 'Najran' }, regionCode: 'SA-10', weight: 1.4 },
  { code: 'al-baha', name: { ar: 'الباحة', en: 'Al Baha' }, regionCode: 'SA-11', weight: 0.8 },
  { code: 'sakaka', name: { ar: 'سكاكا', en: 'Sakaka' }, regionCode: 'SA-12', weight: 0.8 },
  { code: 'abha', name: { ar: 'أبها', en: 'Abha' }, regionCode: 'SA-14', weight: 2.4 },
  { code: 'khamis-mushait', name: { ar: 'خميس مشيط', en: 'Khamis Mushait' }, regionCode: 'SA-14', weight: 2 },
]

export const warehouses: (WarehouseDto & { share: number })[] = [
  { id: 'RUH', name: { ar: 'مستودع الرياض', en: 'Riyadh warehouse' }, city: 'riyadh', share: 0.45 },
  { id: 'JED', name: { ar: 'مستودع جدة', en: 'Jeddah warehouse' }, city: 'jeddah', share: 0.33 },
  { id: 'DMM', name: { ar: 'مستودع الدمام', en: 'Dammam warehouse' }, city: 'dammam', share: 0.22 },
]

/** Carrier names are brand names, the same in both languages. */
export const carriers: Record<Channel, string[]> = {
  website: ['SMSA Express', 'Aramex', 'SPL'],
  salla: ['SMSA Express', 'Aramex', 'J&T Express'],
  noon: ['Noon Express'],
  amazon: ['Amazon Shipping'],
  social: ['SMSA Express', 'SPL'],
}

/** Demo staff. The first user of each role is the persona used by demo login (M5). */
export const users: Omit<UserDto, 'lastActiveAt'>[] = [
  { id: 'u-admin', name: 'نورة الحربي', email: 'noura@sharabat.example', roleId: 'admin', avatarUrl: null, status: 'active' },
  { id: 'u-manager', name: 'فيصل العتيبي', email: 'faisal@sharabat.example', roleId: 'storeManager', avatarUrl: null, status: 'active' },
  { id: 'u-marketing', name: 'Reem Al-Saud', email: 'reem@sharabat.example', roleId: 'marketing', avatarUrl: null, status: 'active' },
  { id: 'u-support', name: 'عبدالله الشهري', email: 'abdullah@sharabat.example', roleId: 'support', avatarUrl: null, status: 'active' },
  { id: 'u-05', name: 'سارة القحطاني', email: 'sara@sharabat.example', roleId: 'support', avatarUrl: null, status: 'active' },
  { id: 'u-06', name: 'Omar Haddad', email: 'omar@sharabat.example', roleId: 'storeManager', avatarUrl: null, status: 'active' },
  { id: 'u-07', name: 'لمى الدوسري', email: 'lama@sharabat.example', roleId: 'marketing', avatarUrl: null, status: 'invited' },
  { id: 'u-08', name: 'خالد الزهراني', email: 'khalid@sharabat.example', roleId: 'support', avatarUrl: null, status: 'active' },
  { id: 'u-09', name: 'Priya Nair', email: 'priya@sharabat.example', roleId: 'support', avatarUrl: null, status: 'disabled' },
  { id: 'u-10', name: 'هند المطيري', email: 'hind@sharabat.example', roleId: 'admin', avatarUrl: null, status: 'active' },
]
