# Etkileşimli atlas: kullanım ve üretim

[Canlı atlas](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/) · [Proje özeti ve araştırma bulguları](../README.md)

Depo kökünde Python 3.11 veya daha yeni bir sürümle çalıştırın. Derleme, istatistiksel modeller için NumPy ve SciPy dahil sabitlenmiş Python bağımlılıklarını gerektirir.

```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -p test_site.py
python -m scripts.build_site
```

Üretilen `dist/index.html` doğrudan tarayıcıda açılır. Dosyanın adı ve konumu değişebilir. Kaynak bağlantılarını açmak dışında çevrimdışı çalışır. `site/index.html` derleme şablonudur.

## Araştırma

Açılış sayfasındaki birincil soru, 2023 depremlerinden sonra uzun dönemli PGA değeri yüksek illerin göç hızlarındaki değişimin diğer illerden farklılaşıp farklılaşmadığıdır. Alınan ve verilen göç için 2023 veya 2024–2025 dönemini seçin. Değişimler her ilin 2018–2022 hız ortalamasına göre hesaplanır; birim binde puandır. Haritada seçili PGA grubunun kapsamı, grup karşılaştırmalarında fark, noktasal %95 güven aralığı ve Holm-düzeltilmiş p değerleri gösterilir.

### Alternatif PGA grupları

- Ortalama PGA ≥ 0,20 g: 50 il / 31 il (birincil gösterim).
- PGA sıralamasının üst üçte biri: 27 il / 54 il.
- PGA sıralamasının üst çeyreği: 21 il / 60 il.

Duyarlılık kartlarında üç grup tanımı ortak ölçekte karşılaştırılır; sıralama eşitliğinde il kodu kullanılır. İller eşit ağırlıklıdır. Grup modellerinde 26 İBBS-2 bölgesinde CR2/Satterthwaite kullanılır, her grup için dört ve tüm gruplar için toplam 12 test ayrı Holm aileleri olarak raporlanır. Sürekli PGA regresyonunun dört testlik düzeltmesi ayrı tutulur. Eşikler keşifseldir, resmî deprem risk sınıfları veya ön-kayıtlı sınamalar değildir. Sonuçlar nedensel değildir. Üretim: [hazard_models.py](../scripts/hazard_models.py).

### Deprem bölgesi hariç duyarlılık

Ulusal sıralamayı değiştirmeden SBB grubundaki 11 il gözlemden çıkarılır. Kalan 70 ilde 0,20 g tanımında 42/28, üst üçte birde 23/47 ve üst çeyrekte 18/52 il vardır. Bu illerin hızlarından deprem bölgesiyle akışlar düşülmez. 23 İBBS-2 kümesinde CR2 ve Satterthwaite hesabı tekrarlanır. Holm düzeltmesi bu alt örneklemde ayrı yapılır. Yan yana gösterilen tahminler arasında anlamlılık testi yapılmaz.

### İstanbul vaka analizi

İstanbul'un il ortalaması PGA değeri, 81 il içindeki PGA sırası ve 2018–2025 yıllık göç hızları diğer 80 ilin eşit ağırlıklı ortalamasıyla karşılaştırılır. 2018–2022, 2023 ve 2024–2025 dönemlerinin yıllık ortalama hız ve sayıları ayrı tutulur. Gelen ve giden akışların karşı ilinin PGA ≥ 0,20 g olma payı dönem toplamlarından, en büyük üç bağlantı kişi/yıl olarak hesaplanır. Tek il üzerinden anlamlılık veya nedensellik iddiası kurulmaz. Üretim: [istanbul_case.py](../scripts/istanbul_case.py).

### Doğrudan etkilenen 11 il

İkinci araştırma sorusunun iki haritasında 2023'te verilen göç ve 2024–2025'te alınan göç hızlarının 2018–2022 il ortalamasına göre değişimi gösterilir. Sıralama 81 ilin her biri için hesaplanır; iki haritada 11 il vurgulanır. Kaydırarak veya dönem düğmelerini kullanarak yıllık eğilimleri inceleyin. İstatistiksel analizde yön ve dönem seçimleri, il haritası, kutu grafiği ve saçılım grafiğine birlikte uygulanır. İlleri harita, liste, açılır menü veya grafik noktaları üzerinden seçebilirsiniz. Regresyonlar ve güven aralıkları [analiz sonuçlarından](../data/analysis/) gelir.

