# Etkileşimli atlas

Depo kökünde Python 3.11 veya daha yeni bir sürümle çalıştırın. Site üretimi standart kütüphaneyi kullanır.

```bash
python -m unittest discover -s tests -p test_site.py
python -m scripts.build_site
```

Üretilen `dist/index.html` doğrudan tarayıcıda açılır. Dosyanın adı ve konumu değişebilir. Kaynak bağlantılarını açmak dışında çevrimdışı çalışır. `site/index.html` derleme şablonudur.

## Araştırma

Açılıştaki iki haritada aynı ili seçerek 2023’te göç verme ve 2024–2025’te göç alma hızının 2018–2022 il ortalamasına göre ne kadar değiştiğini görebilirsiniz. Sıralama 81 ilin her biri için hesaplanır. Haritalar 11 ili gösterir. 2024–2025 değerleri iki yılın hızlarının aritmetik ortalamasıdır. Farklar binde puandır.

Kaydırarak veya dönem düğmelerini kullanarak yıllık eğilimleri inceleyin. İstatistiksel analizde yön ve dönem seçimleri, il haritası, kutu grafiği ve saçılım grafiğine birlikte uygulanır. İlleri harita, liste, açılır menü veya grafik noktaları üzerinden seçebilirsiniz. Grafiklerdeki regresyon çizgileri ve güven aralıkları [analiz sonuçlarından](../data/analysis/) gelir.

## Keşfet

- **Harita.** Yıl ve il seçimi, yılları sırayla oynatma, göç hızları, il sıralamaları ve kişi sayıları. Sabit renk ölçekleri yıllar arası karşılaştırmayı kolaylaştırır. Haritaya dokunarak veya il adını arayarak seçim yapılır. Dar ekranlarda etiketler çakıştığında daha az il gösterilir. Yakınlaştırmak için harita düğmeleri kullanılabilir.
- **PGA haritası** üzerinden il ortalaması, model ızgarası ve sürekli yüzey görünümleri arasında geçiş yapılabilir.
- **Göç akışları.** Seçilen il ve yıl için en büyük sekiz il bağlantısı ve toplam içindeki payları gösterilir. Listede veya grafiğin üstündeki menüde karşı ili seçerek iki yönün yıllık sayılarını inceleyin. İlk sekizden farklı bir il seçilirse o bağlantı da çizilir. Her haritada çizgi kalınlıkları seçili akışların en büyük değerine göre karekök ölçeğinde hesaplanır. Çizgi, kentler arası yol güzergâhını belirtmez. Seçili yönün 80 bağlantısı veya tüm 51.840 yönlü kayıt CSV olarak indirilebilir.
- **Karşılaştır.** İki yıl aynı renk ölçeğinde haritalanır. İki ilin sekiz yıllık serisi ve seçili yıllar arasındaki değişimi birlikte gösterilir.
- **Isı haritası.** 81 il ve sekiz yıl tek tabloda gösterilir. Yıl başlıklarıyla sıralama yapabilirsiniz. Küçük ekranlarda tüm yılları görebilmeniz için hücre değerleri başlangıçta gizlenir. Hücreye dokunun veya “Değerleri yaz” seçeneğini açın.
- **Sıralama.** Hız, sıralama yönü ve yıl seçilebilir. Animasyon kullanıcı başlattığında oynar. Çubuk ölçeği oynatma boyunca sabittir.
- **Veri tablosu.** Yıl, il grubu ve ad filtreleri, sütun sıralama ve CSV indirme. Üst menüden tüm panel veya tek bir yıl indirilebilir. Filtreli dışa aktarım için tablodaki indirme düğmesini kullanın. CSV dosyaları UTF-8 BOM, noktalı virgül alan ayracı ve ondalık virgül kullanır. İl kodlarını metin olarak içe aktarın.

## PGA haritası

Üst menüden **PGA haritası** seçeneğini açın. Doğrudan erişim için dosya adresinin sonuna `#pga` ekleyebilirsiniz. Önceden seçtiğiniz il yoksa Ankara ile başlarsınız. Harita beyazdan koyu kırmızıya aynı 0–0,8 g ölçeğini kullanır. Yıl, nüfus ve yerleşim katmanı renkleri belirlemez.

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

[GitHub Pages örneği](../docs/pages.yml.example) etkin bir iş akışı değildir. Yayın kararı alındığında [Pages ayarlarında](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) GitHub Actions seçilip örnek `.github/workflows/pages.yml` konumuna alınabilir. Bu işlemden sonra `main` güncellemeleri otomatik yayınlanır. Örnek yalnızca temiz bir dizinde üretilen HTML’yi paketler. Kaynak depo özel kalsa bile yayınlanan dosyanın içindeki veriler ziyaretçilere açıktır.

## Yerel bağımlılıklar

