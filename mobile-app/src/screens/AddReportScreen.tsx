import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Image, ScrollView, Modal, FlatList
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from '../config/api';
import { savePendingReport } from '../storage/database';
import { useSync } from '../storage/useSync';
import { CATEGORIES } from '../constants/categories';

export default function AddReportScreen({ navigation }: any) {
  const { isOnline } = useSync();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);

  const processPhoto = async (uri: string) => {
    setPhotoUri(uri);
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      // Deteksi format dari URI
      const ext = uri.split('.').pop()?.toLowerCase() ?? 'jpeg';
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
      setPhotoBase64(`data:${mimeType};base64,${base64}`);
    } catch {
      Alert.alert('Peringatan', 'Foto dipilih tapi gagal diproses. Laporan tetap bisa dikirim tanpa foto.');
      setPhotoBase64(null);
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Izin Ditolak', 'Akses kamera diperlukan');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.5, // kompres lebih agresif karena akan jadi Base64
    });
    if (!result.canceled) await processPhoto(result.assets[0].uri);
  };

  const handlePickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Izin Ditolak', 'Akses galeri diperlukan');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.5,
    });
    if (!result.canceled) await processPhoto(result.assets[0].uri);
  };

  const handleGetLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin Ditolak', 'Akses lokasi diperlukan');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
    } catch {
      Alert.alert('Error', 'Gagal mendapatkan lokasi');
    } finally {
      setGettingLocation(false);
    }
  };

  const handleSubmit = async () => {
    if (!title) { Alert.alert('Error', 'Judul laporan wajib diisi'); return; }
    if (!category) { Alert.alert('Error', 'Kategori wajib dipilih'); return; }
    if (!location) { Alert.alert('Error', 'Lokasi wajib diambil terlebih dahulu'); return; }

    setLoading(true);
    try {
      if (isOnline) {
        await api.post('/api/reports', {
          title, description,
          photo_uri: photoBase64, // kirim base64, bukan path lokal
          latitude: location.latitude,
          longitude: location.longitude,
          category,
        });
        Alert.alert('Berhasil', 'Laporan berhasil dikirim ke server!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        await savePendingReport({
          title, description,
          photo_uri: photoBase64,
          latitude: location.latitude,
          longitude: location.longitude,
        });
        Alert.alert(
          'Tersimpan Offline',
          'Tidak ada koneksi. Laporan disimpan dan akan dikirim saat online.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.response?.data?.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <View style={[styles.connBanner, isOnline ? styles.connOnline : styles.connOffline]}>
        <Text style={styles.connText}>
          {isOnline ? '🟢 Online — laporan akan langsung dikirim' : '🔴 Offline — laporan akan disimpan lokal'}
        </Text>
      </View>

      <Text style={styles.label}>Judul Laporan *</Text>
      <TextInput style={styles.input} placeholder="Contoh: Lampu jalan mati"
        value={title} onChangeText={setTitle} />

      <Text style={styles.label}>Kategori *</Text>
      <TouchableOpacity style={styles.picker} onPress={() => setShowCategoryPicker(true)}>
        <Text style={category ? styles.pickerText : styles.pickerPlaceholder}>
          {category || 'Pilih kategori...'}
        </Text>
        <Text style={styles.pickerArrow}>▼</Text>
      </TouchableOpacity>

      <Text style={styles.label}>Deskripsi</Text>
      <TextInput style={[styles.input, styles.textarea]}
        placeholder="Jelaskan masalahnya..."
        value={description} onChangeText={setDescription}
        multiline numberOfLines={4} />

      <Text style={styles.label}>Foto Bukti</Text>
      <View style={styles.photoRow}>
        <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
          <Text style={styles.photoBtnText}>📷 Kamera</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.photoBtn} onPress={handlePickFromGallery}>
          <Text style={styles.photoBtnText}>🖼 Galeri</Text>
        </TouchableOpacity>
      </View>
      {photoUri && (
        <View>
          <Image source={{ uri: photoUri }} style={styles.preview} />
          {photoBase64
            ? <Text style={styles.photoOk}>✅ Foto siap dikirim</Text>
            : <Text style={styles.photoWarn}>⚠️ Foto gagal diproses</Text>
          }
        </View>
      )}

      <Text style={styles.label}>Lokasi GPS *</Text>
      <TouchableOpacity style={styles.locationBtn} onPress={handleGetLocation}
        disabled={gettingLocation}>
        {gettingLocation
          ? <ActivityIndicator color="#2563eb" />
          : <Text style={styles.locationBtnText}>📍 Ambil Koordinat Sekarang</Text>
        }
      </TouchableOpacity>
      {location && (
        <Text style={styles.locationText}>
          ✅ {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
        </Text>
      )}

      <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.submitBtnText}>
              {isOnline ? 'Kirim Laporan' : 'Simpan Offline'}
            </Text>
        }
      </TouchableOpacity>

      <Modal visible={showCategoryPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay}
          onPress={() => setShowCategoryPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pilih Kategori</Text>
            <FlatList
              data={CATEGORIES}
              keyExtractor={item => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, category === item && styles.modalItemSelected]}
                  onPress={() => { setCategory(item); setShowCategoryPicker(false); }}>
                  <Text style={[styles.modalItemText,
                    category === item && styles.modalItemTextSelected]}>
                    {item}
                  </Text>
                  {category === item && <Text>✓</Text>}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  connBanner: { borderRadius: 8, padding: 10, marginBottom: 16 },
  connOnline: { backgroundColor: '#f0fdf4' },
  connOffline: { backgroundColor: '#fef2f2' },
  connText: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  label: { fontWeight: 'bold', marginBottom: 6, color: '#374151' },
  input: { backgroundColor: '#fff', borderRadius: 8, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: '#e5e7eb', fontSize: 16 },
  textarea: { height: 100, textAlignVertical: 'top' },
  picker: { backgroundColor: '#fff', borderRadius: 8, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center' },
  pickerText: { fontSize: 16, color: '#111827' },
  pickerPlaceholder: { fontSize: 16, color: '#9ca3af' },
  pickerArrow: { color: '#6b7280' },
  photoRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  photoBtn: { flex: 1, backgroundColor: '#eff6ff', borderRadius: 8, padding: 14,
    alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe' },
  photoBtnText: { color: '#2563eb', fontWeight: 'bold' },
  preview: { width: '100%', height: 200, borderRadius: 8, marginBottom: 4 },
  photoOk: { color: '#059669', fontSize: 12, marginBottom: 16 },
  photoWarn: { color: '#d97706', fontSize: 12, marginBottom: 16 },
  locationBtn: { backgroundColor: '#eff6ff', borderRadius: 8, padding: 14,
    alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe', marginBottom: 8 },
  locationBtnText: { color: '#2563eb', fontWeight: 'bold' },
  locationText: { color: '#059669', marginBottom: 16, fontSize: 13 },
  submitBtn: { backgroundColor: '#2563eb', borderRadius: 8, padding: 16,
    alignItems: 'center', marginTop: 8 },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 16,
    borderTopRightRadius: 16, padding: 20, maxHeight: '70%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16,
    textAlign: 'center', color: '#111827' },
  modalItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalItemSelected: { backgroundColor: '#eff6ff' },
  modalItemText: { fontSize: 16, color: '#374151' },
  modalItemTextSelected: { color: '#2563eb', fontWeight: 'bold' },
});