## Keşfet

- **Harita.** Yıl ve il seçimi, yılları sırayla oynatma, göç hızları, il sıralamaları ve kişi sayıları. Sabit renk ölçekleri yıllar arası karşılaştırmayı kolaylaştırır. Haritaya dokunarak veya il adını arayarak seçim yapılır. Dar ekranlarda etiketler çakıştığında daha az il gösterilir. Yakınlaştırmak için harita düğmeleri kullanılabilir.
- **İl profili** aynı ekranda nüfus, giren ve çıkan kişi sayıları, net göç, il sıralamasındaki PGA, en büyük bağlantılar ve üç hızın dönem farklarını birleştirir. Yıl seçimi grafikten de yapılabilir.
- **Dönem farkı** haritasında her il için ikinci dönemin ortalama hızından birincininki çıkarılır. Alınan, verilen ve net hızlar için 2018–2022 ve 2024–2025 ortalamaları ile sekiz ayrı yıl seçilebilir. Renkler ±25 binde puanda doygunlaşır. CSV dosyası tam değerleri beş ondalıkla verir.
- **PGA akışları** her yönlü kaydı çıkış ve varış grubuna bir kez ekler. Şerit kalınlıkları yıllık ortalamayı, renkler çıkış grubunu gösterir. Tablodaki payın paydası o dönemde ilgili çıkış grubundan göç edenlerin toplamıdır. Referans payı da 2018–2022 toplamlarından hesaplanır.
- **Göç akışları.** Seçilen il ve yıl için varsayılan çift yönlü görünümde en büyük üç gelen ve üç giden akış gösterilir; Gelenler/Gidenler seçenekleri ilgili yöndeki ilk sekizi açar. **Tüm iller** seçeneği seçili yöndeki bütün pozitif bağlantıları (en çok 80; çift yönlü en çok 160) çizer. Sıralama, il renkleri ve uç nokta etiketleri yalnızca öne çıkan bağlantıları vurgular. Aynı il iki sıralamadaysa çift renkli desen kullanılır; bu desen bir oran değildir. Oklar yönü, ortak karekök kalınlık ölçeği kişi sayısını ve yön içindeki ton göreli büyüklüğü gösterir. Her bağlantıda eşit aralıklı hareketli oklar bulunur; yoğun görünümde aralıklar daha geniştir. Hareket kapatılabilir ve cihazın azaltılmış hareket tercihi gözetilir. Haritadan bir bağlantıyı seçerek iki yönün yıllık sayılarını inceleyin; karşı il menüsü haritadaki sıralamayı değiştirmeden bütün 80 ili karşılaştırır. Yıl değiştiğinde görünüm dışı kalan eski bağlantı çizilmez. Çizgiler seyahat güzergâhı değildir. CSV dışa aktarımı sıfırları da korur: tek yön 80, çift yön 160 veya üst menüde tüm 51.840 yönlü kayıt.
- **Karşılaştır.** İki yıl aynı renk ölçeğinde haritalanır. İki ilin sekiz yıllık serisi ve seçili yıllar arasındaki değişimi birlikte gösterilir.
- **Isı haritası.** 81 il ve sekiz yıl tek tabloda gösterilir. Yıl başlıklarıyla sıralama yapabilirsiniz. Küçük ekranlarda tüm yılları görebilmeniz için hücre değerleri başlangıçta gizlenir. Hücreye dokunun veya “Değerleri yaz” seçeneğini açın.
- **Sıralama.** Hız, sıralama yönü ve yıl seçilebilir. Animasyon kullanıcı başlattığında oynar. Çubuk ölçeği oynatma boyunca sabittir.
- **Veri tablosu.** Yıl, il grubu ve ad filtreleri, sütun sıralama ve CSV indirme. Üst menüden tüm panel veya tek bir yıl indirilebilir. Filtreli dışa aktarım için tablodaki indirme düğmesini kullanın. CSV dosyaları UTF-8 BOM, noktalı virgül alan ayracı ve ondalık virgül kullanır. İl kodlarını metin olarak içe aktarın.

