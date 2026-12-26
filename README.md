# English Learning RPG

İngilizceyi oyunun içine saklayan, yapay zekâ destekli bir görsel roman. Şu an **Faz 1** aşamasında: motor, sunucu ve "A New Life" hikâyesinin ilk bölümü. Köyde gezilen yerler, konuşulanlar ve pazarlık bölümü değiştirir, bölümün yedi ayrı sonu vardır.

## Nasıl çalışıyor

Oyuncunun her cevabı üç adımdan geçer:

1. **interpret**: ucuz model cevabın ne anlama geldiğini ve İngilizcesini okur.
2. **resolve**: telefondaki kurallar sonucu belirler. Para, ilişki ve bilgi yalnızca burada değişir.
3. **narrate**: güçlü model bu sonucu sahne olarak yazar. Metin denetimden geçmezse bir kez daha istenir, yine olmazsa elle yazılmış metin gösterilir.

Sunucu bağlı değilken oyun hazır metinlerle oynanır.

| Klasör | İçinde ne var |
| --- | --- |
| `packages/contracts` | Uygulama ile sunucu arasındaki Zod şemaları |
| `packages/engine` | Kurallar, sahne seçici, oturum akışı, SQLite kaydı |
| `packages/content` | Hikâye kartları, karakterler, hazır metinler |
| `apps/mobile` | Expo (React Native) uygulaması. Mekân ve karakter çizimleri `src/art` içindedir |
| `apps/proxy` | Model anahtarını saklayan Cloudflare Worker |

## Telefonda çalıştırma

Node 22.19 veya üstü gerekir.

```bash
npm install
npm run mobile
```

Telefona SDK 58 ile uyumlu Expo Go'yu [expo.dev/go](https://expo.dev/go) adresinden kur, bilgisayarla aynı Wi-Fi'ya bağlan ve terminaldeki QR kodunu okut.

Bilgisayardan bağımsız bir APK için (Expo hesabı ister):

```bash
cd apps/mobile
npx eas-cli@latest build -p android --profile preview
```

Android bir güncellemeyi yalnızca aynı anahtarla imzalanmışsa kurar. Bütün APK'lar bu yüzden tek anahtarla, depo dışında saklanan `english-rpg.keystore` ile imzalanır. EAS kullanacaksan ilk derlemeden önce `npx eas-cli@latest credentials -p android` ile bu dosyayı yükle. EAS'in kendi anahtarını üretmesine izin verirsen eski uygulamayı kaldırman gerekir ve kayıtların silinir.

## Yapay zekâ sunucusunu kurma

Cloudflare hesabı ve Anthropic API anahtarı gerekir. Anahtar yalnızca Cloudflare'de durur, uygulamaya hiç girmez.

```bash
cd apps/proxy
npx wrangler login
npx wrangler d1 create rpg-proxy        # çıkan id'yi wrangler.jsonc içine yaz
npm run migrate:remote
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put PAIRING_CODE    # en az 20 rastgele karakter
npx wrangler secret put TOKEN_SECRET    # en az 32 rastgele karakter
npm run deploy
```

Uygulamayı her güncellediğinde `npm run deploy` komutunu yeniden çalıştır. Eski sunucu yeni karakterleri tanımaz ve o sahneler hazır metinle oynanır.

Sonra uygulamada **Ayarlar > Gelişmiş: yapay zekâ sunucusu** bölümüne Worker adresini ve `PAIRING_CODE` değerini yaz.

Harcama sınırı `wrangler.jsonc` içindedir: varsayılan günde 2, ayda 40 dolar. Sınır dolunca sunucu yeni çağrı yapmaz. `TOKEN_VERSION` değerini artırıp yeniden yayınlamak bütün telefonların bağlantısını keser. Anthropic panelinden de bir harcama sınırı koy.

Yerelde denemek için `.dev.vars.example` dosyasını `.dev.vars` olarak kopyala, sonra `npm run migrate:local` ve `npm run dev` çalıştır.

## Kayıtlar

Hikâye, kelime defteri ve cevaplar telefonda durur. İki istisna var. Ayarlardan bir yapay zekâ sunucusu bağlarsan yazdığın cevaplar okunmak için kendi Worker'ına ve oradan modele gider. Android yedeklemesi de açıktır (`allowBackup`), bu yüzden kayıt Google yedeğine girer ve telefon değişince oradan geri gelir. Sunucu bağlantısı şifreli durur ve yeni telefonda yeniden kurulur.

## Denetimler

```bash
npm test            # birim testleri
npm run typecheck
npm run simulate    # 1.000 rastgele oyun
```
