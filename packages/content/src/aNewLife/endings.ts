import type { Condition, Ending, World } from "@rpg/engine";

const ended = (outcome: string): Condition[] => [{ ended: "ch1.the_last_sack", outcome }];

/** The chapter ends in one of these ways. The last sack decides which. */
export const ENDINGS: Ending[] = [
  {
    id: "church", when: ended("church"), titleTr: "Kapısı hiç kilitlenmeyen yer",
    textTr: "Perrin'i Rahip Martin'e götürdün. Kuşun iki yarısı bir araya geldi ve kanadında bir adres belirdi.",
    nextTr: "Rouen'da mavi bir kapı var. O yazıyı kim yazdıysa seni de tanıyor.",
    hintTr: "Kapısını hiç kilitlemeyen biriyle konuş.",
  },
  {
    id: "inn", when: ended("inn"), titleTr: "Misafirlerini saymayan kadın",
    textTr: "Perrin'i Jeanne'in hanına sakladın. Tüccar sordu, Jeanne güldü. Bu gece güvendesiniz.",
    nextTr: "Jeanne hiçbir iyiliği bedavaya yapmaz. Sabah hesabı ne olacak?",
    hintTr: "Gece için sıcak bir yer kirala.",
  },
  {
    id: "road", when: ended("road"), titleTr: "Çan susmuyor",
    textTr: "Perrin'in elini tutup ormana koştun. Artık bütün köy peşinizde.",
    nextTr: "Yolu bir çocuk biliyor, sen bilmiyorsun. Peki seni neden bu kadar iyi tanıyor?",
    hintTr: "Ormana koş.",
  },
  {
    id: "guards_yes", when: ended("guards_yes"), titleTr: "Kâğıt konuştu",
    textTr: "Muhafızlara kâğıttaki tuhaf satırı gösterdin. Tüccarı bağladılar, Perrin serbest.",
    nextTr: "Birisi Perrin için iki yüz gümüş ödeyecekti. Şimdi seni arıyor.",
    hintTr: "Elinde kanıt varken doğru kişilere git.",
  },
  {
    id: "guards_no", when: ended("guards_no"), titleTr: "Yanlış tarafta",
    textTr: "Kanıtın yoktu, İngilizcen vardı. Seni kilitlediler, araba da Perrin'le birlikte gitti.",
    nextTr: "Cebinde kuşun iki yarısı var. Yan hücreden biri sana adınla sesleniyor. Senin bile bilmediğin adınla.",
    hintTr: "Elinde kanıt yokken muhafızlara güven.",
  },
  {
    id: "delivered", when: ended("delivered"), titleTr: "Soru yok, gürültü yok",
    textTr: "Çuvalı kapattın ve paranı aldın. Perrin sana kendi yarım kuşunu bıraktı.",
    nextTr: "Tüccar senden memnun. Yarın yeni bir yük var ve bu defa liste senin elinde.",
    hintTr: "Tüccarın istediği adam ol.",
  },
  {
    id: "left", when: ended("left"), titleTr: "Karanlıkta tekerlek sesi",
    textTr: "Araba Perrin'le birlikte gitti. Cebinde artık kuşun iki yarısı da var.",
    nextTr: "Araba Rouen'a gidiyor. Bir günlük yol, bir gecelik fark.",
    hintTr: "Çocukla konuşup dur, nereye gideceğinizi hiç söyleme.",
  },
];

export const MARKS: World["marks"] = [
  { flag: "asked_about_sack", textTr: "Tüccar o çuvalı fark ettiğini biliyor." },
  { flag: "was_rude", textTr: "Kaba davrandın. Köyde haber çabuk yayılır." },
  { flag: "called_liar", textTr: "Tüccara yalancı dedin." },
  { flag: "knows_rumour", textTr: "Köyün neden sustuğunu öğreniyorsun. Pazarlıkta işe yarayabilir." },
  { flag: "knows_back_door", textTr: "Depoda kilidi kırık bir arka kapı olduğunu biliyorsun." },
  { flag: "church_safe", textTr: "Rahibin kapısı sana her zaman açık." },
  { flag: "bird_lead", textTr: "Rahip bu kuşu daha önce görmüş." },
  { flag: "has_room", textTr: "Handa bir odan var." },
  { flag: "knows_rolf", textTr: "Rolf'un zayıf noktası: Jeanne'in çorbası." },
  { flag: "knows_weakness", textTr: "Tüccar korkunca iki katını ödüyor." },
  { flag: "found_the_line", textTr: "Tuhaf satırı buldun. Bu kâğıt artık bir kanıt." },
  { flag: "letter_explained", textTr: "Rahip mektuptaki tuhaf satırı açıkladı. Bu kâğıt artık bir kanıt." },
  { flag: "confronted", textTr: "Tüccar artık sana güvenmiyor." },
  { flag: "gave_it_back", textTr: "Mektup artık sende değil." },
  { flag: "sold_it", textTr: "Mektup artık sende değil." },
  { flag: "way_out", textTr: "Kapı boş. Şimdi kaçabilirsiniz." },
];
