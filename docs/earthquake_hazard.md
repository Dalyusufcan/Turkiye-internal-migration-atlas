# Türkiye’de deprem tehlikesi

[Nokta özeti](../data/processed/pga_475_provinces.csv) · [Nüfus ağırlıklı il tablosu](../data/processed/earthquake_hazard.csv) · [Birleşik analiz verisi](../data/processed/analysis_dataset.csv) · [Kaynaklar ve atıf](../data/sources.md)

## Gösterge ne anlama geliyor?

[ESHM20](https://www.efehr.org/earthquake-hazard/hazard-map/) için referans kaya koşullarında 50 yılda aşılma olasılığı %10 olan en büyük yer ivmesini (PGA) seçtik. Bu düzey yaklaşık 475 yıllık dönüş periyoduna karşılık gelir. Birim, yerçekimi ivmesinin katıdır (g). Örneğin 0,30 g, yerçekimi ivmesinin %30’u demektir.

Aşılma olasılığı her model noktası için tanımlanır. İl ortalamasına aynı olasılığı atamak doğru olmaz. [Deprem riski](https://www.efehr.org/explore/Questions-answers/) ayrıca maruziyet ve kırılganlığa bağlıdır. Bu bölgesel model bir binanın güvenliğini veya 6 Şubat 2023’te gerçekleşen sarsıntıyı belirlemez.

## Noktalardaki PGA

![ESHM20 model ızgarasında PGA değerleri](pga_475.svg)

Türkiye ve çevresi için [kaynak dosyada](../data/raw/eshm20/eshm20_pga_475.json.gz) 10.680 nokta var. Her noktanın çevresine enlem ve boylamda ±0,05° uzanan bir hücre çizdik. Türkiye sınırıyla kesişen 8.600 hücreyi ülke sınırında kırptık. Her hücrede noktanın özgün PGA değerini kullandık. Nüfusa göre ağırlıklandırma, komşu noktalar arasında değer tahmini veya yumuşatma yapmadık.

Renk ölçeği 0–0,80 g arasındadır. SVG’yi tarayıcıda açıp hücrenin üzerine gelince üç ondalıklı değer görünür. Hücrenin `s` ile başlayan kimliğindeki sayı, kaynak dosyanın `points` dizisindeki sıfır tabanlı sıradır.

## İl karşılaştırması

![İllere göre PGA noktalarının aritmetik ortalaması](pga_475_provinces.svg)

İl özetine yalnızca merkezi bir il sınırı içinde kalan 8.111 noktayı aldık. Kıyı ve ülke sınırlarında merkezi dışarıda kalan 489 hücrenin bir bölümü haritada görünür. Bu hücreler il özetine girmez. Bir hücre iki ili kestiğinde merkezinin bulunduğu ilde bir kez sayılır.

[İl tablosunda](../data/processed/pga_475_provinces.csv) her noktanın ağırlığı eşittir. Enlemle birlikte hücrelerin yüzölçümü değiştiği için bu basit ortalama tam bir alan ortalaması da vermez. İstanbul örneğinde 60 noktanın ortalaması 0,243 g, en düşük değer 0,109 g ve en yüksek değer 0,438 g’dir. İl ortalaması yerel farklılıkları gizleyebilir.

Etiketler il ortalamasını iki ondalıkla, renkler etiket yuvarlamasından önceki değeri gösterir. [İl haritasını](pga_475_provinces.svg) indirip tarayıcıda açtığınızda bir ilin üzerine gelerek veya Tab tuşuyla o ile geçerek il adını ve üç ondalıklı ortalamayı görebilirsiniz.

ESHM20 © 2020 ETH Zurich, [Danciu vd. (2021)](https://doi.org/10.12686/a15), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). İki haritada da [TÜİK il sınırlarını](https://cip.tuik.gov.tr/) kullandık.

## Göç analizi için ayrı gösterge

[Nüfus ağırlıklı ek harita](pga_475_population.svg) insanların yaşadığı konumlardaki PGA değerlerine daha fazla ağırlık verir. Göç panelindeki iki PGA sütunu bu hesaba dayanır. Bu ek haritanın renk ölçeği 0–0,60 g arasındadır.

2022, olaydan önceki son tam takvim yılıdır. [TÜİK’in 1 km² nüfus gridlerini](https://www.tuik.gov.tr/media/announcements/Grid_duzey_nufus_ist_TR.pdf) sabit tutmak, deprem sonrasında gerçekleşen göçün göstergeyi değiştirmesini önler.

1. Portalın 2022 toplam nüfus katmanında, genelleştirilmiş Türkiye sınırları ve çevresindeki 5 km Web Mercator tamponuyla kesişen 1.004 harita parçası incelendi. Sınır geometrisiyle kesişmeyen altı dış parçada veri dönmedi. Kalan 998 parçanın özetleri kaydedildi.
2. Parçaların tamponlarında aynı hücre tekrar görünebilir. Tam dörtgenlerden elde edilen merkezler Web Mercator’dan (EPSG:3857) Avrupa eş alanlı izdüşümüne (EPSG:3035) taşındı. Her eksende 1 km’lik karenin merkezine göre sapmanın 10 m altında olduğu doğrulandı. Kimlik, merkez ve nüfus birlikte kontrol edilerek tekrarlar kaldırıldı. 0–786.469 aralığındaki her kimliğin tam geometrisi bulundu.
3. Sıfır nüfuslu 586.130 hücre ağırlık taşımıyor. TÜİK’in değer göstermediği 52.581 hücre (`-9999`) ayrıca sayıldı ve bunlara nüfus tahmin edilmedi. Geriye nüfusu bilinen ve pozitif olan **147.759 hücre** kaldı.
4. Portalın il geometrilerindeki kesişim hataları onarıldı. Hücre merkezi hangi il geometrisine düşüyorsa nüfus o ile atandı. İl dışında kalan merkezler en yakın geometriye bağlandı. Eşit uzaklıkta küçük il kodu seçildi. Sınırı kesen bir hücredeki kişiler için ayrı adres bilgisi kullanılmadı.
5. Her merkez için en yakın ESHM20 noktası küre üzerinde bulundu. Arama birim küre üzerindeki kiriş uzunluğuna, raporlanan mesafe büyük daire yayına dayanır. Pozitif hücrelerin tamamı eşleşti. En büyük merkez–PGA uzaklığı 7,0725 km, il geometrisine en büyük uzaklık 6,6508 km oldu. Betik, iki mesafeden biri 10 km’yi aşarsa durur. Bu sınır kalite denetimi içindir.

İl $i$ içinde nüfusu yayımlanmış pozitif hücrelerin kümesi $C_i$, hücre nüfusu $w_j$ ve en yakın noktadaki PGA değeri $a_j$ olsun. Ana göstergeyi şöyle hesapladık.

$$
H_i = \frac{\sum_{j \in C_i} w_j a_j}{\sum_{j \in C_i} w_j}
$$

Aynı il ve model noktasına düşen ağırlıklar toplanınca 9.202 il–nokta çifti elde edildi. Bu toplama işlemi ortalamayı korur ve ham harita parçaları olmadan yeniden hesaplamaya olanak verir.

## Kapsam ve duyarlılık

Hesapta kullanılan hücre nüfuslarının toplamı 84.303.321 kişidir. Bu sayı 2022 ADNKS toplamının (85.279.553) %98,86’sına denk gelir. İki kaynağın kapsamı farklı olabilir. TÜİK [2022 gridlerinin oluşturulmasında hanehalkı nüfusunu](https://veriportali.tuik.gov.tr/Bulten/Index?p=Kent-Kir-Nufus-Istatistikleri-2022-49755) açıklar. Gizli hücreler, kıyı çizgisinin sadeleştirilmesi ve hücrelerin merkezle eşlenmesi de karşılaştırmayı etkileyebilir. Aradaki fark gizli hücrelerde yaşayan kişi sayısı olarak yorumlanamaz.

- Gaziantep’te oran %100,34, Kocaeli’de %100,50 çıktı. En düşük değer Bayburt’ta %92,94 oldu. Bu oran bir karşılaştırma ölçüsüdür. Değerler %100’e kırpılmadı.
- 1.624 pozitif hücrenin merkezi genelleştirilmiş il sınırlarının dışında kaldı. Bunlardan birinde iki il aynı uzaklıktaydı. Bu hücre iki kez sayılmadı. Toplam 1.690.099 kişilik ağırlık bu eşlemelerden geldi.
- Duyarlılık hesabında dışarıda kalan veya birden fazla ille eşleşen merkezler çıkarıldı. İki sonuç arasındaki en büyük mutlak fark Yalova’da 0,01421 g oldu. Bu karşılaştırma sınıra ilişkin tek bir kararı sınar. Bir hücre yanlış ilin poligonu içinde kaldıysa bunu saptayamaz.

| İl | Ana ortalama (g) | Yalnız iç hücreler (g) | Mutlak fark (g) |
|---|---:|---:|---:|
| Yalova | 0,46206 | 0,44786 | 0,01421 |
| Düzce | 0,42764 | 0,43820 | 0,01055 |
| Giresun | 0,11706 | 0,12609 | 0,00903 |
| Hatay | 0,31585 | 0,31618 | 0,00033 |

## Analizde kullanımı

Her ile ait iki gösterge [göç paneline](../data/processed/internal_migration_2018_2025.csv) `province_id` üzerinden bağlandı. Her ilin sekiz satırında değerler sabittir. Ana analizde PGA sürekli değişken olarak kullanılabilir. 2023 ile 2024–2025 dönemleri için giriş ve çıkış hızlarındaki değişimi ayrı incelemek, olay yılıyla sonraki yılların karışmasını önler. 648 satır, 648 bağımsız il anlamına gelmez. Yıllar içindeki bağımlılık ve komşu iller arasındaki ilişki istatistiksel analizde ayrıca ele alınmalıdır.

## Yeniden üretim

PGA ızgarası ve il ortalamaları için yalnızca model verisi, il adları ve il sınırları gerekir. İlk komut bağımlılıkları kurar. İkinci komut eksikse TÜİK il sınırlarını indirir ve iki haritayla il tablosunu üretir.

```bash
python -m pip install -r requirements.txt -r requirements-geo.txt
python -m scripts.hazard_map --download
python -m scripts.hazard_map --check
python -m unittest discover -s tests -v
```

Göç panelindeki nüfus ağırlıklı değerleri depodaki ağırlıklardan hesaplamak için standart Python yeterlidir. Ek harita son komutla üretilir.

```bash
python scripts/build_hazard.py
python scripts/build_hazard.py --check
python -m scripts.hazard_map --population
```

Ham katmandan doğrulama isteğe bağlıdır. Bu adım toplam yaklaşık 92 MB tutan 998 nüfus parçasını ve il sınırlarını yerel `.cache/tuik_2022` dizinine alır. İndirme yarıda kalırsa komut tekrar çalıştırıldığında mevcut dosyaların bütünlüğü denetlenir. Kaynak değişirse betik durur.

```bash
python -m scripts.prepare_population --download --check
```

Önbellek doluysa `--download` gerekmiyor. `--check` olmadan çalıştırılan `scripts.prepare_population` ağırlıkları ve kalite tablosunu yeniler. Ardından `python scripts/build_hazard.py` ile nüfus ağırlıklı il ve analiz tablolarını güncelleyin.
