# 6 Şubat depremleri ve iller arası göç

[İl grupları](../data/analysis/earthquake_groups.csv) · [Yıllık ortalamalar](../data/analysis/group_trends.csv) · [Ön dönem kontrolleri](../data/analysis/pretrends.csv) · [Model sonuçları](../data/analysis/did_results.csv) · [Veri sözlüğü](../data/analysis/README.md)

**2023’te deprem bölgesindeki 11 ilin ortalama göç verme hızı 33,38‰’den 60,21‰’ye çıktı.** Diğer 70 ilde bu hız 44,11‰’den 46,42‰’ye yükseldi. 2018–2022 ortalamasına göre artışlar arasındaki fark **24,53 binde puandı**. Bu büyük farkın güven aralığı geniş ve sıfırı içeriyor.

2024–2025’te iki grubun göç verme hızları önceki beş yılın ortalamalarına yaklaştı. Aynı dönemde göç alma hızları arasındaki fark daraldı. Bu daralmanın önemli bir kısmı diğer 70 ildeki düşüşten kaynaklanıyor.

![2018–2025 yıllarında 11 ve 70 ilin göç alma ve verme hızları. 11 ilde 2023 yılında göç verme hızı 60,21‰’ye çıktı.](group_trends.svg)

## İller ve dönemler

