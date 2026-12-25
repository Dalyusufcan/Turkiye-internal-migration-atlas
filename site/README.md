# Etkileşimli atlas

Depo kökünde Python 3.11 veya daha yeni bir sürümle çalıştırın. Site üretimi standart kütüphaneyi kullanır.

```bash
python -m unittest discover -s tests -p test_site.py
python -m scripts.build_site
```

Üretilen `dist/index.html` doğrudan tarayıcıda açılır. Dosyanın adı ve konumu değişebilir. Kaynak bağlantılarını açmak dışında çevrimdışı çalışır. `site/index.html` derleme şablonudur.

## Araştırma

Açılıştaki iki haritada aynı ili seçerek 2023’te göç verme ve 2024–2025’te göç alma hızının 2018–2022 il ortalamasına göre ne kadar değiştiğini görebilirsiniz. Sıralama 81 ilin her biri için hesaplanır. Haritalar 11 ili gösterir. 2024–2025 değerleri iki yılın hızlarının aritmetik ortalamasıdır. Farklar binde puandır.

Kaydırarak veya dönem düğmelerini kullanarak yıllık eğilimleri inceleyin. İstatistiksel analizde yön ve dönem seçimleri, il haritası, kutu grafiği ve saçılım grafiğine birlikte uygulanır. İlleri harita, liste, açılır menü veya grafik noktaları üzerinden seçebilirsiniz. Grafiklerdeki regresyon çizgileri ve güven aralıkları [analiz sonuçlarından](../data/analysis/) gelir.

## Keşfet

- **Harita.** Yıl ve il seçimi, yılları sırayla oynatma, göç hızları, il sıralamaları ve kişi sayıları. Sabit renk ölçekleri yıllar arası karşılaştırmayı kolaylaştırır. Haritaya dokunarak veya il adını arayarak seçim yapılır. Dar ekranlarda etiketler çakıştığında daha az il gösterilir. Yakınlaştırmak için harita düğmeleri kullanılabilir.
- **PGA.** İl sınırlarındaki ESHM20 noktalarının nüfus ağırlıksız ortalaması veya Türkiye sınırında kırpılmış model ızgarası. İl özeti ve tek hücre değerleri ayrı gösterilir. Bu katman yıla göre değişmez.
- **Göç akışları.** Seçilen il ve yıl için en büyük sekiz il bağlantısı ve toplam içindeki payları gösterilir. Listede veya grafiğin üstündeki menüde karşı ili seçerek iki yönün yıllık sayılarını inceleyin. İlk sekizden farklı bir il seçilirse o bağlantı da çizilir. Her haritada çizgi kalınlıkları seçili akışların en büyük değerine göre karekök ölçeğinde hesaplanır. Çizgi, kentler arası yol güzergâhını belirtmez. Seçili yönün 80 bağlantısı veya tüm 51.840 yönlü kayıt CSV olarak indirilebilir.
- **Karşılaştır.** İki yıl aynı renk ölçeğinde haritalanır. İki ilin sekiz yıllık serisi ve seçili yıllar arasındaki değişimi birlikte gösterilir.
- **Isı haritası.** 81 il ve sekiz yıl tek tabloda gösterilir. Yıl başlıklarıyla sıralama yapabilirsiniz. Küçük ekranlarda tüm yılları görebilmeniz için hücre değerleri başlangıçta gizlenir. Hücreye dokunun veya “Değerleri yaz” seçeneğini açın.
- **Sıralama.** Hız, sıralama yönü ve yıl seçilebilir. Animasyon kullanıcı başlattığında oynar. Çubuk ölçeği oynatma boyunca sabittir.
- **Veri tablosu.** Yıl, il grubu ve ad filtreleri, sütun sıralama ve CSV indirme. Üst menüden tüm panel veya tek bir yıl indirilebilir. Filtreli dışa aktarım için tablodaki indirme düğmesini kullanın. CSV dosyaları UTF-8 BOM, noktalı virgül alan ayracı ve ondalık virgül kullanır. İl kodlarını metin olarak içe aktarın.

## Üretim ve yayın ayrımı

[Üretim betiği](../scripts/build_site.py) yalnızca gerekli il alanlarını, yayınlanacak istatistikleri, çizim geometrisini ve model hücrelerini pakete alır. Harita koordinatları önceden projekte edilmiş TÜİK il altlığından gelir. Değişikliklerden sonra [analizleri](../README.md#veriyi-yeniden-üretme) yeniden üretip siteyi tekrar oluşturun.

[GitHub Pages örneği](../docs/pages.yml.example) etkin bir iş akışı değildir. Yayın kararı alındığında [Pages ayarlarında](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) GitHub Actions seçilip örnek `.github/workflows/pages.yml` konumuna alınabilir. Bu işlemden sonra `main` güncellemeleri otomatik yayınlanır. Örnek yalnızca temiz bir dizinde üretilen HTML’yi paketler. Kaynak depo özel kalsa bile yayınlanan dosyanın içindeki veriler ziyaretçilere açıktır.

## Yerel bağımlılıklar

- [D3 7.9.0](https://www.npmjs.com/package/d3/v/7.9.0) dağıtımı, [ISC lisansı](vendor/d3.LICENSE)
- [Inter Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.2), Latin ve Latin Extended WOFF2, [SIL OFL 1.1](vendor/inter.LICENSE)
- [Source Serif 4 Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/source-serif-4/v/5.3.2), Latin ve Latin Extended WOFF2, normal ve italik, [SIL OFL 1.1](vendor/source-serif.LICENSE)

Tüm lisanslar üretilen dosyanın yöntem bölümünde bulunur. [Veri kaynakları ve atıflar](../data/sources.md)