- [D3 7.9.0](https://www.npmjs.com/package/d3/v/7.9.0) dağıtımı, [ISC lisansı](vendor/d3.LICENSE)
- [Inter Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.2), Latin ve Latin Extended WOFF2, [SIL OFL 1.1](vendor/inter.LICENSE)
- [Source Serif 4 Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/source-serif-4/v/5.3.2), Latin ve Latin Extended WOFF2, normal ve italik, [SIL OFL 1.1](vendor/source-serif.LICENSE)

[Bileşen listesi](vendor/manifest.json) sürümleri, lisansları ve paketlenen dosyaların SHA-256 özetlerini içerir. Source Serif lisans dosyasında pakete ek olarak Adobe telif satırı bulunur. Üretim sırasında doğrulanan baytlar HTML içine gömülür. İçerik Güvenliği Politikası (CSP) yalnızca üretilen beş betiğin özetlerine izin verir. Derleme sırasında paket yöneticisi, CDN veya harita sunucusu kullanılmaz.

Analiz ve coğrafya kurulum dosyalarında doğrudan ve dolaylı Python bağımlılıkları sürüm ve wheel özetleriyle sabitlenmiştir. Uyumlu bir wheel olmayan platformlarda kurulum durur. Pasif Pages örneğindeki dört eylem tam Git commit kimlikleriyle belirtilmiştir. Güncellerken sürümü ve özeti birlikte inceleyin. Bu kontrollerin güven dayanağı, depodaki kaynak ve özetlerin denetlenmesidir.

Tüm lisanslar üretilen dosyanın yöntem bölümünde bulunur. [Veri kaynakları ve atıflar](../data/sources.md)



## İstatistik laboratuvarı (v4 önizleme)

Üst menüden **Laboratuvar** sayfasını açın. Mevcut araştırma sonuçları, akış
paneli, PGA ızgarası ve coğrafi katmanlar korunur.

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
keşifseldir; çoklu karşılaştırma düzeltmesi uygulanmaz. Ana araştırmanın
dört Holm-düzeltilmiş sınaması değişmez. Sonuçlar nedensel değildir.

`python -m scripts.build_site` ile veriler ve modeller tekrar üretilir.
`python -m unittest discover -s tests -v` ve
`node tests/test_lab.cjs dist/index.html` çalıştırılabilir. JS testi bir
DOM taklidi ile hesap/etkileşim çıktıları ve CSV'leri doğrular; gerçek
tarayıcı görsel kabul testi yerine geçmez.

## V5 önizleme: araştırma ve gezinme

- Birincil soru, 2023 sonrası il göç hızındaki değişimle uzun dönemli il ortalaması PGA ilişkisidir. Mevcut sürekli-PGA regresyonları korunur. Ek keşifsel karşılaştırmada göç verisine bakmadan ortalama PGA'ya göre ilk 21 il (81 ilin üst çeyreği, yukarı yuvarlanmış) seçilir; diğer 60 il referans grubudur. Eşik eşitliğinde il kodu kullanılır. Bu analitik grup resmî risk sınıfı değildir.
- 2018–2022 ortalamasına göre 2023 ve 2024–2025 değişimleri; il başına eşit ağırlık, 26 İBBS-2 bölgesinde CR2/Satterthwaite, dört test için Holm düzeltmesi. Noktasal %95 GA. Nedensellik varsayılmaz. Üretim: `scripts/hazard_models.py`.
- `#pga`, `#pga-siralama`, `#pga-veri` bağımsız PGA alanıdır; seçili il ve model katmanı korunur. Göç keşfi ayrı metrik ve il bağlamına sahiptir.
- Göç akışında ilk üç gelen ve ilk üç giden varsayılan görünüm; tek yönde ilk sekiz. Oklar yönü, ortak karekök kalınlık ölçeği kişi sayısını, yön içindeki ton ise göreli akış büyüklüğünü gösterir. Çift yön CSV'de 160 kayıt, tek yönde 80 kayıt. Hareket kapatılabilir ve azaltılmış hareket tercihi gözetilir.
- V5 etkileşim mantığı testi: `node tests/test_v5.cjs dist/index.html`.


## Alternatif PGA grupları

Birincil gösterim: il ortalaması PGA ≥ 0,20 g (50 il / 31 il).
Duyarlılık: PGA sıralamasının üst üçte biri (27/54) ve önceki üst çeyreği
(21/60). Sıralama eşitliğinde il kodu kullanılır; sabit eşikte gerçek
PGA ≥ 0,20 g kuralı uygulanır. Bu eşikler resmî risk sınıfları değildir.
Eşikler önceki keşifsel sonuçlar görüldükten sonra kararlaştırılmıştır,
bu nedenle ön-kayıtlı bir doğrulama sınaması değildir. Üç tanımın her
birinde dört model ve tüm 12 grup karşılaştırması için ayrı Holm
düzeltmeleri raporlanır. Sürekli PGA modelinin dört testlik ailesi
ayrı tutulur. Sonuçlar nedensellik göstermez.


## İstanbul vaka analizi

İstanbul'un il ortalaması PGA değeri, 81 il içindeki PGA sırası, 2018–2025
yıllık göç hızları ve diğer 80 ilin nüfus ağırlıksız ortalaması karşılaştırılır.
2018–2022, 2023 ve 2024–2025 dönemlerinin yıllık ortalama hız ve sayıları
ayrı tutulur. Gelen ve giden akışların karşı ilinin PGA ≥ 0,20 g olma
payı dönem toplamlarından, en büyük üç bağlantı kişi/yıl olarak
hesaplanır. Tek il üzerinden nedensellik veya istatistiksel anlamlılık
iddiası kurulmaz. Hesaplar `scripts/istanbul_case.py` modülünden üretilir.
