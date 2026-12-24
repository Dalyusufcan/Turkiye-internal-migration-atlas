# Göç değişimi ve PGA sonuçları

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
