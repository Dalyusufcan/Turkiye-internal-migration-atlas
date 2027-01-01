# Türkiye İç Göç Atlası

Türkiye’nin 81 ilinde 2018–2025 yıllarındaki iç göç hareketlerini ve 6 Şubat 2023 depremleri sonrasında göç örüntülerindeki değişimi inceleyen, yeniden üretilebilir bir **İstatistiksel Veri Analizi dönem projesi**.

**[Etkileşimli atlası aç ↗](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/)** · [Çevrimdışı sürüm (v1.0.1)](https://github.com/Dalyusufcan/Turkiye-internal-migration-atlas/releases/tag/v1.0.1)

[Kullanım rehberi](site/README.md) · [Analiz verisi](data/processed/analysis_dataset.csv) · [Veri sözlüğü](data/processed/README.md) · [Kaynaklar ve atıflar](data/sources.md)

| İl | Yıl | İl-yıl gözlemi | Yönlü iller arası göç kaydı |
|---:|---:|---:|---:|
| 81 | 2018–2025 (8 yıl) | 648 | 51.840 |

## Araştırma soruları ve bulgular

### 1. 2023 depremlerinden sonra uzun dönemli deprem tehlikesi yüksek illerde göç hızları farklılaştı mı?

Ana soru, Türkiye genelinde deprem tehlikesi yüksek illerin **aldığı ve verdiği göç hızlarındaki değişimin** diğer illerden istatistiksel olarak farklı olup olmadığıdır.

Her ilin 2018–2022 yıllık hız ortalamasını referans alarak 2023 ve 2024–2025 değişimlerini hesaplıyoruz. İller eşit ağırlıklı. Tehlike göstergesi, ESHM20 referans kaya modelinin il sınırları içindeki PGA noktalarının aritmetik ortalamasıdır.

| Yüksek PGA grubunun tanımı | Grup | Diğer iller |
|---|---:|---:|
| Ortalama PGA ≥ 0,20 g (birincil gösterim) | 50 | 31 |
| PGA sıralamasının üst üçte biri | 27 | 54 |
| PGA sıralamasının üst çeyreği | 21 | 60 |

**Birincil eşikteki sonuçlar** — yüksek PGA grubunun ortalama değişimi eksi diğer illerin ortalama değişimi:

| Dönem | Göç | Fark (binde puan) | %95 güven aralığı | Holm p (12 test) |
|---|---|---:|---:|---:|
| 2023 | Alınan | −2,25 | [−8,41; +3,92] | 1,000 |
| 2023 | Verilen | +6,38 | [−0,29; +13,05] | 0,717 |
| 2024–2025 | Alınan | +1,33 | [−3,62; +6,29] | 1,000 |
| 2024–2025 | Verilen | +1,05 | [−0,94; +3,04] | 1,000 |

Üç grup tanımının toplam 12 karşılaştırmasında %5 düzeyinde anlamlı bir fark saptanmadı. PGA sürekli değişken olarak ele alındığında da dört doğrusal regresyon sınamasının hiçbiri %5 düzeyinde anlamlı değildi. 2023'te yüksek PGA grubunda göç verme hızındaki artış daha büyük görünse de belirsizlik yüksektir.

Grup karşılaştırmalarında 26 İBBS-2 bölgesine göre kümelenmiş CR2 ve Satterthwaite yaklaşımı, sürekli PGA regresyonunda bölgeye göre kümelenmiş CR1 kullanılır. Grup tanımları için hem grup başına dört hem toplam 12 teste Holm düzeltmesi uygulanır. Aralıklar noktasal %95 güven aralıklarıdır. Sürekli PGA modelleri ayrı bir dört testlik aile oluşturur.

Eşikler ilk keşifsel sonuçlar incelendikten sonra belirlendi; resmî risk sınıfları veya ön-kayıtlı doğrulama grupları değildir. **Anlamlılık bulunmaması, etkisizliğin kanıtı değildir.** Yıllık gözlemsel veriler depremin nedensel etkisini tek başına belirleyemez.

[Atlas: birincil araştırma ve duyarlılık](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#arastirma) · [Sürekli PGA analizi](docs/migration_analysis.md) · [Model sonuçları](data/analysis/pga_tests.csv) · [İl bazında dağılımlar](docs/migration_scatter.svg) · [Grup modeli kodu](scripts/hazard_models.py)

**Deprem bölgesi dışında sonuç nasıl değişiyor?** 0,20 g eşiğinde 11 il çıkarıldığında 42 il ile diğer 28 il kalır. 2023 göç verme hızındaki değişim farkı +6,38’den +1,54 binde puana iner (%95 GA −1,06 ile +4,15). Her iki güven aralığı da sıfırı içerir. Bu iki tahmin arasındaki fark ayrıca sınanmadı. Türkiye sıralaması sabit kalır ve 70 ilin hızları, çıkarılan illerle göçü de içerir.

**Akışlar hangi yöne gitti?** 0,20 g ve üzerindeki illerden göç edenler arasında eşiğin altındaki illere gidenlerin payı 2018–2022’de %34,61, 2023’te %38,00 ve 2024–2025’te %34,81 oldu. Bunlar dönem toplamlarından hesaplanan betimsel oranlardır. Taşınma nedenlerini göstermez.

### 2. Depremlerden doğrudan etkilenen 11 ilde göç nasıl değişti?

Strateji ve Bütçe Başkanlığının 11 ilini kalan 70 ille karşılaştırıyoruz. Bu grup, PGA sıralamasından bağımsızdır.

- 2023’te göç verme hızındaki artış 11 ilde 26,84, diğer 70 ilde 2,31 binde puandır. Aradaki **+24,53 puanlık** farkın %95 güven aralığı sıfırı içerir.
- 2024–2025'te göç alma hızındaki göreli fark **+8,87 binde puandır** (Holm p = 0,019). Deprem öncesi doğrusal eğilimlerin sürdüğü varsayıldığında fark +1,61 puana iner ve güven aralığı sıfırı içerir.
- Malatya, Hatay, Kahramanmaraş ve Adıyaman, 2023'te göç verme hızındaki artışta ve 2024–2025'te göç alma hızındaki artışta ilk dört ili oluşturur. Bu, aynı kişilerin geri döndüğünü göstermez.

[Karşılaştırma raporu](docs/earthquake_migration.md) · [Yıllık eğilimler](docs/group_trends.svg) · [Güven aralıkları](docs/did_intervals.svg) · [2023 haritası](docs/migration_2023.svg) · [2024–2025 haritası](docs/migration_2024_2025.svg) · [Farkların farkı](data/analysis/did_results.csv) · [Ön dönem kontrolleri](data/analysis/pretrends.csv)

### İstanbul: ayrı vaka analizi

İstanbul’un ortalama PGA değeri 0,243 g (81 il arasında 38. sıra). 2023'te 412.707 kişi İstanbul'a göç ederken 581.330 kişi diğer illere göç etti; net göç −168.623 kişiydi. Atlas, 2018–2025 hızlarını, diğer 80 ilin eşit ağırlıklı ortalamasını ve karşı illerin PGA ≥ 0,20 g olma durumuna göre akış paylarını karşılaştırır. Tek il vaka analizi betimseldir; ayrı bir anlamlılık veya nedensellik iddiası kurulmaz.

[İstanbul vaka analizi kodu](scripts/istanbul_case.py) · [Araştırma sayfası](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#arastirma)

## Atlası keşfet

| Bölüm | İçerik |
|---|---|
| [Araştırma](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#arastirma) | Ana ve ikinci soru, güven aralıkları, PGA grup duyarlılığı, İstanbul vaka analizi |
| [Keşfet](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#harita) | Göç haritaları, il/yıl karşılaştırmaları, ısı haritası, sıralamalar ve veri tabloları |
| [İl profili](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#profil?il=34&yil=2023) | Nüfus, göç, PGA, bağlantılar ve diğer 80 ilin eğilimi |
| [Dönem farkı](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#fark?il=44&olcut=outRate&ilk=baseline&son=2023) | 81 ilin iki dönem arasındaki hız farkı, ortak ölçek ve CSV |
| [PGA akışları](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#yonler) | Çıkış ve varış gruplarına göre Sankey diyagramı, pay değişimi ve CSV |
| [Göç akışları](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#akis) | İlk üç gelen ve ilk üç giden bağlantı; tek yönde ilk sekiz veya tüm iller; yönlü hareketli oklar ve yıllık iki yönlü grafik |
| [PGA haritası](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#pga) | İl ortalaması, özgün model ızgarası, enterpolasyonla sürekli yüzey, ilçe ve yerleşim katmanları, PGA sıralaması ve veri tablosu |
| [Laboratuvar](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#laboratuvar) | 288 dayanıklılık yapılandırması, normalleşme, z-skoru ve göç akış payları |

Atlas, Python ile üretilen verileri ve D3 tabanlı görselleştirmeleri tek bir HTML dosyasında birleştirir. Açık/koyu tema, CSV dışa aktarımı ve hareketi kapatma seçenekleri içerir. Çalışırken harici API, CDN veya arka uç sunucusu gerekmez.

Üst menüdeki **Paylaş ve sun** simgesiyle görünüm bağlantısını kopyalayabilir, haritaları ve grafikleri SVG veya PNG olarak indirebilir ve sunumu başlatabilirsiniz. Örnek olarak [2022 Mersin çıkışlarını](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#akis?il=33&yil=2022&yon=out) açın.

## Veri ve yöntem

| Kaynak | Kullanım |
|---|---|
| TÜİK İç Göç İstatistikleri ve ADNKS | [İl-yıl göç paneli](data/processed/internal_migration_2018_2025.csv), [51.840 yönlü akış](data/processed/migration_flows_2018_2025.csv) |
| ESHM20 – European Seismic Hazard Model 2020 | [İllere göre PGA](data/processed/pga_475_provinces.csv), [nüfus ağırlıklı ek göstergeler](data/processed/earthquake_hazard.csv) |
| TÜİK coğrafi istatistikleri ve DLR WSF 2019 | İl/ilçe geometrileri, nüfus ağırlıkları ve yerleşim görünümü |
| Strateji ve Bütçe Başkanlığı | [Şubat 2023 depremleri için 11 il grubu](data/analysis/earthquake_groups.csv) |

İl-yıl paneli 2018–2022 için 405, 2023 için 81 ve 2024–2025 için 162 gözlem içerir. Hızlar binde (‰), hız farkları binde puandır; 2024–2025 değeri iki yıllık hızların aritmetik ortalamasıdır. Akış matrislerinin satır ve sütun toplamları bağımsız il-yıl tablosuyla doğrulanır. [Hız formülleri ve veri sözlüğü](data/processed/README.md) · [Analiz veri sözlüğü](data/analysis/README.md) · [Kaynak ve bütünlük kontrolleri](data/sources.md)

### Deprem tehlikesi haritası

[![İllere göre ortalama PGA – ESHM20](docs/pga_475_provinces.svg)](https://dalyusufcan.github.io/Turkiye-internal-migration-atlas/#pga)

PGA (Peak Ground Acceleration), en büyük yer ivmesidir. ESHM20 haritasında referans kayadaki ivmenin 50 yılda aşılma olasılığı %10'dur (yaklaşık 475 yıllık dönüş periyodu). Ana analizde il içindeki özgün model noktalarının eşit ağırlıklı ortalaması kullanılır. Nüfus ağırlıklı PGA ayrı bir duyarlılık göstergesi olarak saklanır. Sürekli yüzey, komşu model noktalarından enterpolasyonla üretilir; yeni gözlem değildir.

PGA **deprem tehlikesidir**, tek başına deprem riski veya bina güvenliği ölçüsü değildir. 6 Şubat 2023'te gerçekleşen sarsıntıyı, hasarı ya da ekonomik kaybı ölçmez. Deprem riski için ayrıca maruziyet ve kırılganlık gerekir.

[Model noktaları haritası](docs/pga_475.svg) · [Mekânsal yöntem](docs/earthquake_hazard.md) · [Eşleştirme kontrolleri](data/quality/grid_matching_2022.csv)

ESHM20: [Danciu vd. (2021)](https://doi.org/10.12686/a15), © 2020 ETH Zurich, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Diğer kaynakların atıfları ve lisansları [kaynak notlarında](data/sources.md) bulunur.

## Yerel kullanım

Python 3.11 veya üzeri (GitHub Actions: Python 3.12). Bağımlılıkları kurup tek dosyalık atlası üretin:

```bash
python -m pip install -r requirements.txt
python -m scripts.build_site
```

Oluşan `dist/index.html` dosyasını doğrudan tarayıcıda açın. Bağımlılıklar kurulduktan sonra depodaki kaynaklardan çevrimdışı üretim yapılabilir.

### Veriyi yeniden üretme

```bash
python scripts/build_migration.py
python scripts/build_hazard.py
python -m scripts.analyze_migration
python -m scripts.analyze_did
python -m unittest discover -s tests -v
python -m scripts.build_site

# Node.js ile kullanıcı etkileşimi ve geometri testleri (ek npm paketi gerekmez)
node tests/test_pga.cjs dist/index.html
node tests/test_lab.cjs dist/index.html
node tests/test_research.cjs dist/index.html
node tests/test_v5.cjs dist/index.html
node tests/test_views.cjs dist/index.html
```

İlk dört üretim komutuna `--check` eklenerek dosyalar değiştirilmeden doğrulanabilir. Depoda bulunan akış matrisinin doğrulanması site üretiminin parçasıdır; ham akış sorgusunu yeniden almak için [kaynak notlarını](data/sources.md#iller-arası-göç-akışları) takip edin. Yeni grup, İstanbul ve laboratuvar hesapları site üretimi sırasında gerçekleştirilir. JavaScript testleri gerçek tarayıcıda görsel kabul testi yerine geçmez.

## Depo yapısı

| Dizin | İçerik |
|---|---|
| [data/](data/) | Ham kaynaklar, işlenmiş paneller, analiz sonuçları ve kalite kontrolleri |
| [scripts/](scripts/) | Veri üretimi, istatistiksel modeller, mekânsal işleme ve HTML derleme |
| [site/](site/) | HTML şablonu, CSS, JavaScript ve yerel web bağımlılıkları |
| [docs/](docs/) | Yöntem raporları, bulgular ve statik görselleştirmeler |
| [tests/](tests/) | Veri, model, paket ve etkileşim doğrulamaları |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | GitHub Pages için doğrulama ve yayın iş akışı |

`dist/` sürüm kontrolü dışında üretilir. GitHub Actions, `main` dalındaki siteyi doğrulayıp tek HTML paketini GitHub Pages'e yayımlar. [Yayın durumu](https://github.com/Dalyusufcan/Turkiye-internal-migration-atlas/actions/workflows/pages.yml)
