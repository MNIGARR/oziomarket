---
name: marka-sekilleri
description: public/images/{marka} qovluğundakı şəkilləri saytda həmin restoranın və ya mağazanın menyusuna yerləşdirir, köhnə məhsulları və şəkilləri, sonda isə mənbə qovluğunu silir. İstifadəçi "public/images/... de olan mehsullari sayta yerlesdir ve evvelkileri sil", "/images/... qovlugunda olan sekilleri uygun yerlesdir" kimi yazanda (diakritikasız da ola bilər) və ya yeni məkanın şəkillərini qovluğa qoyduğunu deyəndə işlət.
argument-hint: "[public/images içindəki qovluğun adı]"
---

# Marka şəkillərini sayta yerləşdirmək

İstifadəçi markanın şəkillərini `public/images/{qovluq}/` içinə qoyur, adları belədir: `11_Zinger_Burger.jpeg`. Nəticədə məkanın səhifəsi (`/mekan/{id}`) tam bu şəkillərlə işləməlidir. Sual vermədən başla, aşağıdakı qərarlar artıq verilib.

## İstifadəçi nəyi nəzərdə tutur

- **"Yerləşdir":** hər şəkil bir məhsul, variant, üz şəkli və ya loqodur. Markanın menyusu bu məhsullarla yenidən yazılır.
- **"Əvvəlkiləri sil":** həmin markanın köhnə menyusu, üz şəkli, loqosu və artıq heç bir məkanda görünməyən köhnə məhsul şəkilləri. Başqa məkanın istifadə etdiyi şəkil qalır.
- **Marka saytda yoxdursa:** yeni məkan kimi əlavə et. Silinəsi köhnə heç nə yoxdur. Başqa məkanı "əvvəlki" sayıb silmə, oxşarı varsa, axırda soruş.
- **Mənbə qovluğu:** məhsullar sayta yerləşəndən sonra `public/images/{qovluq}` silinir. Bunu istifadəçidən heç vaxt soruşma (addım 8). İstifadəçi başqa qovluğun da adını çəkibsə, onu da eyni qayda ilə sil. Adı çəkilməyən başqa qovluğa toxunma.

## Addımlar

Skriptlər bu qovluqdadır və layihənin kökündən işə salınır. `$TMP` əvəzinə sessiyanın müvəqqəti qovluğunu yaz.

1. **Faylları təzədən oxu.** `lib/menus.ts`, `lib/venues.ts` sessiyadan kənar da dəyişir, yaddaşa güvənmə. Markanın indiki menyusunu və `lib/venues.ts`-dəki sətrini tap, id ilə bütün layihədə axtarış et.
2. **Şəkillərə bax.**
   `node .claude/skills/marka-sekilleri/bax.mjs public/images/{qovluq} $TMP/cedvel.png`
   Ölçüləri və eyni faylları yazır, hamısını bir şəkildə göstərir. `cedvel.png`-ni Read ilə aç. Yazılı bannerləri (kombo, endirim) ayrıca böyüt: `... $TMP/b.png 16,17,18`.
3. **Menyunu qur** (qaydalar aşağıda).
4. **Xəritə yaz və şəkilləri çevir.** `$TMP/xerite.json`:
   ```json
   { "id": "kfc", "src": "public/images/kfc", "cover": 2, "logo": 3,
     "items": { "zinger": 11, "qanad": [78, 10, 6], "boks-miks": { "n": 34, "fit": "ag" }, "burger-kombo": { "n": 31, "left": 18 } } }
   ```
   `node .claude/skills/marka-sekilleri/yerlesdir.mjs $TMP/xerite.json $TMP/hazir.png`
   Rəqəm faylın əvvəlindəki nömrədir. Siyahı variantlardır: birincisi `{açar}.webp`, sonrakılar `{açar}-2.webp`, `{açar}-3.webp`. İstifadə olunmayan nömrələri yazır: hər birinin səbəbi olmalıdır.
   `hazir.png`-yə bax. Kəsilmiş və ya zolaqlı şəkli `fit`, `left`, `top` ilə düzəlt:
   - standart: məhsulun ətrafından 4:3 kəsir
   - `"ag"`: ağ fonlu şəkil bütöv sığır (hündür qutu, enli dəst)
   - `"fon"`: foto və ya yazılı banner bütöv sığır, kənarı bulanıq fondur. Ağa keçən və ya taxta fonlu şəkildə zolaq görünür, orada işlətmə.
5. **Faylları dəyiş.**
   - `lib/menus.ts`: markanın bölməsi. Yalnız onu əvəz et, qalanına toxunma.
   - `lib/venues.ts`: sətrə `photos: true` əlavə et, qısa təsviri yeni menyuya uyğunlaşdır.
   - `sizeOf("{id}")` köməkçisini başqa markaların yanında elan et.
6. **Yoxla və köhnələri sil.**
   `node .claude/skills/marka-sekilleri/yoxla.mjs {id}`
   Şəkli olmayan məhsulu, artıq şəkli və heç yerdə görünməyən köhnə şəkilləri yazır. Köhnələrdən yalnız bu markanın əvvəlki menyusunda olanları `public/foods/`-dan və `lib/photos.json`-dan sil. Silməzdən əvvəl açarı `lib app components`-də axtar.
