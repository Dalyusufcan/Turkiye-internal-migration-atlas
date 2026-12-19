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
