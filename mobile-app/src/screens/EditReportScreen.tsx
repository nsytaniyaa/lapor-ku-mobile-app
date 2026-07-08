import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Image, ScrollView, Modal, FlatList
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from '../config/api';
import { CATEGORIES } from '../constants/categories';

export default function EditReportScreen({ route, navigation }: any) {
  const { report } = route.params;

  // Kalau status bukan pending, langsung blokir
  if (report.status !== 'pending') {
    return (
      <View style={styles.blockedContainer}>
        <Text style={styles.blockedIcon}>🔒</Text>
        <Text style={styles.blockedTitle}>Laporan Tidak Dapat Diedit</Text>
        <Text style={styles.blockedDesc}>
          Laporan ini sudah berstatus{' '}
          <Text style={styles.blockedStatus}>{report.status.replace('_', ' ')}</Text>
          {' '}oleh admin dan tidak dapat diubah lagi.
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const [title, setTitle] = useState(report.title || '');
  const [description, setDescription] = useState(report.description || '');
  const [category, setCategory] = useState(report.category || '');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(
    report.photo_uri?.startsWith('data:image') ? report.photo_uri : null
  );
  const [photoBase64, setPhotoBase64] = useState<string | null>(
    report.photo_uri?.startsWith('data:image') ? report.photo_uri : null
  );
  const [loading, setLoading] = useState(false);

  const processPhoto = async (uri: string) => {
    setPhotoUri(uri);
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const ext = uri.split('.').pop()?.toLowerCase() ?? 'jpeg';
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
      setPhotoBase64(`data:${mimeType};base64,${base64}`);
    } catch {
      Alert.alert('Peringatan', 'Foto gagal diproses.');
      setPhotoBase64(null);
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Izin Ditolak', 'Akses kamera diperlukan'); return; }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5,
    });
    if (!result.canceled) await processPhoto(result.assets[0].uri);
  };

  const handlePickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Izin Ditolak', 'Akses galeri diperlukan'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5,
    });
    if (!result.canceled) await processPhoto(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!title) { Alert.alert('Error', 'Judul laporan wajib diisi'); return; }
    if (!category) { Alert.alert('Error', 'Kategori wajib dipilih'); return; }

    setLoading(true);
    try {
      await api.patch(`/api/reports/${report.id}`, {
        title,
        description,
        category,
        photo_uri: photoBase64,
      });
      Alert.alert('Berhasil', 'Laporan berhasil diperbarui!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (err: any) {
      Alert.alert('Gagal', err.response?.data?.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <View style={styles.statusBanner}>
        <Text style={styles.statusBannerText}>✏️ Status: Pending — laporan masih dapat diedit</Text>
      </View>

      <Text style={styles.label}>Judul Laporan *</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle}
        placeholder="Judul laporan" />

      <Text style={styles.label}>Kategori *</Text>
      <TouchableOpacity style={styles.picker} onPress={() => setShowCategoryPicker(true)}>
        <Text style={category ? styles.pickerText : styles.pickerPlaceholder}>
          {category || 'Pilih kategori...'}
        </Text>
        <Text style={styles.pickerArrow}>▼</Text>
      </TouchableOpacity>

      <Text style={styles.label}>Deskripsi</Text>
      <TextInput style={[styles.input, styles.textarea]}
        value={description} onChangeText={setDescription}
        placeholder="Deskripsi masalah..." multiline numberOfLines={4} />

      <Text style={styles.label}>Foto Bukti</Text>
      {photoUri ? (
        <View style={styles.photoPreviewContainer}>
          <Image
            source={{ uri: photoUri.startsWith('data:') ? photoUri : undefined }}
            style={styles.preview}
          />
          <TouchableOpacity style={styles.changePhotoBtn} onPress={() => {
            setPhotoUri(null); setPhotoBase64(null);
          }}>
            <Text style={styles.changePhotoBtnText}>✕ Hapus Foto</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.photoRow}>
          <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
            <Text style={styles.photoBtnText}>📷 Kamera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.photoBtn} onPress={handlePickFromGallery}>
            <Text style={styles.photoBtnText}>🖼 Galeri</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>Simpan Perubahan</Text>
        }
      </TouchableOpacity>

      <Modal visible={showCategoryPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setShowCategoryPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pilih Kategori</Text>
            <FlatList data={CATEGORIES} keyExtractor={item => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, category === item && styles.modalItemSelected]}
                  onPress={() => { setCategory(item); setShowCategoryPicker(false); }}>
                  <Text style={[styles.modalItemText,
                    category === item && styles.modalItemTextSelected]}>{item}</Text>
                  {category === item && <Text style={{ color: '#2563eb' }}>✓</Text>}
                </TouchableOpacity>
              )} />
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  blockedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 32, backgroundColor: '#f5f5f5' },
  blockedIcon: { fontSize: 48, marginBottom: 16 },
  blockedTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827',
    marginBottom: 12, textAlign: 'center' },
  blockedDesc: { fontSize: 14, color: '#6b7280', textAlign: 'center',
    lineHeight: 22, marginBottom: 24 },
  blockedStatus: { fontWeight: 'bold', color: '#2563eb', textTransform: 'capitalize' },
  backBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 24,
    paddingVertical: 12 },
  backBtnText: { color: '#fff', fontWeight: 'bold' },
  statusBanner: { backgroundColor: '#fef9c3', borderRadius: 8, padding: 10,
    marginBottom: 16, borderWidth: 1, borderColor: '#fde68a' },
  statusBannerText: { fontSize: 13, color: '#92400e', fontWeight: '600',
    textAlign: 'center' },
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
  photoRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  photoBtn: { flex: 1, backgroundColor: '#eff6ff', borderRadius: 8, padding: 14,
    alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe' },
  photoBtnText: { color: '#2563eb', fontWeight: 'bold' },
  photoPreviewContainer: { marginBottom: 16 },
  preview: { width: '100%', height: 200, borderRadius: 8, marginBottom: 8 },
  changePhotoBtn: { backgroundColor: '#fee2e2', borderRadius: 8, padding: 10,
    alignItems: 'center' },
  changePhotoBtnText: { color: '#dc2626', fontWeight: 'bold' },
  saveBtn: { backgroundColor: '#2563eb', borderRadius: 8, padding: 16,
    alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 16,
    borderTopRightRadius: 16, padding: 20, maxHeight: '70%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16, textAlign: 'center' },
  modalItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalItemSelected: { backgroundColor: '#eff6ff' },
  modalItemText: { fontSize: 16, color: '#374151' },
  modalItemTextSelected: { color: '#2563eb', fontWeight: 'bold' },
});
