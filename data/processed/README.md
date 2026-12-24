# İl-yıl verisi ve göç hızları

[Göç tablosunun](internal_migration_2018_2025.csv) benzersiz anahtarı `year` ile `province_id` çiftidir. Her yıl 81 il vardır. Satırlar önce yıla, ardından il koduna göre sıralıdır. Dosyalar UTF-8 kodlamalıdır. Alan ayracı virgül, ondalık ayracı noktadır.

## Sütunlar

| Sütun | Anlamı | Birim veya biçim |
|---|---|---|
| `year` | Göç döneminin bitiş yılı | 2018–2025 |
| `province_id` | [İl tablosu](provinces.csv) ile ortak anahtar | İki karakterli metin, `01`–`81` |
| `province` | TÜİK tablosundaki il adı | Metin |
| `population` | Dönem sonundaki toplam il nüfusu | Kişi |
| `in_migration` | Başka illerden gelenler | Kişi |
| `out_migration` | Başka illere gidenler | Kişi |
| `net_migration` | Alınan göç ile verilen göçün farkı | Kişi |
| `net_rate_per_1000` | TÜİK’in yayımladığı net göç hızı | Binde (‰) |
| `in_rate_per_1000` | Projede hesaplanan giriş hızı | Binde (‰) |
| `out_rate_per_1000` | Projede hesaplanan çıkış hızı | Binde (‰) |
| `period` | Deprem öncesi, olay yılı, izleyen yıllar | `pre` (2018–2022), `event` (2023), `post` (2024–2025) |

[Kaynak dosyaların](../sources.md) ilkinden 2018–2024, ikincisinden 2025 alındı. Ham tablolarda il kodu sütunu yok. Kodlar, sürümü sabitlenmiş 2025 tablosundaki 81 ilin sırasından üretildi. Diğer yıllar il adına göre eşleştirildi. Başta yer alan sıfırları korumak için CSV okurken `province_id` alanını metin olarak alın.

## Hesaplama

[TÜİK’in net göç hızı tanımındaki](https://veriportali.tuik.gov.tr/tr/press/54082) paydayı iki akış için de kullandık. İl nüfusu $P$, alınan göç $A$, verilen göç $V$ ve net göç $N=A-V$ olsun. Ortak payda $D$ ile giriş hızı $h_A$ ve çıkış hızı $h_V$ aşağıdaki gibi hesaplanır.

$$
D = P - N/2, \qquad
h_A = 1000 A / D, \qquad
h_V = 1000 V / D
$$

Bu ortak payda, iki hızın farkının TÜİK net göç hızına eşit olmasını sağlar. Betik kaynak hızını $1000 N / D$ ile karşılaştırır. Kabul edilen mutlak fark en fazla $10^{-9}$ bindedir. Giriş ve çıkış hızları il nüfusuna göre akış büyüklüğünü ifade eder. Bu hızlardan bir kişinin taşınma olasılığı çıkarılamaz.

### Hatay örneği (2023)

Hatay’ın nüfusu 1.544.640 kişiydi. Başka illerden Hatay’a 37.068 kişi geldi, Hatay’dan başka illere 164.247 kişi gitti. Net göç −127.179 kişi ve ortak payda 1.608.229,5 olur. Giriş hızı binde 23,05, çıkış hızı binde 102,13 olur. Farkları, TÜİK’in yayımladığı net göç hızıyla örtüşür (binde −79,08). CSV’de hesaplar yuvarlanmadan saklanır.

## Toplamları yorumlama

Her il için net göç eşitliği kontrol edilir. Her yıl il nüfusları ve iki göç akışı ayrı ayrı Türkiye satırıyla karşılaştırılır. Bir ildeki çıkış, başka bir ildeki giriştir. Ülke çapında göç eden kişi sayısı için yalnızca bir yönü toplayın. İki yönü toplamak aynı kişiyi iki kez sayar. Bu tablo tek tek hangi iller arasında göç edildiğini göstermez.

## PGA noktalarının il bazında özeti

[Nokta özeti](pga_475_provinces.csv) her ildeki ESHM20 model noktalarını eşit ağırlıkla sayar. İl kodu ve adının yanında `site_count` nokta sayısını, `mean_pga_g` aritmetik ortalamayı, `min_pga_g` ve `max_pga_g` ise en küçük ve en büyük nokta değerlerini verir. Birim g’dir. Bu tabloyu [il haritası](../../docs/pga_475_provinces.svg) için ürettik. [Ana harita](../../docs/pga_475.svg) doğrudan model noktalarını kullanır.

## Nüfus ağırlıklı gösterge ve birleşik panel

[Analiz tablosu](analysis_dataset.csv), göç panelinin bütün satır ve sütunlarına aşağıdaki ilk iki göstergeyi ekler. [İl göstergeleri tablosu](earthquake_hazard.csv) il başına bir satır içerir. İki tablo `province_id` alanıyla eşleşir. Bir il için PGA sekiz yıl boyunca aynıdır.

| Sütun | Anlamı |
|---|---|
| `pga_475_g` | Ana gösterge. 2022’de nüfusu bilinen hücrelerdeki ESHM20 PGA değerlerinin nüfus ağırlıklı ortalaması, g |
| `pga_475_interior_g` | Yalnızca merkezi tek il geometrisine düşen hücrelerle hesaplanan ortalama, g |
| `abs_diff_g` | İki ortalamanın mutlak farkı, g. Yuvarlamadan önce hesaplanır |
| `pga_sites` | İlde pozitif nüfus ağırlığı alan farklı ESHM20 nokta sayısı |
| `weighted_population` | Hesaba giren hücre nüfuslarının toplamı, kişi |
| `adnks_2022` | TÜİK göç panelindeki 2022 yıl sonu il nüfusu, kişi |
| `weight_to_adnks_pct` | Hücre nüfuslarının toplamının 2022 il nüfusuna yüzdesel oranı. Coğrafi eşleme ve kapsam farkları nedeniyle %100’ü aşabilir |

[Kalite tablosunda](../quality/grid_matching_2022.csv) `positive_cells` ve `masked_cells` sırasıyla nüfusu pozitif ve değeri gizli hücre sayılarını verir. `outside_*` il geometrilerinin dışında kalan, `tied_*` en yakın il için eşitlik oluşan pozitif hücreleri gösterir. Bu iki küme kesişebilir. `boundary_population` iki kümenin birleşimindeki nüfusu tek kez sayar. `max_border_km` ve `max_pga_km` pozitif hücrelerden seçilen il geometrisine ve PGA noktasına en büyük uzaklıklardır.

[Toplulaştırılmış ağırlıklardaki](../interim/tuik_2022_weights.csv.gz) `site_index`, [sabitlenmiş ESHM20 yanıtının](../raw/eshm20/eshm20_pga_475.json.gz) `points` dizisindeki sıfır tabanlı konumdur. Her il ve nokta çiftinin `population` değeri toplam ağırlığı, `boundary_population` değeri duyarlılık hesabında çıkarılan kısmı verir. Nokta sırası korunmalıdır.
