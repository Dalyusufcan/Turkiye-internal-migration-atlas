# Türkiye İç Göç Atlası

Türkiye’nin 81 ilinde 2018–2025 yıllarındaki iç göçü inceleyen İstatistiksel Veri Analizi dönem projesi.

[Analiz tablosu](data/processed/analysis_dataset.csv) · [İllere göre PGA](data/processed/pga_475_provinces.csv) · [TÜİK göç verisi](data/processed/internal_migration_2018_2025.csv) · [Veri sözlüğü](data/processed/README.md) · [Kaynaklar](data/sources.md)

## Etkileşimli atlası önizleme

Depo kökünde `python -m scripts.build_site` komutunu çalıştırıp oluşan `dist/index.html` dosyasını tarayıcıda açın. Tüm görünümler çevrimdışı çalışır. [Kullanım ve üretim notları](site/README.md) · [Siteyi doğrulayan testler](tests/test_site.py)

**Araştırma** bölümünde 2023’ün göç verme hızı ve 2024–2025’in göç alma hızı, her ilin 2018–2022 ortalamasıyla karşılaştırılıyor. Artışta ilk dört sıradaki iller iki dönemde de Malatya, Hatay, Kahramanmaraş ve Adıyaman. İlk iki ilin sırası değişiyor. Veriler geri dönen kişileri belirlemeye elvermiyor.

**Keşfet** bölümünde il ve yıl karşılaştırması, [51.840 yönlü il çifti kaydı](data/processed/migration_flows_2018_2025.csv), ısı haritası, oynatılabilir sıralama, göç haritası, ESHM20 PGA ve filtrelenebilir tablo bulunuyor.

