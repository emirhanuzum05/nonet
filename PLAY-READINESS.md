# NONET — Google Play / TWA Hazırlık Kontrol Listesi

1. **Test & Derleme:**
   - `npm test` ile tüm birim ve 100 seed motor/mod testleri çalışır.
   - `npm run build` ile `tsc -b && vite build` hatasız tamamlanır ve `dist/` içinde `manifest.webmanifest`, `sw.js` ve derlenmiş varlıklar oluşur.
2. **Canlı HTTPS URL:**
   - `https://emirhanuzum05.github.io/nonet/` (veya özel alan adın) HTTPS üzerinden servis edilir.
3. **Android TWA / Bubblewrap Paketleme:**
   - Web manifest URL'si olarak `https://emirhanuzum05.github.io/nonet/manifest.webmanifest` gösterilir.
   - `public/icons/icon-192.png` ve `public/icons/icon-512.png` (maskable + any) ile `assetlinks.json` (`/.well-known/assetlinks.json`) yayınlanır.
   - Uygulama tek bir `100dvh` dikey ekranda, üstte ince bar ve altta tek elle erişilebilen klavye düzeniyle çalışır.