## Paylaşım, görseller ve sunum

Üst çubuktaki **Paylaş ve sun** simgesini kullanın. Kopyalanan bağlantı, açık görünümün il, yıl, yön, dönem ve filtre seçimlerini adresin `#` işaretinden sonraki kısmında taşır. Örneğin `#akis?il=33&yil=2022&yon=out` Mersin’in 2022 çıkışlarını açar. Arama kutusundaki metin de bağlantıya eklenebilir. Çevrimdışı dosyadan oluşturulan bağlantı GitHub Pages adresini kullanır. Tema, kaydırma konumu ve serbest yakınlaştırma paylaşılmaz.

Görsel listesi açık ekrandaki harita ve grafiklere göre değişir. SVG düzenlenebilir vektör katmanlarını korur. Sürekli PGA yüzeyi, üzerinde vektör sınırları bulunan gömülü piksellerden oluşur. PNG dışa aktarımı tarayıcıda yapılır. Kaynaklar ve rapor başlığı görsele eklenir. Tabloları CSV olarak indirebilirsiniz.

**Sunum modunu aç** menüleri gizler. Tam ekran desteklenmese de sade görünüm korunur. Esc tuşu veya **Sunumu bitir** düğmesiyle çıkabilirsiniz.

## PGA haritası

Üst menüden **PGA haritası** seçeneğini açın. Doğrudan erişim için dosya adresinin sonuna `#pga` ekleyebilirsiniz. PGA alanı kendi il ve harita katmanı seçimini korur. PGA sıralaması ve veri tablosu ayrı alt sekmelerdir (`#pga-siralama`, `#pga-veri`). Sıralamadan il seçildiğinde PGA haritasına dönülür; göç göstergelerine geçilmez. Harita beyazdan koyu kırmızıya aynı 0–0,8 g ölçeğini kullanır. Yıl, nüfus ve yerleşim katmanı renkleri belirlemez.

- **İl ortalaması** görünümünde il içindeki özgün model noktaları eşit ağırlık taşır. İl özetinde en düşük ve en yüksek değer, nokta sayısı ve N paydalı standart sapma yer alır. Dağılım grafiğinde her çubuk 0,02 g genişliğinde bir aralığa düşen nokta sayısını gösterir. En yüksek çubuk grafiğin yüksekliğini belirler. Kesikli çizgi ortalamayı, koyu işaret seçilen konumu gösterir.
- **Model ızgarası** görünümünde hücreye dokunarak merkezinin özgün değerini ve koordinatını okuyun. Kıyıda veya il sınırında bu merkez seçtiğiniz ilin dışında kalabilir.
- **Sürekli yüzey** görünümünde dilediğiniz konuma dokunun. Hesaplama, 0,1° aralıklı komşu model noktalarını enlem ve boylama göre ağırlıklandırır. Tam ortada dört komşunun basit ortalamasını verir. Bir ızgara çizgisinde iki komşu yeterlidir. Özgün noktalarda model değeri korunur. Gerekli bir komşu eksikse yüzey gri görünür ve tahmin verilmez.

Bir il seçip harita üzerinde tekerleği ileri çevirin. **İl görünümü**, **+** veya çift dokunma da seçili ili öne getirir. İlçe listesinden bir ilçeye yakınlaşın. Haritayı sürükleyerek gezin. İl ölçeğine kadar uzaklaştığınızda bir geri adım daha Türkiye görünümüne döner. **Türkiye** düğmesi her ölçekte geri döner. Animasyonlar cihazın azaltılmış hareket tercihine uyar.

