# Göç değişimi, deprem bölgesi ve PGA sonuçları

[Analiz raporu](../../docs/migration_analysis.md) · [Kaynak panel](../processed/analysis_dataset.csv) · [Hız formülleri](../processed/README.md)

Hızların birimi binde (‰), dönem farklarının birimi binde puandır. CSV alan ayracı virgül, ondalık ayracı noktadır. `province_id` iki karakterli metin olarak okunur.

| Dosya | Satır birimi | İçerik |
|---|---|---|
| [annual_profile.csv](annual_profile.csv) | 8 takvim yılı | `movers` iller arası göç eden kişi sayısıdır. `in_mean` ve `out_mean` 81 ilin basit hız ortalamalarıdır. |
| [province_changes.csv](province_changes.csv) | 81 il | İl kimliği, bölgesi, iki PGA göstergesi, dönem hızları ve farkları |
| [period_summary.csv](period_summary.csv) | 2 dönem × 2 yön | 81 il için hız ortalamaları, değişimlerin ortalaması ve medyanı, artan, azalan ve değişmeyen il sayısı |
| [pga_tests.csv](pga_tests.csv) | 2 dönem × 2 yön | Doğrusal ilişki, belirsizlik ve duyarlılık hesapları |

## İl satırlarını okuma

`in` alınan, `out` verilen göçü gösterir. `pre` 2018–2022 ortalaması, `pre_no_2020` aynı dönemin 2020 hariç ortalamasıdır. `2023` tek yılı, `2024_2025` iki yılın aritmetik ortalamasını ifade eder. `delta` sütunları her ilin kendi `pre` değeri çıkarılarak hesaplanır. Örneğin `out_delta_2023`, `out_2023` eksi `out_pre` değeridir. Sonuçları kaydederken sekiz ondalığa yuvarladık.

## Model tablosu

| Alan | Anlamı |
|---|---|
| `period`, `flow`, `n`, `clusters` | Karşılaştırma dönemi, yönü, il ve bölge sayıları |
| `intercept`, `beta_per_01g` | Sabit terim ve il ortalaması PGA’da 0,10 g fark başına eğim. Sabit terim gözlenen PGA aralığı dışında kalır. |
| `se_cr1`, `ci_low`, `ci_high` | İBBS Düzey 2 kümeleriyle düzeltilmiş eğim standart hatası ve ayrı ayrı %95 güven aralığı sınırları |
| `p_raw`, `p_holm` | İki taraflı ham p değeri ve dört ana sınama için Holm düzeltmesi |
| `r_squared`, `spearman_rho` | Modelin açıkladığı varyans payı ve betimsel Spearman sıra korelasyonu |
| `beta_no_2020` | Yalnızca referanstan 2020 çıkarılınca hesaplanan eğim |
| `beta_population_pga` | Yalnızca PGA göstergesi nüfus ağırlıklı olanla değiştirilince hesaplanan eğim. Her ilin modele ağırlığı yine eşittir. |
| `beta_drop_min`, `beta_drop_max` | Her seferinde bir bölge çıkarılarak hesaplanan 26 eğimin en küçüğü ve en büyüğü |
| `dropped_min`, `dropped_max` | Bu iki uç değerde dışarıda bırakılan bölgelerin kodları |

## Deprem bölgesi ile diğer illerin karşılaştırması

[Sonuçlar, varsayımlar ve haritalar](../../docs/earthquake_migration.md) · [Kapsam kaynağı](../sources.md#şubat-2023-depremleri-için-il-grubu)

| Dosya | Satır birimi | Alanlar |
|---|---|---|
| [earthquake_groups.csv](earthquake_groups.csv) | 81 il | İl kodu, adı, İBBS Düzey 2 kodu ve gösterge. `affected` SBB’nin 11 ili için 1, diğer 70 ilde 0. |
| [group_trends.csv](group_trends.csv) | 2 yön × 8 yıl | `affected_mean` ve `other_mean` yıllık grup ortalamaları (‰). `gap` ilk ortalamadan ikincisinin çıkarılmasıyla bulunan fark. |
| [pretrends.csv](pretrends.csv) | 2 yön × 5 kontrol | `comparison` alanında `linear_slope` 2018–2022 eğim farkını (binde puan/yıl), `YYYY_vs_2022` ilgili yıldaki grup farkı eksi 2022 grup farkını (binde puan) gösterir. |
| [did_results.csv](did_results.csv) | 2 dönem × 2 yön | Her grup için ortalama değişim, farkların farkı ve duyarlılık hesapları (binde puan). |

| Alan | Yorum |
|---|---|
| `n_affected`, `n_other`, `clusters`, `affected_clusters` | SBB grubu ve karşılaştırma grubu il sayıları, toplam bölge sayısı ve SBB grubundan en az bir il içeren bölge sayısı. |
| `affected_change`, `other_change` | İlgili dönemin yıllık ortalaması eksi 2018–2022 ortalaması, her il eşit ağırlıklı. |
| `estimate` | Ana tabloda `affected_change` eksi `other_change`. Ön dönem tablosunda ilgili karşılaştırmanın grup farkı. |
| `se_cr2`, `df`, `ci_low`, `ci_high` | Bölgeye göre kümelenmiş CR2 standart hatası, Satterthwaite serbestlik derecesi ve noktasal %95 güven aralığı. |
| `p_raw`, `p_holm` | Çift taraflı ham ve Holm düzeltmeli p değeri. 4 ana sınama ve 10 ön dönem kontrolü ayrı ailelerdir. |
| `trend_adjusted`, `trend_low`, `trend_high` | İlin 2018–2022 eğilimi sürseydi beklenen hızdan sapmaların grup farkı ve bu farkın %95 aralığı. |
| `no_2020`, `vs_2022` | Referanstan 2020 çıkarıldığında ve yalnız 2022 referans alındığında farkların farkı. |
| `separate_regions` | SBB grubundaki illerle aynı İBBS bölgesini paylaşan üç karşılaştırma ili çıkarıldığında farkların farkı (11 ve 67 il). |
| `drop_min`, `drop_max`, `omitted_min`, `omitted_max` | Tek tek 26 bölgenin çıkarıldığı hesaplarda en küçük ve en büyük fark ile çıkarılan bölge kodları. |
