# Veri kaynakları ve kontrol notları

**Kaynak** Türkiye İstatistik Kurumu (TÜİK), İç Göç İstatistikleri. Erişim tarihi 19 Aralık 2026.

## Özgün dosyalar

| Yerel dosya | TÜİK kaynağı | Analizdeki yıllar |
|---|---|---|
| [tuik_ic_goc_2008_2024.xls](raw/tuik/migration/tuik_ic_goc_2008_2024.xls) | [İllerin Aldığı Göç, Verdiği Göç, Net Göç ve Net Göç Hızı](https://veriportali.tuik.gov.tr/api/tr/data/statistical-table/ed9e9d50-54a1-4aec-93f8-cda022ac6a2f/download) · [Portal araması](https://veriportali.tuik.gov.tr/tr/search?q=net+g%C3%B6%C3%A7+h%C4%B1z%C4%B1) | 2018–2024 |
| [tuik_ic_goc_2025.xls](raw/tuik/migration/tuik_ic_goc_2025.xls) | [İç Göç İstatistikleri, 2025, bülten 58139](https://veriportali.tuik.gov.tr/tr/press/58139) · [İl tablosu](https://veriportali.tuik.gov.tr/api/tr/data/table/2f00190d-2522-4734-a225-1a719cc0b9a3/download) | 2025 |

Dosyalara ayırt edici adlar verildi. İçerikleri değiştirilmedi. TÜİK aynı bağlantıdaki veriyi güncelleyebileceğinden indirilen sürümler aşağıdaki SHA-256 değerleriyle tanımlanır.

| Dosya | Bayt | SHA-256 |
|---|---:|---|
| tuik_ic_goc_2008_2024.xls | 252928 | `7f3d49bd422d726d7e9285a527a5f726d305c29ba0fccad0fcf3610575c423bb` |
| tuik_ic_goc_2025.xls | 48128 | `3baefd6625110dec67a60ae1be3d9ca10ddc757b604c51d1893b5c3cd5dedc76` |

## İller arası göç akışları

[TÜİK Nüfus İstatistikleri Portalı, İller Arası Göç](https://nip.tuik.gov.tr/?value=IllerArasiGoc) tablosundan alınan yıllık sayılar, 25 Aralık 2026. [İşlenmiş matris](processed/migration_flows_2018_2025.csv) her yıl için 81 × 80 yönlü bağlantıyı içerir. Çıkış ili `VerenIlKodu`, varış ili `AlanIlKodu`, kişi sayısı `AldigiGoc` alanıdır. Örneğin 2023’te Hatay’dan Ankara’ya 18.356, ters yönde 2.153 kişi göç etmiştir.

Portalın tablo sorgusunu tekrar etmek için aşağıdaki komutlar depo kökünde çalıştırılabilir. İki il filtresi de tüm illeri kapsar. Sonraki yıllar yayımlanırsa 2018’e kadar olan kayıtları içerecek şekilde sorgu uzunluğunu artırın. Depodaki matrisle siteyi üretirken bu indirmeye gerek yoktur.

```bash
curl --fail --location --compressed \
  -H 'X-Requested-With: XMLHttpRequest' \
  --data 'draw=1&start=0&length=51840&alanIlAdi=Hepsi&verenIlAdi=Hepsi&search%5Bvalue%5D=' \
  'https://nip.tuik.gov.tr/Home/IlYilIcGocIllerArasiForTable' \
  --output /tmp/tuik-iller-arasi.json
python -m scripts.build_flows /tmp/tuik-iller-arasi.json
```

[Dönüşüm betiği](../scripts/build_flows.py) yılları 2018–2025 ile sınırlar. Her kayıtta net göç eşitliğini, iki yönün karşılık gelen alanlarını ve her il çiftinin yılda bir kez yer aldığını doğrular. Ters kayıttaki `VerdigiGoc` yalnızca kontrol için kullanılır. Aynı hareket ikinci kez toplanmaz. Yıllık matrislerin satır ve sütun toplamları, bağımsız il tablosundaki 648 çıkış ve 648 giriş toplamının tamamıyla aynıdır.

- Sorgu yanıtı SHA-256 `ec0f62190140d0bb2471dfef6adb33991fd2c3b3b3e2a90bb15ceaf43966788c`
- Matris SHA-256 `c7818e6f6b4fcfbf6e62969c99ead24ecccbf1b862739d4955bc17e02c79b393`


## Okuma kuralları

- İlk dosyanın `163` sayfasında her dönemin toplam satırını 81 il izler. Dönem bitiş yılı esas alınır. Örneğin `2017-2018(1)` kaydı 2018’e aittir. (1) işaretli dönemlerde Türkiye’de ikamet eden yabancı nüfus kapsama dahildir. (2) işaretli önceki dönemler kapsam farkı nedeniyle analiz dışında kalır.
- İkinci dosyanın `t2` sayfasında yıl başlıkta yer alır. Tüm il satırları 2025’e aittir.
- Her iki dosyada il adından sonra sırasıyla toplam nüfus, alınan göç, verilen göç, net göç ve net göç hızı gelir. İlk dört değer kişi sayısı, son değer bindedir (‰).
- Başlıkları, Türkiye toplamlarını ve dipnotları il gözlemlerine katmayın. Ham dosyaları olduğu gibi koruyun.

## Doğrulama sonuçları

Her yılda 81 farklı il bulundu. İl nüfuslarının toplamı Türkiye satırına eşit. Her ilde net göç, alınan göçten verilen göç çıkarılarak doğrulandı. Her yıl için alınan ve verilen göç toplamları aynı ve net göç toplamı sıfır.

| Yıl | Toplam nüfus | İller arası göç eden kişi |
|---|---:|---:|
| 2018 | 82.003.882 | 3.057.606 |
| 2019 | 83.154.997 | 2.806.123 |
| 2020 | 83.614.362 | 2.258.726 |
| 2021 | 84.680.273 | 2.777.797 |
| 2022 | 85.279.553 | 2.791.156 |
| 2023 | 85.372.377 | 3.450.953 |
| 2024 | 85.664.944 | 2.682.673 |
| 2025 | 86.092.168 | 2.475.019 |

## ESHM20 ve TÜİK nüfus katmanı

Coğrafi verilere 24 Aralık 2026 tarihinde erişildi. [Mekânsal yöntem](../docs/earthquake_hazard.md) eşleme kararlarını ve kontrolleri açıklar.

| Kaynak | Depodaki karşılığı | İçerik |
|---|---|---|
| [EFEHR harita servisi](https://www.hazard.efehr.org/en/web-services/hazard-map-data/) · [Sayısal sorgu](https://efehr-services.ethz.ch/hazard/api/v1/maps/area?lat_min=35.5&lon_min=25.5&lat_max=42.5&lon_max=45&modelid=81&imt=PGA&poe=0.002103&timespan=1&aggregationtype=arithmetic&soiltype=rock_vs30_800ms-1) | [ESHM20 yanıtı](raw/eshm20/eshm20_pga_475.json.gz) | 10.680 nokta, Türkiye ve çevresi. Sıkıştırma dışında değişiklik yapılmadı |
| [TÜİK Coğrafi İstatistik Portalı](https://cip.tuik.gov.tr/) · [Grid nüfusu duyurusu](https://www.tuik.gov.tr/media/announcements/Grid_duzey_nufus_ist_TR.pdf) | [Kaynak parça listesi ve özetleri](raw/tuik/grid_2022_manifest.csv) · [Nüfus ağırlıkları](interim/tuik_2022_weights.csv.gz) | 2022 toplam nüfusu, 1 km², gösterge `ADNKS-GK137473-O29001`. 998 vektör harita parçası yerelde işlendi |
| [TÜİK il geometrileri](https://cip.tuik.gov.tr/assets/geometri/nuts3.json) | [İl kodları](processed/provinces.csv) ve [türetilmiş harita](../docs/pga_475.svg) | Portalın erişim tarihindeki genelleştirilmiş 81 il sınırı. Tarihsel sınır arşivi olarak kullanılmadı |

ESHM20 sorgusunda model kimliği 81, katman kimliği 1846, ivme türü PGA, referans kaya kodu `rock_vs30_800ms-1`, yıllık aşılma olasılığı 0,002103 ve birim g’dir. `arithmetic` her noktada modelin ortalama katmanını seçer. Coğrafi koordinatlar WGS 84 üzerindedir.

[Ana harita](../docs/pga_475.svg) modelden dönen nokta değerlerini doğrudan kullanır. [İl haritası](../docs/pga_475_provinces.svg) il içindeki noktaları eşit ağırlıkla özetler. Bu basit ortalama [göç analizinin](../docs/migration_analysis.md) ana göstergesidir. TÜİK nüfus hücreleri yalnızca [nüfus ağırlıklı ek haritanın](../docs/pga_475_population.svg) ve paneldeki iki ek PGA göstergesinin hesabına girer.

İBBS Düzey 2 bölge kodu, aynı `nuts3.json` dosyasının `bolgeKodu` alanından alınır. `duzeyKodu` iki basamaklı il koduna dönüştürülür. Bölge kodu, ilin `nutsKodu` alanının ilk dört karakteriyle karşılaştırılır. 81 il, 26 farklı bölgeye bağlanır. Bu kodlar [nokta özetindeki](processed/pga_475_provinces.csv) `nuts2` sütununda bulunur.

| İçerik | SHA-256 |
|---|---|
| Sıkıştırılmamış EFEHR JSON yanıtı | `3a2e545d0860f76f43eef22a0eef275e344b0be9485c1ca5fc9d25148c7d5196` |
| TÜİK il sınırları, `nuts3.json` | `6b4a652d805ba5c554bb86ab7709cba33006d2a8e689b38797f11dd42bde272c` |

TÜİK nüfus kaynağının adres şablonu `https://cip.tuik.gov.tr/assets/veri/grid_katmani/2022/10/{x}/{y}.bin` şeklindedir. İndirilen ham nüfus parçaları ve il geometrisi yerel önbellekte kalır. Depoda kişi veya hane adresi, tekil hücre verisi ve gizli değer tahmini bulunmaz.

**ESHM20 atfı** — Danciu L., Nandan S., Reyes C., Basili R., Weatherill G., Beauval C., Rovida A., Vilanova S., Sesetyan K., Bard P.-Y., Cotton F., Wiemer S. ve Giardini D. (2021). [The 2020 update of the European Seismic Hazard Model: Model Overview](https://doi.org/10.12686/a15). EFEHR Technical Report 001, v1.0.0. © 2020 ETH Zurich. [EFEHR lisans açıklaması](https://hazard.efehr.org/en/licenses-copyright/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Nokta eşlemesi, nüfus ağırlıkları, il ortalamaları ve görselleştirme bu çalışmada üretildi. Bu lisans açıklaması ESHM20 ürünlerine aittir.

## İlçeler ve yerleşim alanları

25 Aralık 2026'da kullanılan iki yardımcı katman, yalnızca etkileşimli PGA haritasında konumları tanımayı kolaylaştırır. İl düzeyindeki tehlike ve göç hesapları değişmez.

**İlçeler.** [TÜİK Coğrafi İstatistik Portalı](https://cip.tuik.gov.tr/) üzerinden [il](https://cip.tuik.gov.tr/assets/geometri/nuts3.json) ve [ilçe](https://cip.tuik.gov.tr/assets/geometri/nuts4.json) geometrileri alındı. İndirmede SHA-256 doğrulaması yapılır. 973 farklı ilçe, EPSG:3035 üzerinde en büyük alan örtüşmesini sağlayan il ile eşleştirildi ve İBBS Düzey 2 kodları doğrulandı. İl altlığında gösterilmeyen Adalar, TR10 içinde İstanbul'a eklendi. İlçe etiketleri her ilçenin içine sığan en büyük çemberin merkezine yerleştirildi. Aynı ildeki ilçelerin birleşimi, il görünümündeki dış sınırı belirler. [İlçe dosyası](interim/districts.json.gz) ayrıca özgün il istatistiklerindeki noktaların kaynak sıralarını taşır. İl ve ilçe haritalarının genelleştirme düzeyleri farklı olduğundan kıyılarda ve sınırlarda görünen noktalar ile özete giren noktalar farklı olabilir.

**Yerleşim.** © DLR, [World Settlement Footprint 2019](https://geoservice.dlr.de/eoc/ogc/stac/v1/collections/WSF_2019?f=html), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 2019 tarihli Sentinel-1 ve Sentinel-2 görüntülerinden üretilmiş 10 m çözünürlüklü ikili yerleşim maskesi kullanıldı. [37 paftanın adları ve SHA-256 özetleri](raw/wsf2019.sha256) depodadır. Paftalar [DLR indirme dizininden](https://download.geoservice.dlr.de/WSF2019/files/) dosya adıyla alınır.

[İşleme betiği](../scripts/build_detail.py) tam çözünürlüklü maskeyi atlasın alan koruyan Lambert düzleminde 250 m hücrelere ortalama ile toplulaştırır. 0–255 ölçeğinde 51 ve üzeri değerler yaklaşık %20 veya üzerinde yerleşim payını belirtir. Kenardan bitişik en az sekiz hücreden oluşan kümeler vektörleştirilir. Bu eşik 0,5 km² hücre alanına karşılık gelir. İçindeki yapılaşmış alan daha küçük olabilir. Konturlar 140 m toleransla sadeleştirilip ilçe birleşimine kırpılır. [Türetilen alanlar](interim/settlements.json.gz) gri taramayla gösterilir. Küçük yerleşimler elenebilir ve 2019 sonrası yapılaşma bu veride yoktur. Tarama resmî metropol sınırını veya bina stokunu göstermez.

**Konum hesabı.** WGS84 elipsoidi üzerindeki atlas izdüşümü, merkez boylamı 35° ve merkez enlemi 39° olan Lambert azimutal eş alan izdüşümüdür. Tıklanan nokta önce coğrafi koordinatlara dönüştürülür. [Yüzey hesabı](../site/detail.js), yuvarlatılmamış ESHM20 değerleri üzerinde önce doğu–batı, ardından kuzey–güney doğrusal enterpolasyonu uygular. Payı sıfırdan farklı bir komşu eksikse değer üretilmez. Model ızgarasının dışına ekstrapolasyon yapılmaz. Yerleşim maskesinin ayrıntı düzeyi PGA çözünürlüğünü artırmaz.


## Şubat 2023 depremleri için il grubu

Cumhurbaşkanlığı Strateji ve Bütçe Başkanlığı (SBB), [Kahramanmaraş ve Hatay Depremleri Yeniden İmar ve Gelişme Raporu](https://www.sbb.gov.tr/wp-content/uploads/2024/02/Kahramanmaras-ve-Hatay-Depremleri-Yeniden-Imar-ve-Gelisme-Raporu-1.pdf#page=8), Şubat 2024, Yönetici Özeti, ilk paragraf. Erişim tarihi 25 Aralık 2026.

Raporda birlikte sayılan 11 ili [il kodlarıyla eşleştirdik](analysis/earthquake_groups.csv). Kapsam Adana, Adıyaman, Diyarbakır, Elazığ, Gaziantep, Hatay, Kahramanmaraş, Kilis, Malatya, Osmaniye ve Şanlıurfa’dır. SBB kaynağı yalnızca grup üyeliği için kullanıldı. Diğer 70 il karşılaştırma grubunu oluşturuyor. Bu seçim her ilin aynı şiddette sarsıldığını veya grubun dışında kalan illerin etkilenmediğini varsaymıyor.

Göç sayıları ve paydalar TÜİK’in yukarıdaki tablolarından gelir. Haritalarda mevcut [TÜİK il altlığının](../docs/pga_475_provinces.svg) sınırları ve etiket yerleri kullanılır. Göç karşılaştırmasında renkleri ve tahminleri belirleyen değerler göç hızı farklarıdır.
