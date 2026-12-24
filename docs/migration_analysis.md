# Deprem tehlikesi ve iller arası göç

[11 il ve 70 il karşılaştırması](earthquake_migration.md) · [İl bazında değişimler](../data/analysis/province_changes.csv) · [Yıllık özet](../data/analysis/annual_profile.csv) · [Dönemler](../data/analysis/period_summary.csv) · [Model sonuçları](../data/analysis/pga_tests.csv) · [Yöntem ve değişkenler](../data/analysis/README.md)

**2023’te alınan göç hızı 81 ilin tamamında, verilen göç hızı ise 68 ilde kendi 2018–2022 ortalamasını aştı.** 2024–2025 ortalamasında bu sayılar sırasıyla 9 ve 18’e indi. Dört karşılaştırmanın hiçbirinde göç hızındaki değişim ile ilin uzun dönemli deprem tehlikesi arasında %5 düzeyinde istatistiksel olarak anlamlı bir doğrusal ilişki saptamadık.

![Dört karşılaştırmada ortalama göç hızı değişimi ve 0,10 g başına eğim tahminleri](migration_results.svg)

## İllerin aldığı ve verdiği göç nasıl değişti?

Önce her ilin yıllık hızlarının 2018–2022 ortalamasını hesapladık. Bu değeri aynı ilin 2023 hızından ve 2024–2025 ortalamasından ayrı ayrı çıkardık. Tabloda her il aynı ağırlığa sahip. Hızlar binde (‰), farklar aynı ölçekte puan olarak verildi.

| Dönem | Göç yönü | 2018–2022 | Dönem ortalaması | Ortalama fark | Medyan fark | Artan / azalan il |
|---|---|---:|---:|---:|---:|---:|
| 2023 | Alınan | 42,22 | 56,52 | +14,31 | +12,48 | 81 / 0 |
| 2023 | Verilen | 42,65 | 48,29 | +5,64 | +3,14 | 68 / 13 |
| 2024–2025 | Alınan | 42,22 | 36,86 | −5,36 | −4,31 | 9 / 72 |
| 2024–2025 | Verilen | 42,65 | 41,03 | −1,62 | −2,22 | 18 / 63 |

Farkları yuvarlamadan önce hesapladık. Türkiye’de her iç göç bir ile giriş, diğerinden çıkış olarak sayılır. Ülke genelinde giriş ve çıkış sayıları eşittir. İllerin paydaları farklı olduğu için il hızlarının basit ortalamaları farklı olabilir. Tablodaki ortalamalar ülke nüfusuna göre hesaplanan hızlar değildir.

**2024 ve 2025 farklılaştı.** Verilen göç hızının il ortalaması 2024’te 43,87‰, 2025’te 38,19‰ oldu. Referans döneme göre fark sırasıyla +1,22 ve −4,46 puandı. İki yılı birlikte özetleyen −1,62 puanlık sonuç bu yön değişimini gizliyor.

## En büyük çıkış artışları hangi illerdeydi?

Aşağıdaki dört il, 2023’te verilen göç hızının referans döneme göre en fazla yükseldiği illerdir. Sıralamayı gözlenen değişime göre yaptık. Bu illeri modelde ayrı bir grup olarak kullanmadık.

| İl | Ortalama PGA (g) | 2018–2022 verilen göç (‰) | 2023 (‰) | 2023 farkı | 2024–2025 farkı |
|---|---:|---:|---:|---:|---:|
| Malatya | 0,256 | 38,18 | 132,10 | +93,93 | +1,91 |
| Hatay | 0,313 | 25,45 | 102,13 | +76,68 | +4,83 |
| Kahramanmaraş | 0,262 | 28,19 | 71,92 | +43,73 | −2,21 |
| Adıyaman | 0,294 | 35,71 | 78,33 | +42,63 | −2,72 |

Aynı dört il, 2024–2025’te **alınan göç hızının** referans döneme göre en fazla arttığı dört il oldu. Hatay’da artış 11,00, Malatya’da 8,74, Kahramanmaraş’ta 6,09 ve Adıyaman’da 5,25 puandı. Veriler kişileri zaman içinde izlemiyor. Bu nedenle gelenlerin daha önce ayrılan kişiler olup olmadığını belirleyemiyoruz.

![81 ildeki PGA ve dönem farkları. Her nokta bir ili gösterir](migration_scatter.svg)

## Tehlike düzeyi ile ilişki

Göç verisi il düzeyinde olduğu için [ESHM20 model noktalarını](earthquake_hazard.md) il sınırları içinde eşit ağırlıkla ortaladık. 8.111 noktanın her biri yalnızca bir ilin ortalamasında kullanıldı. Ana modellerde nüfus ağırlığı kullanmadık. PGA’yı sürekli değişken olarak ele aldık.

Her karşılaştırmada 81 il gözlemiyle sabit terimli doğrusal regresyon kurduk. Eğim, il ortalaması PGA değeri **0,10 g daha yüksek** olan bir ilde göç hızındaki değişimin kaç binde puan farklı olmasının beklendiğini gösterir. Aynı ilde zamanla değişen bir PGA’yı ölçmüyoruz.