[**PGA haritası**](site/README.md#pga-haritası) il ortalamalarını, özgün model ızgarasını ve sürekli yüzeyi aynı 0–0,8 g ölçeğinde gösterir. Bir il seçip tekerleği ileri çevirin veya iki kez dokunun. İlçeler ve 2019 yerleşim alanları görünür. Bir konumu seçerek PGA değerinin kaynağını ve ilin dağılımındaki yerini inceleyebilirsiniz. Bu katman referans kayadaki deprem tehlikesini gösterir. Bina güvenliğini değerlendirmez.

## Araştırma soruları

İllerin aldığı ve verdiği göç hızları 2018–2022 ortalamasına göre 2023’te ve 2024–2025 döneminde nasıl değişti? Şubat 2023 depremlerinden etkilenen 11 ildeki değişim diğer 70 ilden nasıl ayrıştı? Ayrıca illerin uzun dönemli deprem tehlikesi ile göç hızındaki değişim arasında bir ilişki var mı?

## 6 Şubat depremleri ve göç

2023’te ortalama göç verme hızı 11 ilde 26,84, diğer 70 ilde 2,31 binde puan arttı. Artışlar arasındaki **24,53 puanlık farkın** %95 güven aralığı sıfırı içeriyor. 2024–2025’te göç alma hızındaki göreli değişim +8,87 puan oldu. Önceki eğilimlerin sürdüğünü varsaydığımızda bu fark +1,61’e iniyor. İl toplamları bireysel geri dönüşleri izlemeye veya depremin nedensel etkisini tek başına ayırmaya yetmiyor.

[![11 il ile diğer 70 ilde yıllık göç alma ve verme hızları](docs/group_trends.svg)](docs/earthquake_migration.md)

[Karşılaştırma raporu](docs/earthquake_migration.md) · [Güven aralıkları](docs/did_intervals.svg) · [2023 haritası](docs/migration_2023.svg) · [2024–2025 haritası](docs/migration_2024_2025.svg) · [Farkların farkı](data/analysis/did_results.csv) · [Ön dönem kontrolleri](data/analysis/pretrends.csv)

## Göç ve uzun dönemli deprem tehlikesi

2023’te alınan göç hızı 81 ilin tamamında, verilen göç hızı 68 ilde önceki beş yılın il ortalamasını aştı. 2024–2025 ortalamasında bu sayılar 9 ve 18’e düştü. Dört karşılaştırmada da göç hızındaki değişim ile il ortalaması PGA arasında %5 düzeyinde istatistiksel olarak anlamlı bir doğrusal ilişki saptamadık.

[![Göç hızlarındaki ortalama değişimler ve PGA eğimleri](docs/migration_results.svg)](docs/migration_analysis.md)

[Analiz raporu](docs/migration_analysis.md) · [İl bazında dağılımlar](docs/migration_scatter.svg) · [81 ilin sonuçları](data/analysis/province_changes.csv) · [Sınamalar ve duyarlılık](data/analysis/pga_tests.csv) · [Sonuçların veri sözlüğü](data/analysis/README.md)

## Deprem tehlikesi

Bu analizde **sarsıntı tehlikesini** seçtik. Deprem riskini değerlendirmek için ayrıca maruziyet ve kırılganlık bilgisi gerekir. ESHM20, belirli bir yerde gelecekte aşılabilecek yer ivmesini modeller. Haritadaki değerler 6 Şubat 2023’te kaydedilen sarsıntıyı, bina hasarını veya ekonomik kaybı ölçmez.

[![Türkiye’de ESHM20 model noktalarına göre en büyük yer ivmesi](docs/pga_475.svg)](docs/pga_475.svg)

Her hücre, merkezindeki ESHM20 model noktasının en büyük yer ivmesini (PGA) gösterir. Referans kayada bu değerin 50 yılda aşılma olasılığı %10’dur. Renkleri doğrudan model değerlerinden ürettik. Nüfus ağırlığı veya yumuşatma kullanmadık.

[İl karşılaştırması](docs/pga_475_provinces.svg), her ildeki model noktalarına eşit ağırlık verir. [İl tablosunda](data/processed/pga_475_provinces.csv) nokta sayısı, ortalama, en düşük ve en yüksek PGA bulunur. Göç panelindeki [nüfus ağırlıklı göstergeyi](data/processed/earthquake_hazard.csv) ayrı tuttuk.

Modelin kaynağı [Danciu vd. (2021)](https://doi.org/10.12686/a15), © 2020 ETH Zurich, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Yöntem ve sınırlılıklar](docs/earthquake_hazard.md) · [Eşleştirme kontrolleri](data/quality/grid_matching_2022.csv)

## Veri kapsamı

Her il ve yıl için bir satır var. [İki TÜİK tablosundan](data/raw/tuik/migration/) üretilen göç paneli korunuyor. Birleşik tabloda her ilin sekiz yılına aynı tehlike göstergeleri bağlanıyor. 11 ilin karşılaştırmasında [SBB kapsamını](data/analysis/earthquake_groups.csv) il koduyla eşleştirdik. Tehlike analizinde ana açıklayıcı değişken `mean_pga_g`, ildeki ESHM20 noktalarının basit ortalamasıdır. Nüfus ağırlıklı PGA göstergeleri karşılaştırma amacıyla saklanıyor.

| Dönem | Yıllar | İl-yıl sayısı |
|---|---|---:|
| Deprem öncesi | 2018–2022 | 405 |
| Depremlerin gerçekleştiği takvim yılı | 2023 | 81 |
| İzleyen iki yıl | 2024–2025 | 162 |
| **Toplam** | **2018–2025** | **648** |

Yıllık kayıtlar 6 Şubat gününü kesin bir sınır olarak ayırmaya veya kişilerin göç kararlarının nedenini belirlemeye elverişli değildir. Her modelde 81 il gözlemi kullanıldı. Belirsizlik hesabında aynı İBBS Düzey 2 bölgesindeki illerin birlikte hareket edebileceğini dikkate aldık.

## Veriyi yeniden üretme

Depo kökünde Python 3.11 veya üzeriyle çalıştırın. Python 3.12 ile test edildi. Bağımlılıklar kurulduktan sonra bu adımlar internet gerektirmez.

```bash
python -m pip install -r requirements.txt
python scripts/build_migration.py
python scripts/build_hazard.py
python -m scripts.analyze_migration
python -m scripts.analyze_did
python -m unittest discover -s tests -v
```

Dört üretim komutuna `--check` ekleyerek dosyaları değiştirmeden hesaplamaları doğrulayabilirsiniz. [Mekânsal işleme adımları](docs/earthquake_hazard.md#yeniden-üretim) isteğe bağlıdır. Analiz için gerekli il özeti, bölge kodları ve nüfus ağırlıkları depoda bulunur.
