# Etkileşimli atlas

Depo kökünde Python 3.11 veya daha yeni bir sürümle çalıştırın. Site üretimi standart kütüphaneyi kullanır.

```bash
python -m unittest discover -s tests -p test_site.py
python -m scripts.build_site
```

Üretilen `dist/index.html` doğrudan tarayıcıda açılır. Dosyanın adı ve konumu değişebilir. Kaynak bağlantılarını açmak dışında çevrimdışı çalışır. `site/index.html` derleme şablonudur.

## İçerik

- **Harita.** Yıl ve il seçimi, yılları sırayla oynatma, göç hızları, il sıralamaları ve kişi sayıları. Sabit renk ölçekleri yıllar arası karşılaştırmayı kolaylaştırır. Haritaya dokunarak veya il adını arayarak seçim yapılır. Dar ekranlarda etiketler çakıştığında daha az il gösterilir. Yakınlaştırmak için harita düğmeleri kullanılabilir.
- **PGA.** İl sınırlarındaki ESHM20 noktalarının nüfus ağırlıksız ortalaması veya Türkiye sınırında kırpılmış model ızgarası. İl özeti ve tek hücre değerleri ayrı gösterilir. Bu katman yıla göre değişmez.
- **Deprem analizi.** 11 ve 70 ilin yıllık ortalamaları, güven aralıkları, iki dönem için giriş ve çıkış değişimleri, bölgesel karşılaştırma ve eğilim duyarlılığı. İller ve dönem içindeki yıllar eşit ağırlıklıdır.
- **Veri tablosu.** Yıl, il grubu ve ad filtreleri, sütun sıralama ve CSV indirme. Üst menüden tüm panel veya tek bir yıl indirilebilir. Filtreli dışa aktarım için tablodaki indirme düğmesini kullanın. CSV dosyaları UTF-8 BOM, noktalı virgül alan ayracı ve ondalık virgül kullanır. İl kodlarını metin olarak içe aktarın.

## Üretim ve yayın ayrımı

[Üretim betiği](../scripts/build_site.py) yalnızca gerekli il alanlarını, yayınlanacak istatistikleri, çizim geometrisini ve model hücrelerini pakete alır. Harita koordinatları önceden projekte edilmiş TÜİK il altlığından gelir. Değişikliklerden sonra [analizleri](../README.md#veriyi-yeniden-üretme) yeniden üretip siteyi tekrar oluşturun.

[GitHub Pages örneği](../docs/pages.yml.example) etkin bir iş akışı değildir. Yayın kararı alındığında [Pages ayarlarında](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) GitHub Actions seçilip örnek `.github/workflows/pages.yml` konumuna alınabilir. Bu işlemden sonra `main` güncellemeleri otomatik yayınlanır. Örnek yalnızca temiz bir dizinde üretilen HTML’yi paketler. Kaynak depo özel kalsa bile yayınlanan dosyanın içindeki veriler ziyaretçilere açıktır.

## Yerel bağımlılıklar

- [D3 7.9.0](https://www.npmjs.com/package/d3/v/7.9.0) dağıtımı, [ISC lisansı](vendor/d3.LICENSE)
- [Inter Variable 5.3.2 paketi](https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.2), Latin ve Latin Extended WOFF2, [SIL OFL 1.1](vendor/inter.LICENSE)

İki lisans da üretilen dosyanın yöntem bölümünde bulunur. [Veri kaynakları ve atıflar](../data/sources.md)
