# Türkiye İç Göç Atlası

Türkiye’nin 81 ilinde 2018–2025 yıllarındaki iç göçü inceleyen İstatistiksel Veri Analizi dönem projesi.

[İl-yıl verisi](data/processed/internal_migration_2018_2025.csv) · [İl kodları](data/processed/provinces.csv) · [Veri sözlüğü ve hesaplamalar](data/processed/README.md) · [TÜİK kaynakları](data/sources.md)

## Araştırma sorusu

6 Şubat 2023 depremleri öncesinde ve sonrasında, deprem riski yüksek illerin aldığı ve verdiği göç hızlarında istatistiksel olarak anlamlı bir değişim meydana gelmiş midir?

Bu başlangıç sorusundaki “risk” kavramı, seçilecek göstergeye bağlı. [ESHM20 yöntem önerisi](docs/earthquake_hazard.md), göç hızlarındaki değişimi uzun dönemli deprem tehlikesine göre incelemenin sınırlarını açıklıyor. Mevcut panelde yalnızca TÜİK verileri ve bunlardan türetilen alanlar var.

## Veri kapsamı

[İki özgün TÜİK tablosundan](data/raw/tuik/migration/) her il ve yıl için bir satır üretildi. Giriş ve çıkış hızları ayrı hesaplandı. Böylece net göçün birbirine yakın olduğu illerde bile iki yöndeki hareketler karşılaştırılabilir.

| Dönem | Yıllar | İl-yıl sayısı |
|---|---|---:|
| Deprem öncesi | 2018–2022 | 405 |
| Depremlerin gerçekleştiği takvim yılı | 2023 | 81 |
| İzleyen iki yıl | 2024–2025 | 162 |
| **Toplam** | **2018–2025** | **648** |

Yıllık kayıtlar 6 Şubat gününü kesin bir sınır olarak ayırmaya veya kişilerin göç kararlarının nedenini tek başına belirlemeye elverişli değildir.

## Veriyi yeniden üretme

Python 3.10 veya üzeriyle depo kökünde çalıştırın. Ham dosyalar depoda olduğu için üretim sırasında internet bağlantısı gerekmez.

```bash
python -m pip install -r requirements.txt
python scripts/build_migration.py
python scripts/build_migration.py --check
python -m unittest discover -s tests -v
```

[Python betiği](scripts/build_migration.py) önce iki Excel dosyasının SHA-256 özetlerini, ardından il listelerini, nüfusları, göç sayılarını ve net göç hızlarını denetler. Kontroller geçince iki CSV’yi yeniler. Yalnızca doğrulama yapmak için `--check` kullanın. Bu seçenek depodaki CSV’leri yeniden hesaplanan içerikle karşılaştırır ve dosyaları değiştirmez.
