// Curated name and address parts as [Arabic, Latin] pairs, so a customer who types their name in
// Arabic also types their address in Arabic, and their e-mail can use the Latin spelling.
export type Pair = readonly [string, string]

export const maleFirst: Pair[] = [
  ['محمد', 'Mohammed'], ['عبدالله', 'Abdullah'], ['فهد', 'Fahad'], ['خالد', 'Khalid'], ['سعود', 'Saud'],
  ['فيصل', 'Faisal'], ['سلطان', 'Sultan'], ['عبدالرحمن', 'Abdulrahman'], ['تركي', 'Turki'], ['ناصر', 'Nasser'],
  ['عمر', 'Omar'], ['يوسف', 'Yousef'], ['أحمد', 'Ahmed'], ['بندر', 'Bandar'], ['ماجد', 'Majed'],
  ['نايف', 'Naif'], ['سلمان', 'Salman'], ['راكان', 'Rakan'], ['مشاري', 'Mishari'], ['عبدالعزيز', 'Abdulaziz'],
  ['حمد', 'Hamad'], ['ياسر', 'Yasser'], ['زياد', 'Ziyad'], ['إبراهيم', 'Ibrahim'], ['علي', 'Ali'],
  ['حسن', 'Hassan'], ['مازن', 'Mazen'], ['وليد', 'Waleed'], ['طلال', 'Talal'], ['بدر', 'Badr'],
]

export const femaleFirst: Pair[] = [
  ['نورة', 'Noura'], ['سارة', 'Sara'], ['ريم', 'Reem'], ['لمى', 'Lama'], ['هيفاء', 'Haifa'],
  ['منيرة', 'Munira'], ['العنود', 'Alanoud'], ['جود', 'Joud'], ['رغد', 'Raghad'], ['شهد', 'Shahad'],
  ['دانة', 'Dana'], ['ليان', 'Layan'], ['مها', 'Maha'], ['أمل', 'Amal'], ['هند', 'Hind'],
  ['غادة', 'Ghada'], ['نوف', 'Nouf'], ['لينا', 'Lina'], ['فاطمة', 'Fatimah'], ['عبير', 'Abeer'],
  ['رهف', 'Rahaf'], ['أريج', 'Areej'], ['مريم', 'Maryam'], ['وعد', 'Waad'], ['جواهر', 'Jawaher'],
  ['بشاير', 'Bashayer'], ['ديما', 'Dima'], ['لطيفة', 'Latifa'], ['تهاني', 'Tahani'], ['سلمى', 'Salma'],
]

export const families: Pair[] = [
  ['القحطاني', 'Al-Qahtani'], ['العتيبي', 'Al-Otaibi'], ['الشهري', 'Al-Shehri'], ['الغامدي', 'Al-Ghamdi'],
  ['الزهراني', 'Al-Zahrani'], ['الدوسري', 'Al-Dosari'], ['المطيري', 'Al-Mutairi'], ['الحربي', 'Al-Harbi'],
  ['العنزي', 'Al-Anazi'], ['الشمري', 'Al-Shammari'], ['السبيعي', 'Al-Subaie'], ['المالكي', 'Al-Maliki'],
  ['العمري', 'Al-Omari'], ['الجهني', 'Al-Juhani'], ['السهلي', 'Al-Sahli'], ['البقمي', 'Al-Buqami'],
  ['الرشيدي', 'Al-Rashidi'], ['القرني', 'Al-Qarni'], ['الأحمدي', 'Al-Ahmadi'], ['الخالدي', 'Al-Khalidi'],
  ['التميمي', 'Al-Tamimi'], ['الفيفي', 'Al-Faifi'], ['اليامي', 'Al-Yami'], ['العسيري', 'Al-Asiri'],
  ['البلوي', 'Al-Balawi'], ['الحارثي', 'Al-Harthi'], ['السلمي', 'Al-Sulami'], ['العمودي', 'Al-Amoudi'],
  ['الصالح', 'Al-Saleh'], ['النعيمي', 'Al-Nuaimi'], ['باوزير', 'Bawazir'], ['الشريف', 'Al-Sharif'],
]

/** Residents from other countries usually type their name in Latin script. */
export const expatFirst = ['Rahul', 'Arjun', 'Maria', 'Joy', 'Ana', 'Kareem', 'Mostafa', 'Bilal', 'Usman', 'Jose', 'Grace', 'Mark', 'Sanjay', 'Ayesha', 'Hana', 'Tariq']
export const expatLast = ['Menon', 'Pillai', 'Santos', 'Reyes', 'Cruz', 'Mahmoud', 'Farouk', 'Qureshi', 'Siddiqui', 'Fernandes', 'Thomas', 'Garcia', 'Sharma', 'Mathew', 'Haddad', 'Nasser']

export const districts: Pair[] = [
  ['العليا', 'Al Olaya'], ['الملقا', 'Al Malqa'], ['النخيل', 'An Nakheel'], ['الروضة', 'Ar Rawdah'],
  ['الحمراء', 'Al Hamra'], ['الصفا', 'As Safa'], ['العزيزية', 'Al Aziziyah'], ['الفيصلية', 'Al Faisaliyah'],
  ['الشاطئ', 'Ash Shati'], ['النزهة', 'An Nuzhah'], ['الربوة', 'Ar Rabwah'], ['السلامة', 'As Salamah'],
  ['الياسمين', 'Al Yasmin'], ['المروج', 'Al Muruj'], ['الخالدية', 'Al Khalidiyah'], ['الريان', 'Ar Rayyan'],
  ['الشفا', 'Ash Shifa'], ['الواحة', 'Al Wahah'], ['المحمدية', 'Al Muhammadiyah'], ['الزهراء', 'Az Zahra'],
]

export const streets: Pair[] = [
  ['شارع الأمير سلطان', 'Prince Sultan St'], ['طريق الملك فهد', 'King Fahd Rd'], ['شارع التحلية', 'Tahlia St'],
  ['طريق الملك عبدالعزيز', 'King Abdulaziz Rd'], ['شارع الأمير محمد بن عبدالعزيز', 'Prince Mohammed bin Abdulaziz St'],
  ['شارع الستين', 'Al Sitteen St'], ['طريق العروبة', 'Al Urubah Rd'], ['شارع الأمير ماجد', 'Prince Majed St'],
  ['شارع فلسطين', 'Palestine St'], ['الطريق الدائري', 'Ring Rd'], ['شارع عثمان بن عفان', 'Othman Bin Affan St'],
  ['طريق أبو بكر الصديق', 'Abu Bakr As Siddiq Rd'],
]
