import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, Modal, Image
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../config/api';
import { STATUS_OPTIONS, STATUS_COLORS } from '../constants/categories';

interface Report {
  id: number;
  title: string;
  category: string;
  status: string;
  description: string;
  photo_uri: string | null;
  user_name: string;
  latitude: string;
  longitude: string;
  created_at: string;
}

export default function AdminReportsScreen() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/reports/admin/all');
      setReports(res.data.data);
    } catch {
      Alert.alert('Error', 'Gagal memuat laporan');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchReports(); }, []));

  const handleChangeStatus = async (newStatus: string) => {
    if (!selectedReport) return;
    setUpdatingStatus(true);
    try {
      await api.patch(`/api/reports/admin/${selectedReport.id}/status`,
        { status: newStatus });
      setReports(prev => prev.map(r =>
        r.id === selectedReport.id ? { ...r, status: newStatus } : r
      ));
      setShowStatusModal(false);
    } catch (err: any) {
      Alert.alert('Gagal', err.response?.data?.message || 'Gagal update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = (report: Report) => {
    Alert.alert('Hapus Laporan', `Yakin hapus laporan "${report.title}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/reports/${report.id}`);
            setReports(prev => prev.filter(r => r.id !== report.id));
          } catch {
            Alert.alert('Gagal', 'Tidak dapat menghapus laporan');
          }
        }
      }
    ]);
  };

  const isBase64Image = (uri: string | null): boolean => {
    return !!uri && uri.startsWith('data:image');
  };

  const renderItem = ({ item }: { item: Report }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
          <View style={[styles.badge,
            { backgroundColor: STATUS_COLORS[item.status] + '22' }]}>
            <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] }]}>
              {STATUS_OPTIONS.find(s => s.value === item.status)?.label || item.status}
            </Text>
          </View>
        </View>

        <View style={styles.categoryRow}>
          <Text style={styles.categoryTag}>📁 {item.category}</Text>
          <Text style={styles.metaText}>👤 {item.user_name}</Text>
        </View>

        {item.description
          ? <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
          : null}

        <Text style={styles.metaText}>
          📍 {parseFloat(item.latitude).toFixed(4)}, {parseFloat(item.longitude).toFixed(4)}
        </Text>
        <Text style={styles.metaText}>
          🕐 {new Date(item.created_at).toLocaleDateString('id-ID')}
        </Text>

        {/* Foto bukti */}
        {isBase64Image(item.photo_uri) ? (
          <TouchableOpacity onPress={() => {
            setSelectedReport(item);
            setShowPhotoModal(true);
          }}>
            <Image
              source={{ uri: item.photo_uri! }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
            <Text style={styles.photoHint}>Tap untuk perbesar</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.noPhoto}>
            <Text style={styles.noPhotoText}>📷 Tidak ada foto bukti</Text>
          </View>
        )}
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.statusBtn}
          onPress={() => { setSelectedReport(item); setShowStatusModal(true); }}>
          <Text style={styles.statusBtnText}>Ubah Status</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.deleteBtn}
          onPress={() => handleDelete(item)}>
          <Text style={styles.deleteBtnText}>Hapus</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading
        ? <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#2563eb" />
        : <FlatList
            data={reports}
            keyExtractor={item => item.id.toString()}
            renderItem={renderItem}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchReports} />}
            ListEmptyComponent={<Text style={styles.empty}>Belum ada laporan masuk</Text>}
            contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          />
      }

      {/* Modal foto full screen */}
      <Modal visible={showPhotoModal} transparent animationType="fade">
        <TouchableOpacity style={styles.photoModalOverlay}
          onPress={() => setShowPhotoModal(false)}>
          <View style={styles.photoModalContent}>
            <Text style={styles.photoModalTitle} numberOfLines={1}>
              {selectedReport?.title}
            </Text>
            {selectedReport?.photo_uri && (
              <Image
                source={{ uri: selectedReport.photo_uri }}
                style={styles.photoFull}
                resizeMode="contain"
              />
            )}
            <Text style={styles.photoModalClose}>Tap di mana saja untuk tutup</Text>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal ubah status */}
      <Modal visible={showStatusModal} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay}
          onPress={() => !updatingStatus && setShowStatusModal(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Ubah Status Laporan</Text>
            <Text style={styles.modalSubtitle} numberOfLines={2}>
              {selectedReport?.title}
            </Text>
            {STATUS_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.statusOption,
                  selectedReport?.status === opt.value && styles.statusOptionActive,
                  { borderLeftColor: opt.color }]}
                onPress={() => handleChangeStatus(opt.value)}
                disabled={updatingStatus}>
                <View style={[styles.statusDot, { backgroundColor: opt.color }]} />
                <Text style={styles.statusOptionText}>{opt.label}</Text>
                {selectedReport?.status === opt.value
                  && <Text style={{ color: opt.color }}>✓ Saat ini</Text>}
              </TouchableOpacity>
            ))}
            {updatingStatus && <ActivityIndicator style={{ marginTop: 12 }} />}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  card: { backgroundColor: '#fff', borderRadius: 10, marginBottom: 12,
    elevation: 2, overflow: 'hidden' },
  cardTop: { padding: 14 },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 15, fontWeight: 'bold', flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: 'bold' },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  categoryTag: { fontSize: 12, color: '#6b7280' },
  desc: { color: '#6b7280', fontSize: 13, marginVertical: 4 },
  metaText: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  thumbnail: { width: '100%', height: 160, borderRadius: 8, marginTop: 10 },
  photoHint: { fontSize: 11, color: '#2563eb', textAlign: 'center', marginTop: 4 },
  noPhoto: { marginTop: 10, backgroundColor: '#f3f4f6', borderRadius: 8,
    padding: 12, alignItems: 'center' },
  noPhotoText: { color: '#9ca3af', fontSize: 13 },
  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  statusBtn: { flex: 1, padding: 12, alignItems: 'center',
    borderRightWidth: 1, borderRightColor: '#f3f4f6' },
  statusBtnText: { color: '#2563eb', fontWeight: 'bold', fontSize: 13 },
  deleteBtn: { flex: 1, padding: 12, alignItems: 'center' },
  deleteBtnText: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 60 },
  photoModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center', alignItems: 'center', padding: 16 },
  photoModalContent: { width: '100%', alignItems: 'center' },
  photoModalTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold',
    marginBottom: 12, textAlign: 'center' },
  photoFull: { width: '100%', height: 400, borderRadius: 8 },
  photoModalClose: { color: '#9ca3af', fontSize: 12, marginTop: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 16,
    borderTopRightRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 4, textAlign: 'center' },
  modalSubtitle: { fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 16 },
  statusOption: { flexDirection: 'row', alignItems: 'center', padding: 16,
    borderRadius: 8, marginBottom: 8, backgroundColor: '#f9fafb',
    borderLeftWidth: 4, gap: 12 },
  statusOptionActive: { backgroundColor: '#eff6ff' },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusOptionText: { flex: 1, fontSize: 15, fontWeight: '600' },
});