7. **Brauzerdə yoxla.** `npx tsc --noEmit -p .`, sonra `/mekan/{id}`, `/restoranlar` və ya `/marketplace`, `/sekiller`. İstifadəçinin serveri adətən 3000-dədir, ondan istifadə et və onu dayandırma. Yoxdursa, 3111 portunda özün aç və sonda dayandır. Səhifənin ekran şəklini çək və bax: `chrome.exe --headless=new --user-data-dir=$TMP/prof --window-size=1300,2900 --virtual-time-budget=8000 --screenshot=...`. Yeni məkanın səhifəsi ilk dəfə 404 verə bilər, bir də yoxla.
8. **Mənbə qovluğunu sil.** Yalnız 6 və 7-ci addımlar problemsiz bitəndən sonra, çünki qovluq adətən git-də yoxdur və geri qaytarmaq olmur.
   - Əvvəl içinə bax (`ls -A`). Hər fayl ya sayta yerləşib, ya da yerləşməməsinin səbəbi məlumdur (eyni fayl, başqa xidmətin loqosu).
   - Markanın şəkillərindən başqa fayl, alt qovluq və ya səbəbsiz qalan şəkil varsa, yalnız onu saxla, qalanını sil və nəyin niyə qaldığını hesabatda yaz. Soruşma.
   - `public/images/{qovluq}` ünvanını `lib app components`-də axtar: istifadə olunursa, silmə.
   - Yalnız həmin qovluğu sil: `rm -r public/images/{qovluq}`. `public/images`-in özündə ana səhifənin şəkilləri var (`banner.webp`, `hero-*`, `card-*`), onlara toxunma.
   - Sonra `yoxla.mjs {id}`-ni bir də işə sal.

## Menyu qaydaları

- **Sətir:** `["açar", "Ad", "vahid", qiymət, "Təsvir.", { groups, was, image }]`. Açar kiçik latın hərfləri və defis. Şəkil `/foods/{id}/{açar}.webp`-dən özü götürülür.
- **Variantlar bir kartda:** eyni məhsulun ölçüsü, sayı, çörəyi, acılısı, nəfər sayı ayrı kart olmur, seçim olur. Hər variantın öz şəkli varsa `sizeOf("{id}")(açar, "Ölçü", [["15 sm", 0], ["30 sm", 5]])`, şəkil eynidirsə `group("dad", "Dad", "biri", [...])`. Rəqəm birinci varianta əlavə olunan qiymətdir. Məhsulun qiyməti və vahidi birinci variantındır.
- **Seçim adında vergül olmasın,** kartda siyahı vergüllə yazılır: "M + fri və sous".
- **Eyni fayl iki fərqli məhsuldursa,** ikisi də qalır, ikincisinə `image` ilə birincinin şəkli verilir. Eyni məhsul iki dəfədirsə, biri qalır.
- **Bölmələr:** əvvəl kombo və əsas məhsullar, sonra yanında, sous, desert, içki.
- **Mətn Azərbaycan dilində, təmiz və qısa:** fayl adındakı səhvləri və emojiləri düzəlt, ® və ™ yazma. Markanın öz adları qalır (Zinger, Chillata). Müraciət "siz". Başqa markalarda eyni məhsul necə yazılıbsa, elə yaz (Kapuçino, Kartof fri, Pepperoni).
- **Tərkibi uydurma:** təsvirə yalnız addan və şəkildən görünəni yaz. Ətin növünə, "halal", "ətsiz", allergen kimi şeylərə əmin deyilsənsə, yazma.
- **Qiymət:** şəkildə yazılıbsa, onu götür (köhnə qiymət oxunursa, `was`). Yoxdursa, oxşar markalara uyğun nümunə qiymət yaz və bunu istifadəçiyə de. Endirim uydurma.
- **Başqa çatdırılma xidməti (Wolt, Bolt):** adını yazma ("Wolt Menyu" → "Endirimli menyu"), təkcə loqosu olan şəkli qoyma, bannerdəki loqosunu kəs və ya ört.
- **Üz şəkli və loqo:** adətən 01–03 nömrəli böyük şəkillərdir (adında filialın adı olur). Loqo yoxdursa, uydurma: məkana `logo` yazma və istifadəçidən istə.
- **Yeni məkan:** `lib/venues.ts`-də oxşar məkanın yanına, `{ photos: true, isNew: true }` ilə. Reytinq, vaxt və çatdırılma şərtləri nümunədir, bunu da de.

## Hesabat

Azərbaycan dilində, qısa: neçə məhsulun yerinə neçəsi gəldi, nə yerləşdi, nə silindi, nə saxlandı və niyə. Sonra diqqət yetirməli olduğu məqamlar: nümunə qiymətlər, buraxılan və ya eyni olan şəkillər, çatışmayan nömrələr, kiçik ölçülü şəkillər. Yoxlamadığın şeyi yoxlanmış kimi yazma. Mənbə qovluğunun silindiyini yaz. Tam silinməyibsə, nəyin niyə qaldığını de, sual vermə.
