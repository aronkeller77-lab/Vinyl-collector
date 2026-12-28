import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Ocr } from '@capacitor-community/image-to-text';

const byId = (id) => document.getElementById(id);
const setStatus = (id, message) => {
  const node = byId(id);
  if (node) node.textContent = message;
};

async function nativeBarcodeScan() {
  const button = byId('startScan');
  if (button) button.disabled = true;
  try {
    const { isAvailable } = await BarcodeScanner.isAvailable();
    if (!isAvailable) {
      setStatus('scanStatus', 'Geen bruikbare camera gevonden op dit apparaat.');
      return;
    }

    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      setStatus('scanStatus', 'De Google-scannermodule wordt eenmalig klaargezet. Probeer daarna opnieuw.');
      await BarcodeScanner.installGoogleBarcodeScannerModule();
      return;
    }

    setStatus('scanStatus', 'Scanner wordt geopend…');
    const result = await BarcodeScanner.scan({
      formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE]
    });
    const barcode = result.barcodes?.find((item) => item.rawValue)?.rawValue;
    if (!barcode) {
      setStatus('scanStatus', 'Geen barcode gelezen. Probeer het opnieuw of voer de code handmatig in.');
      return;
    }
    byId('manualBarcode').value = barcode;
    byId('barcode').value = barcode;
    setStatus('scanStatus', 'Barcode gevonden: ' + barcode + '. Album wordt opgezocht…');
    byId('lookupBarcode').click();
  } catch (error) {
    console.error('Barcode scan failed', error);
    setStatus('scanStatus', 'Scannen is niet gelukt: ' + (error?.message || 'onbekende fout') + '. Controleer Google Play-services en probeer opnieuw.');
  } finally {
    if (button) button.disabled = false;
  }
}

async function scanAlbumCover() {
  const button = byId('scanCover');
  if (button) button.disabled = true;
  try {
    setStatus('coverStatus', 'Camera wordt geopend…');
    const photo = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source: CameraSource.Camera,
      saveToGallery: false
    });
    if (!photo.path) throw new Error('De camera gaf geen lokaal fotobestand terug.');

    setStatus('coverStatus', 'Tekst op de albumhoes wordt herkend…');
    const result = await Ocr.detectText({ filename: photo.path });
    const recognized = (result.textDetections || []).map((item) => item.text).filter(Boolean);
    const text = recognized.join(' ').replace(/\\s+/g, ' ').trim();

    if (!text) {
      setStatus('coverStatus', 'Geen duidelijke tekst gevonden. Maak een scherpere foto van de voorkant van de hoes.');
      return;
    }

    setStatus('coverStatus', 'Herkenning: ' + text + ' — zoeken in MusicBrainz…');
    if (typeof window.searchMusicBrainz === 'function') {
      await window.searchMusicBrainz(text, byId('coverResults'));
    } else {
      setStatus('coverStatus', 'Tekst herkend: ' + text + '. Vul artiest en albumtitel handmatig in.');
    }
  } catch (error) {
    console.error('Album cover recognition failed', error);
    setStatus('coverStatus', 'Albumhoes herkennen is niet gelukt: ' + (error?.message || 'onbekende fout') + '. Controleer de cameratoestemming.');
  } finally {
    if (button) button.disabled = false;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const barcodeButton = byId('startScan');
  const coverButton = byId('scanCover');
  if (barcodeButton) barcodeButton.addEventListener('click', (event) => {
    event.preventDefault();
    nativeBarcodeScan();
  });
  if (coverButton) coverButton.addEventListener('click', (event) => {
    event.preventDefault();
    scanAlbumCover();
  });
});