| Dönem | Göç yönü | Eğim | %95 güven aralığı | Ham p | Holm p | R² |
|---|---|---:|---:|---:|---:|---:|
| 2023 | Alınan | −1,33 | −3,63 ile +0,97 | 0,244 | 0,731 | 0,0109 |
| 2023 | Verilen | +2,81 | −1,03 ile +6,65 | 0,144 | 0,576 | 0,0232 |
| 2024–2025 | Alınan | +0,26 | −1,59 ile +2,10 | 0,776 | 1,000 | 0,0010 |
| 2024–2025 | Verilen | −0,16 | −0,99 ile +0,67 | 0,694 | 1,000 | 0,0014 |

En yüksek açıklama oranı 2023’te verilen göç hızında görüldü. Bu model iller arasındaki değişkenliğin yaklaşık %2,3’ünü açıklıyor. 0,10 g başına +2,81 puanlık eğim tahmininin güven aralığı hem negatif hem pozitif değerler içeriyor. İlişkinin yönü ve büyüklüğü belirsiz.

### Hesap ve varsayımlar

İl $i$ ve dönem $d$ için göç hızı farkını $\Delta h_{i,d}$ ile gösterdik. Giriş ve çıkış için modeli ayrı ayrı kurduk.

$$
\Delta h_{i,d}=\alpha_d+\beta_d\frac{\mathrm{PGA}_i}{0{,}10\,g}+\varepsilon_{i,d}.
$$

- Her modelde $H_0: \beta_d=0$ hipotezini iki taraflı sınadık. Dört sınama için aile düzeyinde %5 hata eşiği ve [Holm düzeltmesi](https://stat.ethz.ch/R-manual/R-devel/RHOME/library/stats/html/p.adjust.html) kullandık. Güven aralıkları her model için ayrı hesaplandı.
- [TÜİK il dosyasındaki](../data/sources.md) 26 İBBS Düzey 2 bölgesine göre [kümelenmiş standart hata](https://www.econ.ucdavis.edu/faculty/cameron/research/Cameron_Miller_JHR_2014_July_09.pdf) kullandık. CR1 varyans düzeltmesi $\frac{26}{25}\frac{80}{79}$, t dağılımının serbestlik derecesi 25’tir. Bu hesap aynı bölgedeki illerin hata terimlerinin ilişkili olmasına izin verir.
- Türkiye’nin 81 ili de kapsamda. Gözlenen dönem farkları doğrudan bu illeri betimler. Güven aralıkları ve p değerleri doğrusal modele ve bölgeler arası bağımsızlık varsayımına bağlı yaklaşık sonuçlardır. Sınırlı küme sayısı ve bölge sınırlarını aşan göç hareketleri belirsizlik hesabını etkileyebilir.

## Duyarlılık kontrolleri

Eğimleri üç değişiklikle yeniden hesapladık. Önce 2020’yi referanstan çıkardık. Ardından yalnızca karşılaştırma amacıyla 2022 nüfusuyla ağırlıklandırılmış PGA’yı kullandık. Son olarak her seferinde 26 bölgeden birini dışarıda bıraktık. Bu kontrollerin her birinde diğer seçimleri ana modeldeki gibi tuttuk.

| Dönem | Göç yönü | Ana eğim | 2020 hariç | Nüfus ağırlıklı PGA | Bir bölge çıkarılınca en düşük / en yüksek |
|---|---|---:|---:|---:|---:|
| 2023 | Alınan | −1,33 | −1,34 | −2,06 | −1,86 / −0,92 |
| 2023 | Verilen | +2,81 | +2,78 | +2,18 | +1,30 / +3,62 |
| 2024–2025 | Alınan | +0,26 | +0,25 | +0,52 | −0,44 / +0,54 |
| 2024–2025 | Verilen | −0,16 | −0,19 | −0,25 | −0,45 / +0,07 |

2023’te verilen göç için TR63 bölgesini (Hatay, Kahramanmaraş, Osmaniye) çıkarınca eğim +2,81’den +1,30’a indi. 2024–2025’te her iki yönün eğimi de çıkarılan bölgeye göre işaret değiştirebiliyor. Bunlar tahminlerin duyarlılığını gösterir. Ana hipotez kararları yalnızca ilk dört sınamaya dayanır.

## Bulguların sınırı

ESHM20 uzun dönemli sarsıntı tehlikesini modeller. 6 Şubat 2023’teki gerçek sarsıntı ve hasar bu çalışmada ölçülmedi. Yıllık göç verisi deprem gününü ayırmaya, göç nedenlerini saptamaya veya olayın nedensel etkisini hesaplamaya elverişli değil. Dolayısıyla sonuçlar depremlerin göç üzerinde etkisi olmadığı şeklinde yorumlanamaz.

[Veri kaynakları ve atıflar](../data/sources.md) · [Analiz kodu](../scripts/analyze_migration.py) · [Yeniden üretim](../README.md#veriyi-yeniden-üretme)