[Strateji ve Bütçe Başkanlığı raporunun yönetici özetinde](https://www.sbb.gov.tr/wp-content/uploads/2024/02/Kahramanmaras-ve-Hatay-Depremleri-Yeniden-Imar-ve-Gelisme-Raporu-1.pdf#page=8) belirtilen Adana, Adıyaman, Diyarbakır, Elazığ, Gaziantep, Hatay, Kahramanmaraş, Kilis, Malatya, Osmaniye ve Şanlıurfa’yı birlikte ele aldık. Bu kapsam Şubat 2023’teki depremleri içeriyor. Grubu belirlerken göç sonuçlarını veya [uzun dönemli PGA değerlerini](migration_analysis.md) kullanmadık.

Her il için [TÜİK kayıtlarından hesaplanan yıllık hızların](../data/processed/README.md) 2018–2022 ortalamasını aldık. Bu ortalamayı aynı ilin 2023 hızından ve 2024–2025 yıllık ortalamasından ayrı ayrı çıkardık. İller ve her dönem içindeki yıllar eşit ağırlıklı. Bu yaklaşım ortalama bir ildeki değişimi gösteriyor. Yıllık veriler 6 Şubat öncesindeki haftaları 2023’ün kalanından ayırmıyor.

## Dört karşılaştırma

**Farkların farkı (DiD)**, 11 ilin ortalama değişiminden diğer 70 ilin ortalama değişiminin çıkarılmasıyla elde edilir. Örneğin 2023’te göç verme hızı ilk grupta 26,84, ikinci grupta 2,31 binde puan yükseldi. İki artış arasındaki fark 24,53 puandır. Tüm hesapları yuvarlamadan önce yaptık.

| Dönem | Göç | 11 ilde değişim | 70 ilde değişim | Farkların farkı | %95 güven aralığı | Holm p |
|---|---|---:|---:|---:|---:|---:|
| 2023 | Alınan | +10,60 | +14,89 | −4,29 | −12,59 ile +4,00 | 0,471 |
| 2023 | Verilen | +26,84 | +2,31 | **+24,53** | −0,92 ile +49,99 | 0,168 |
| 2024–2025 | Alınan | +2,31 | −6,56 | **+8,87** | +4,27 ile +13,48 | 0,019 |
| 2024–2025 | Verilen | −1,17 | −1,69 | +0,53 | −1,59 ile +2,65 | 0,544 |

Değişim, fark ve aralıklar binde puan cinsindendir. Pozitif fark, 11 ilde daha büyük bir artış veya daha küçük bir düşüş olduğunu gösterir. Örneğin 2024–2025’te ilk grubun ortalama göç alma hızı 31,67‰, diğer grubunki 37,68‰ oldu. İlk grupta değişim daha yüksek olsa da seviye hâlâ daha düşüktü.

**Yalnızca 2024–2025 göç alma farkı**, dört karşılaştırma için Holm düzeltmesinden sonra %5 düzeyinde anlamlı çıktı. Önceki eğilimlerin nasıl ele alındığı bu bulguyu değiştiriyor.

![İki dönemde alınan ve verilen göç için farkların farkı ve ayrı ayrı yüzde 95 güven aralıkları. Kareler önceki eğilimin uzatıldığı senaryoyu gösteriyor.](did_intervals.svg)

## Depremden önce gruplar paralel ilerliyor muydu?

Göç alma hızında 11 il ile diğer 70 il arasındaki fark 2018’de −23,03, 2020’de −8,75, 2022’de −13,67 binde puandı. Bu oynaklık, grupların deprem olmasaydı aynı hızda değişeceği varsayımını belirsiz kılıyor.

Her il için 2018–2022 yıllarına bir doğru uydurduk. Grupların ortalama eğimleri arasındaki fark göç almada yılda +1,61 binde puan (%95 GA −0,84 ile +4,07), göç vermede +0,51 puan (%95 GA −1,35 ile +2,37) oldu. Ayrıca her yön için 2018–2021 yıllarındaki grup farklarını 2022’deki farkla tek tek karşılaştırdık. Göç almada 2020 ve göç vermede 2021 için ham p değerleri 0,05’in altındaydı. [On ön dönem kontrolünün](../data/analysis/pretrends.csv) hiçbiri kendi Holm düzeltmesinden sonra bu eşiğin altında kalmadı. Beş yıllık veride bu sonuç [paralelliği kanıtlamaz](https://doi.org/10.1257/aeri.20210236).

**Önceki doğrusal eğilimler sürseydi ne olurdu?** Her ilin beş yıllık doğrusunu 2023’e ve 2024–2025’e uzattık. Gerçekleşen hızla bu tahmin arasındaki farkları iki grupta karşılaştırdık. Göç alma için 2024–2025 farkı **+8,87’den +1,61’e** indi (%95 GA −7,69 ile +10,90). Göç verme için 2023 farkı +23,00 puanda kaldı (%95 GA −4,14 ile +50,14). Bu hesap, kısa bir ön dönemdeki eğilimin devam edeceğini varsayan bir duyarlılık kontrolüdür.

## İl dağılımı ve haritalar

Her haritada üstte alınan, altta verilen göç hızındaki değişim var. İki dönemde renk eşikleri aynı. Lacivert çizgiler 11 ilin sınırlarını gösteriyor. Renkleri [il bazındaki değişimlerden](../data/analysis/province_changes.csv) ürettik. Sayılar binde puan cinsindendir. Bir sınıfın alt sınırı o sınıfa dahildir.

### 2023

11 ilin 10’unda ve diğer 70 ilin 58’inde göç verme hızı yükseldi. İlk gruptaki artışların büyüklüğü iller arasında çok farklıydı. Malatya’da +93,93, Hatay’da +76,68, Kahramanmaraş’ta +43,73 ve Adıyaman’da +42,63 puana ulaştı. 11 ilin ortalama değişimi +26,84, medyanı +8,30 puandı.

![2023’te 81 ilin aldığı ve verdiği göç hızlarının 2018–2022 ortalamasından farkı](migration_2023.svg)

### 2024–2025

Göç alma hızı deprem bölgesindeki **11 ilin yalnızca 5’inde** ve diğer 70 ilin 4’ünde kendi referansını aştı. İlk gruptaki en büyük artışlar Hatay, Malatya, Kahramanmaraş ve Adıyaman’da görüldü. Bu dördü 2023’te de göç verme hızının en fazla yükseldiği illerdi. Kayıtlar yıllar arasında kişileri eşleştirmediği için kaç kişinin geri döndüğünü belirleyemiyoruz.

![2024–2025 yıllık ortalamasında 81 ilin aldığı ve verdiği göç hızlarının 2018–2022 ortalamasından farkı](migration_2024_2025.svg)

## Belirsizlik ve sağlamlık

- **Model.** Her dönem ve göç yönü için 81 il değişimini sabit terim ve 11 il göstergesi üzerine en küçük karelerle tahmin ettik. Gösterge katsayısı yukarıdaki farkların farkına eşittir. Dengeli panelde il ve yıl sabit etkileriyle, 11 il göstergesinin 2023 ve 2024–2025 dönemleriyle iki ayrı etkileşimi de aynı nokta tahminlerini verir.
- **Bölgesel bağımlılık.** 26 İBBS Düzey 2 bölgesine göre kümeledik. 11 ilin yalnızca beş bölgede toplanması nedeniyle [CR2 düzeltmesini ve Satterthwaite yaklaşımını](https://arxiv.org/abs/1601.01981) kullandık. Birim çalışma kovaryansıyla etkin serbestlik derecesi 4,63 oldu. Güven aralıkları model temellidir ve her tahmin için ayrı hesaplanmıştır. Holm düzeltmesi iki taraflı p değerlerine uygulanır. Az sayıda bölge nedeniyle belirsizlik tahminleri yaklaşıktır.
- **Referans ve bölge seçimi.** 2020’yi çıkarınca 2023 göç verme farkı +24,46, yalnız 2022’yi referans alınca +24,68 puandı. Her defasında bir İBBS bölgesini çıkardığımızda +17,28 ile +29,86 arasında kaldı. 2024–2025 göç alma farkı için aynı aralık +7,61 ile +9,51 oldu. Aynı İBBS bölgesini paylaşan Mersin, Bingöl ve Tunceli’yi karşılaştırma grubundan çıkarınca iki fark sırasıyla +24,59 ve +8,76 oldu.
- **Yorum sınırı.** Bir ilden ayrılan kişi başka bir ilin aldığı göçe katılır. Diğer 70 il de depremlerden kaynaklanan hareketliliğe maruz kalabilir. Ortak şoklar, grupların önceden farklı seyretmesi ve bölgeler arası bağlantılar nedeniyle sonuçları gözlenen göreli değişimler olarak yorumluyoruz. Depremin tek başına neden olduğu göçü bu karşılaştırmadan ayıramıyoruz.

[Yeniden üretim adımları](../README.md#veriyi-yeniden-üretme) · [Hesaplama kodu](../scripts/analyze_did.py) · [Testler](../tests/test_did.py)
