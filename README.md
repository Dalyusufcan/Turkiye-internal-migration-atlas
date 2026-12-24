# Türkiye İç Göç Atlası

Türkiye’nin 81 ilinde 2018–2025 yıllarındaki iç göçü inceleyen İstatistiksel Veri Analizi dönem projesi.

[Analiz tablosu](data/processed/analysis_dataset.csv) · [İllere göre PGA](data/processed/pga_475_provinces.csv) · [TÜİK göç verisi](data/processed/internal_migration_2018_2025.csv) · [Veri sözlüğü](data/processed/README.md) · [Kaynaklar](data/sources.md)

## Araştırma sorusu

İllerin aldığı ve verdiği göç hızları 2018–2022 ortalamasına göre 2023’te ve 2024–2025 döneminde nasıl değişti? Bu değişim illerin uzun dönemli deprem tehlikesine göre istatistiksel olarak farklılaşıyor mu?

Bu analizde **sarsıntı tehlikesini** seçtik. Deprem riskini değerlendirmek için ayrıca maruziyet ve kırılganlık bilgisi gerekir. ESHM20, belirli bir yerde gelecekte aşılabilecek yer ivmesini modeller. Haritadaki değerler 6 Şubat 2023’te kaydedilen sarsıntıyı, bina hasarını veya ekonomik kaybı ölçmez.

[![Türkiye’de ESHM20 model noktalarına göre en büyük yer ivmesi](docs/pga_475.svg)](docs/pga_475.svg)

Her hücre, merkezindeki ESHM20 model noktasının en büyük yer ivmesini (PGA) gösterir. Referans kayada bu değerin 50 yılda aşılma olasılığı %10’dur. Renkleri doğrudan model değerlerinden ürettik. Nüfus ağırlığı veya yumuşatma kullanmadık.

[İl karşılaştırması](docs/pga_475_provinces.svg), her ildeki model noktalarına eşit ağırlık verir. [İl tablosunda](data/processed/pga_475_provinces.csv) nokta sayısı, ortalama, en düşük ve en yüksek PGA bulunur. Göç panelindeki [nüfus ağırlıklı göstergeyi](data/processed/earthquake_hazard.csv) ayrı tuttuk.

Modelin kaynağı [Danciu vd. (2021)](https://doi.org/10.12686/a15), © 2020 ETH Zurich, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Yöntem ve sınırlılıklar](docs/earthquake_hazard.md) · [Eşleştirme kontrolleri](data/quality/grid_matching_2022.csv)

## Veri kapsamı

Her il ve yıl için bir satır var. [İki TÜİK tablosundan](data/raw/tuik/migration/) üretilen göç paneli korunuyor. Birleşik tabloda her ilin sekiz yılına aynı tehlike göstergesi bağlanıyor. İkinci PGA sütunu, sınırdaki eşleşmelerin sonucu ne kadar değiştirdiğini sınamak için ayrıldı.

| Dönem | Yıllar | İl-yıl sayısı |
|---|---|---:|
| Deprem öncesi | 2018–2022 | 405 |
| Depremlerin gerçekleştiği takvim yılı | 2023 | 81 |
| İzleyen iki yıl | 2024–2025 | 162 |
| **Toplam** | **2018–2025** | **648** |

Yıllık kayıtlar 6 Şubat gününü kesin bir sınır olarak ayırmaya veya kişilerin göç kararlarının nedenini belirlemeye elverişli değildir. İstatistiksel anlamlılık henüz sınanmadı.

## Veriyi yeniden üretme

Depo kökünde Python 3.11 veya üzeriyle çalıştırın. Python 3.12 ile test edildi. Bağımlılıklar kurulduktan sonra bu adımlar internet gerektirmez.

```bash
python -m pip install -r requirements.txt
python scripts/build_migration.py
python scripts/build_hazard.py
python -m unittest discover -s tests -v
```

Betiğin sonuna `--check` eklemek, dosyaları değiştirmeden hesaplamaları doğrular. [Mekânsal işleme adımları](docs/earthquake_hazard.md#yeniden-üretim) isteğe bağlıdır. İl göstergelerini hesaplamak için gerekli nokta ağırlıkları depoda bulunur.
