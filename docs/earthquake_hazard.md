# ESHM20 ile il düzeyinde deprem tehlikesi

ESHM20 Türkiye’yi kapsıyor. Bu belgede önerilen yöntem, il düzeyinde bir gösterge üretmek için hazırlandı. Modelin sayısal değerleri henüz göç paneline eklenmedi.

## Araştırma sorusu

2018–2022 ortalamasına göre illerin aldığı ve verdiği göç hızlarındaki değişim, 2023’te ve 2024–2025 döneminde illerin uzun dönemli deprem tehlikesine göre farklılaşıyor mu?

[ESHM20](https://www.efehr.org/earthquake-hazard/hazard-map/) için önerilen gösterge, referans kaya koşullarında 50 yılda aşılma olasılığı %10 olan en büyük yer ivmesidir (PGA). Bu yaklaşık 475 yıllık bir dönüş periyoduna karşılık gelir. İvme, yerçekimi ivmesinin (`g`) katlarıyla ifade edilir. Örneğin yerçekimi ivmesinin %25’i tabloda 0,25 g olarak gösterilir.

ESHM20’nin bu katmanı uzun dönemli sarsıntı tehlikesini tanımlar. [Deprem riski](https://www.efehr.org/explore/Questions-answers/) ayrıca maruz kalan nüfus ve binalarla yapıların kırılganlığına bağlıdır. 6 Şubat 2023’te belirli bir ilde gerçekleşen sarsıntı ve hasar ise olaya özgü veriler gerektirir. Dolayısıyla bu tasarımda ölçülen ilişki, depremlerin göç üzerindeki nedensel etkisini tek başına göstermez.

## İl göstergesini üretme planı

1. [EFEHR sayısal verisinden](https://hazard.efehr.org/en/web-services/hazard-map-data/) ESHM20 modelinin ortalama PGA katmanını seç. Sürümü, aşılma olasılığını, referans zemin koşulunu, birimi, koordinat sistemini ve dosya özetini kaydet.
2. [TÜİK’in 2022’den itibaren ürettiği 1 km² nüfus verisi](https://www.tuik.gov.tr/media/announcements/Grid_duzey_nufus_ist_TR.pdf) için 2022 hücrelerinin sayısal erişimini ve il eşlemesini doğrula. 2022 ağırlıklarını sabit tutmak, deprem sonrasında taşınan nüfusun göstergeyi değiştirmesini önler.
3. Her nüfus hücresini bir il ve PGA değeriyle eşleştir. İl sınırını kesen hücreleri, uzak eşleşmeleri ve veri boşluklarını denetle. Her ilde eşleşen nüfusun toplam nüfusa oranını raporla. Bilinmeyen değerleri sıfıra çevirme.
4. Her il için nüfus ağırlıklı ortalamayı hesapla. Hücre nüfusu $w_j$ ve hücredeki ivme $a_j$ ise il göstergesi $\sum_j w_j a_j / \sum_j w_j$ olur. Bu değer nüfusun yaşadığı yerlerdeki tehlikeyi özetler. İl genelindeki en yüksek ivmeyi temsil etmez.
5. [İl listesi](../data/processed/provinces.csv) ile 81 benzersiz `province_id` ve 81 geçerli değer bulunduğunu doğrula. Ardından [göç paneline](../data/processed/internal_migration_2018_2025.csv) kod üzerinden bağla. Eksik veya çoklu eşleşme olmadan 648 satırın korunmasını denetle.

Ana karşılaştırmada PGA sürekli değişken olarak kalır. Her ilde giriş ve çıkış hızlarını ayrı inceleriz. Hem 2023 hızından hem de 2024–2025 ortalama hızından o ilin 2018–2022 ortalamasını çıkarırız. Aynı ilin sekiz yıllık kayıtları birbirine bağlı olduğundan 648 bağımsız il gözlemi varsayımı yapılmamalıdır.

## Kaynak ve atıf

Danciu L., Nandan S., Reyes C., Basili R., Weatherill G., Beauval C., Rovida A., Vilanova S., Sesetyan K., Bard P.-Y., Cotton F., Wiemer S. ve Giardini D. (2021). [The 2020 update of the European Seismic Hazard Model: Model Overview](https://doi.org/10.12686/a15). EFEHR Technical Report 001, v1.0.0.

[EFEHR lisans açıklamasına](https://hazard.efehr.org/en/licenses-copyright/) göre ESHM20 ürünleri [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) kapsamındadır. Veri veya görsel yayımlandığında kaynak ve lisans bağlantısıyla birlikte birim dönüşümü, mekânsal eşleme ve ağırlıklandırma açıklanmalıdır. TÜİK kaynaklarının koşulları ayrı değerlendirilir.