İlçeler, yerleşim taraması ve model noktaları bağımsız açılıp kapanabilir. **Model noktaları** açıkken bir noktaya dokunarak özgün değeri okuyun. Konum kartı, model değerini veya enterpolasyon sonucunu WGS84 koordinatıyla birlikte gösterir. Enterpolasyon yeni bir gözlem sağlamaz. Bu değerlerden parselin zemin davranışı veya binanın güvenliği belirlenemez. [Katmanların türetilmesi ve sınırları](../data/sources.md#ilçeler-ve-yerleşim-alanları)

### İsteğe bağlı doğrulama

Standart site üretimi için depodaki iki sıkıştırılmış katman yeterlidir. Aşağıdaki ilk komut, siteyi ürettikten sonra Node.js üzerinde ek paket kurmadan koordinat dönüşümlerini, 10.680 model noktasını ve ara değerleri kontrol eder. Sonraki komutlar yalnızca ilçe ve yerleşim geometrilerini kaynaklardan yeniden doğrulamak içindir. Bunun için sistemde GDAL komutları (`gdalbuildvrt`, `gdalwarp`, `gdal_translate`, denenen sürüm 3.10.3) bulunmalıdır.

```bash
node tests/test_pga.cjs
python -m pip install -r requirements-geo.txt
python -m scripts.build_detail --download --check
```

Varsayılan önbellek `.cache/detail` dizinidir. Kaynaklar indirildikten sonra `--download` seçeneğini kaldırarak çevrimdışı doğrulayabilirsiniz. `--check` seçeneğini kaldırmak, `data/interim` altındaki iki dosyayı yeniden yazar. Kaynak veya geometri değişikliği planlandıysa farkları inceleyip `scripts/build_site.py` içindeki açılmış JSON özetlerini güncelleyin. Sıkıştırma farkları doğrulamayı etkilemez.

## Üretim ve yayın ayrımı

[Üretim betiği](../scripts/build_site.py) yalnızca gerekli il alanlarını, yayınlanacak istatistikleri, çizim geometrisini ve model hücrelerini pakete alır. Harita koordinatları önceden projekte edilmiş TÜİK il altlığından gelir. Değişikliklerden sonra [analizleri](../README.md#veriyi-yeniden-üretme) yeniden üretip siteyi tekrar oluşturun.

[GitHub Actions](../.github/workflows/pages.yml) her `main` güncellemesinde ve elle başlatıldığında Python paket ve model testlerini, tüm Node.js kontrollerini ve gerçek Chrome üzerinde [tarayıcı testlerini](../tests/browser.cjs) çalıştırır. 1440×960 ve 390×844 boyutlarında çevrimdışı gezinme, Mersin–Gaziantep yıl geçişi, paylaşım, sunum, PGA katmanları ve görsel indirme sınanır. Dönem haritasının görüntüsü dönem değişiminde farklılaşmalı ve bağlantıdan dönüldüğünde aynı piksellere dönmelidir.

Tarayıcı kontrollerini yerelde Chrome ve Node.js ile çalıştırmak için depo kökünde şu iki komutu kullanın. Alternatif bir Chromium çalıştırılabilir dosyası için `CHROME_PATH` tanımlayabilirsiniz.

```bash
npm install --no-save --no-package-lock --ignore-scripts playwright-core@1.56.1
node tests/browser.cjs dist/index.html
```

Tarayıcı testleri için kullanılan paket atlasın içine eklenmez. Yalnızca doğrulanmış tek HTML dosyası GitHub Pages’e yüklenir. Bu dosyaya gömülen veriler ziyaretçiler tarafından okunabilir.

[Canlı yayın](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/) · [İş akışı çalışmaları](https://github.com/Dalyusufcan/Turkiye-internal-migration-atlas/actions/workflows/pages.yml)

## Yerel bağımlılıklar

- [D3 7.9.0](https://www.npmjs.com/package/d3/v/7.9.0) dağıtımı, [ISC lisansı](vendor/d3.LICENSE)
- [Inter Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.2), Latin ve Latin Extended WOFF2, [SIL OFL 1.1](vendor/inter.LICENSE)
- [Source Serif 4 Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/source-serif-4/v/5.3.2), Latin ve Latin Extended WOFF2, normal ve italik, [SIL OFL 1.1](vendor/source-serif.LICENSE)

[Bileşen listesi](vendor/manifest.json) sürümleri, lisansları ve paketlenen dosyaların SHA-256 özetlerini içerir. Source Serif lisans dosyasında pakete ek olarak Adobe telif satırı bulunur. Üretim sırasında doğrulanan baytlar HTML içine gömülür. İçerik Güvenliği Politikası (CSP) yalnızca üretilen altı betiğin özetlerine izin verir. Bağımlılıklar kurulduktan sonra derleme ve kullanım sırasında CDN, harita sunucusu veya harici API gerekmez. Favicon, başlıktaki SVG logo ile aynı geometriyi kullanan gömülü bir veri URI’sidir.

Analiz ve coğrafya kurulum dosyalarında doğrudan ve dolaylı Python bağımlılıkları sürüm ve wheel özetleriyle sabitlenmiştir. Uyumlu bir wheel olmayan platformlarda kurulum durur. Etkin Pages iş akışındaki eylemler tam Git commit kimlikleriyle belirtilmiştir. Güncellerken sürümü ve özeti birlikte inceleyin. Bu kontrollerin güven dayanağı, depodaki kaynak ve özetlerin denetlenmesidir.

Tüm lisanslar üretilen dosyanın yöntem bölümünde bulunur. [Veri kaynakları ve atıflar](../data/sources.md)

## İstatistik laboratuvarı

Üst menüden **Laboratuvar** sayfasını açın.

- Dayanıklılık: 3 gösterge × 4 referans × 4 dönem × 3 örneklem × 2 ağırlık
  = 288 yapılandırma. Eşit ağırlıklı tahminlerde önceki analizle aynı CR2
  ve Satterthwaite yaklaşımıyla %90, %95 ve %99 güven aralığı; nüfus
  ağırlıklı sonuçlarda yalnızca betimsel tahmin (2022 sabit ağırlıkları).
  Tek İBBS-2 bölgesini çıkarma aralığı bir güven aralığı değildir.
- Normalleşme: il bazında referansa göre yıllık göç hızı farkı, 2023 ve
  2025 mutlak sapmalarının karşılaştırması; bireysel geri dönüş ölçülmez.
- Anomali: referans yıllarının örneklem standart sapmasına göre z-skoru;
  ±3 sabit renk ölçeği, gerçek değerler ayrıca görünür. Tek yıl veya
  sıfır standart sapması için z-skoru üretilmez.
- Akış payları: yönlü göç sayılarının dönem içi toplamlarından paylar,
  yıllıklaştırılmış kişi sayısı ve yüzde puan değişimi, 80 bağlantı.
  Dönem büyüklükleri farklı olduğundan ham dönem toplamı doğrudan
  karşılaştırılmaz.

Her görünümde seçili analiz CSV olarak indirilebilir. Alternatifler
keşifseldir; çoklu karşılaştırma düzeltmesi uygulanmaz. Laboratuvarın alternatif hesapları ana araştırmadaki Holm-düzeltilmiş sınamalardan ayrı tutulur. Sonuçlar nedensel değildir.

## Testler

Depo kökünde, siteyi ürettikten sonra:

```bash
python -m unittest discover -s tests -v
node tests/test_pga.cjs dist/index.html
node tests/test_lab.cjs dist/index.html
node tests/test_research.cjs dist/index.html
node tests/test_v5.cjs dist/index.html
```

Son iki JavaScript testi araştırma seçimlerini, İstanbul vaka analizini, PGA gezinmesini, sıralama düzenini, göç akışı kapsamını, yıl değişiminde seçili bağlantının geçerliliğini ve ok animasyonunun tanımlarını kontrol eder. Bunlar yerelde çalıştırılabilir; etkin Pages iş akışı şu anda yukarıda belirtilen site/PGA/laboratuvar kontrollerini çalıştırır. DOM taklitleri canlı tarayıcıdaki görsel ve performans testinin yerine geçmez.
