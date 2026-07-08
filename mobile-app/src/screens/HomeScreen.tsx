import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, Image, Modal,
  Animated, Dimensions, TouchableWithoutFeedback,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../storage/useSync';
import { STATUS_COLORS, STATUS_OPTIONS } from '../constants/categories';

const SCREEN_WIDTH = Dimensions.get('window').width;
const DRAWER_WIDTH = SCREEN_WIDTH * 0.72;

interface Report {
  id: number;
  title: string;
  description: string;
  status: string;
  category: string;
  photo_uri: string | null;
  latitude: string;
  longitude: string;
  created_at: string;
}

export default function HomeScreen({ navigation }: any) {
  const { user, logout } = useAuth();
  const { isOnline, pendingCount, isSyncing, fetchReports, refreshPendingCount, setOnSyncSuccess } = useSync();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.parallel([
      Animated.spring(drawerAnim, { toValue: 0, useNativeDriver: true, tension: 65, friction: 10 }),
      Animated.timing(overlayAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  };

  const closeDrawer = () => {
    Animated.parallel([
      Animated.spring(drawerAnim, { toValue: -DRAWER_WIDTH, useNativeDriver: true, tension: 65, friction: 10 }),
      Animated.timing(overlayAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => setDrawerOpen(false));
  };

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchReports();
      setReports(result.data);
      setFromCache(result.fromCache);
    } catch {
      Alert.alert('Error', 'Gagal memuat laporan');
    } finally {
      setLoading(false);
    }
  }, [fetchReports]);

  useFocusEffect(useCallback(() => {
    setOnSyncSuccess(loadReports);
    loadReports();
    refreshPendingCount();
  }, [isOnline, loadReports, refreshPendingCount, setOnSyncSuccess]));

  const handleDelete = (id: number) => {
    if (!isOnline) { Alert.alert('Offline', 'Hapus laporan memerlukan koneksi internet'); return; }
    Alert.alert('Hapus Laporan', 'Yakin ingin menghapus laporan ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/reports/${id}`);
            setReports(prev => prev.filter(r => r.id !== id));
          } catch (err: any) {
            Alert.alert('Gagal', err.response?.data?.message || 'Tidak dapat menghapus');
          }
        }
      }
    ]);
  };

  const handleLogout = () => {
    closeDrawer();
    setTimeout(() => {
      Alert.alert('Keluar', 'Yakin ingin keluar?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: logout },
      ]);
    }, 300);
  };

  const getStatusLabel = (s: string) => STATUS_OPTIONS.find(o => o.value === s)?.label || s;
  const isBase64Image = (uri: string | null) => !!uri && uri.startsWith('data:image');

  const renderItem = ({ item }: { item: Report }) => {
    const canEdit = item.status === 'pending';
    const isResolved = item.status === 'resolved';
    return (
      <View style={styles.card}>
        {isBase64Image(item.photo_uri) ? (
          <TouchableOpacity onPress={() => setSelectedPhoto(item.photo_uri)}>
            <Image source={{ uri: item.photo_uri! }} style={styles.thumbnail} resizeMode="cover" />
            <Text style={styles.photoHint}>Tap untuk perbesar</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.noPhoto}>
            <Text style={styles.noPhotoText}>Tidak ada foto</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
            <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[item.status] || '#ccc') + '22' }]}>
              <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] || '#666' }]}>
                {getStatusLabel(item.status)}
              </Text>
            </View>
          </View>

          <Text style={styles.categoryTag}>{item.category || 'Lainnya'}</Text>
          {item.description ? <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text> : null}
          <Text style={styles.cardMeta}>{parseFloat(item.latitude).toFixed(4)}, {parseFloat(item.longitude).toFixed(4)}</Text>
          <Text style={styles.cardMeta}>{new Date(item.created_at).toLocaleDateString('id-ID')}</Text>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.editBtn, !canEdit && styles.editBtnDisabled]}
              onPress={() => {
                if (!canEdit) { Alert.alert('Tidak Dapat Diedit', `Status: ${getStatusLabel(item.status)}`); return; }
                navigation.navigate('EditReport', { report: item });
              }}>
              <Text style={[styles.editBtnText, !canEdit && styles.editBtnTextDisabled]}>Edit</Text>
            </TouchableOpacity>

            {isResolved ? (
              <TouchableOpacity
                style={styles.feedbackBtn}
                onPress={() => navigation.navigate('Feedback', { report: item })}>
                <Text style={styles.feedbackBtnText}>Beri Nilai</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id)}>
                <Text style={styles.deleteBtnText}>Hapus</Text>
              </TouchableOpacity>
            )}
          </View>

          {isResolved && (
            <TouchableOpacity style={styles.deleteSmallBtn} onPress={() => handleDelete(item.id)}>
              <Text style={styles.deleteSmallText}>Hapus laporan ini</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>LAPOR-KU</Text>
          <Text style={styles.headerSub}>Halo, {user?.name}</Text>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, isOnline ? styles.dotOnline : styles.dotOffline]} />
            <Text style={styles.statusPillText}>
              {isSyncing ? 'Menyinkronkan...' : isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.menuBtn} onPress={openDrawer}>
          <View style={styles.menuLine} />
          <View style={[styles.menuLine, { width: 16 }]} />
          <View style={styles.menuLine} />
        </TouchableOpacity>
      </View>

      {fromCache && (
        <View style={styles.cacheNotice}>
          <Text style={styles.cacheNoticeText}>Menampilkan data cache terakhir</Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#2563eb" />
      ) : (
        <FlatList
          data={reports}
          keyExtractor={item => item.id.toString()}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReports} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyText}>
                {isOnline ? 'Belum ada laporan' : 'Tidak ada data cache'}
              </Text>
              <Text style={styles.emptySub}>Tap tombol di bawah untuk membuat laporan</Text>
            </View>
          }
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('AddReport')}>
        <Text style={styles.fabText}>+ Tambah Laporan</Text>
      </TouchableOpacity>

      <Modal visible={!!selectedPhoto} transparent animationType="fade">
        <TouchableOpacity style={styles.photoModalOverlay} onPress={() => setSelectedPhoto(null)}>
          {selectedPhoto && <Image source={{ uri: selectedPhoto }} style={styles.photoFull} resizeMode="contain" />}
          <Text style={styles.photoModalClose}>Tap untuk tutup</Text>
        </TouchableOpacity>
      </Modal>

      {drawerOpen && (
        <TouchableWithoutFeedback onPress={closeDrawer}>
          <Animated.View style={[styles.overlay, { opacity: overlayAnim }]} />
        </TouchableWithoutFeedback>
      )}

      <Animated.View style={[styles.drawer, { transform: [{ translateX: drawerAnim }] }]}>
        <View style={styles.drawerHeader}>
          <View style={styles.drawerAvatar}>
            <Text style={styles.drawerAvatarText}>
              {(user?.name || 'U')[0].toUpperCase()}
            </Text>
          </View>
          <Text style={styles.drawerName}>{user?.name}</Text>
          <Text style={styles.drawerEmail}>{user?.email}</Text>
          <View style={styles.drawerRoleBadge}>
            <Text style={styles.drawerRoleText}>Mahasiswa</Text>
          </View>
        </View>

        <View style={styles.drawerMenu}>
          <TouchableOpacity style={styles.drawerItem} onPress={() => { closeDrawer(); }}>
            <Text style={styles.drawerItemIcon}>📋</Text>
            <Text style={styles.drawerItemText}>Laporan Saya</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.drawerItem}
            onPress={() => { closeDrawer(); setTimeout(() => navigation.navigate('Community'), 300); }}>
            <Text style={styles.drawerItemIcon}>💬</Text>
            <Text style={styles.drawerItemText}>Ulasan Komunitas</Text>
          </TouchableOpacity>

          <View style={styles.drawerDivider} />

          <View style={styles.drawerStatusRow}>
            <View style={[styles.drawerStatusDot, isOnline ? styles.dotOnline : styles.dotOffline]} />
            <Text style={styles.drawerStatusText}>
              {isSyncing ? 'Menyinkronkan...' : isOnline ? 'Terhubung' : 'Tidak ada koneksi'}
            </Text>
            {pendingCount > 0 && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingCount}</Text>
              </View>
            )}
          </View>

          <View style={styles.drawerDivider} />

          <TouchableOpacity style={[styles.drawerItem, styles.drawerLogout]} onPress={handleLogout}>
            <Text style={styles.drawerItemIcon}>🚪</Text>
            <Text style={styles.drawerLogoutText}>Keluar</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#2563eb', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 18,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
  },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', letterSpacing: 0.3 },
  headerSub: { color: '#bfdbfe', fontSize: 13, marginTop: 2 },
  statusPill: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  dotOnline: { backgroundColor: '#4ade80' },
  dotOffline: { backgroundColor: '#f87171' },
  statusPillText: { color: '#e0f2fe', fontSize: 11, fontWeight: '500' },
  menuBtn: { padding: 8, gap: 5, justifyContent: 'center' },
  menuLine: { width: 22, height: 2.5, backgroundColor: '#fff', borderRadius: 2 },
  cacheNotice: { backgroundColor: '#fffbeb', paddingHorizontal: 16, paddingVertical: 8 },
  cacheNoticeText: { fontSize: 12, color: '#92400e' },
  card: { backgroundColor: '#fff', borderRadius: 16, marginBottom: 14, elevation: 2, overflow: 'hidden' },
  thumbnail: { width: '100%', height: 180 },
  photoHint: { fontSize: 11, color: '#2563eb', textAlign: 'center', paddingVertical: 4, backgroundColor: '#eff6ff' },
  noPhoto: { backgroundColor: '#f1f5f9', padding: 18, alignItems: 'center' },
  noPhotoText: { color: '#94a3b8', fontSize: 13 },
  cardBody: { padding: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  cardTitle: { fontSize: 15, fontWeight: 'bold', flex: 1, marginRight: 8, color: '#111827' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: 'bold' },
  categoryTag: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  cardDesc: { color: '#6b7280', fontSize: 13, marginBottom: 6, lineHeight: 18 },
  cardMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  editBtn: { flex: 1, backgroundColor: '#eff6ff', borderRadius: 10, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe' },
  editBtnDisabled: { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0' },
  editBtnText: { color: '#2563eb', fontWeight: '600', fontSize: 13 },
  editBtnTextDisabled: { color: '#94a3b8' },
  feedbackBtn: { flex: 1, backgroundColor: '#fef9c3', borderRadius: 10, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#fde68a' },
  feedbackBtnText: { color: '#92400e', fontWeight: '600', fontSize: 13 },
  deleteBtn: { flex: 1, backgroundColor: '#fee2e2', borderRadius: 10, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#fecaca' },
  deleteBtnText: { color: '#dc2626', fontWeight: '600', fontSize: 13 },
  deleteSmallBtn: { marginTop: 8, alignSelf: 'flex-end' },
  deleteSmallText: { fontSize: 12, color: '#94a3b8', textDecorationLine: 'underline' },
  emptyContainer: { alignItems: 'center', paddingTop: 80 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, fontWeight: 'bold', color: '#374151', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#9ca3af' },
  fab: {
    position: 'absolute', bottom: 24, left: 20, right: 20,
    backgroundColor: '#2563eb', borderRadius: 14, padding: 16,
    alignItems: 'center', elevation: 6,
  },
  fabText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  photoModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  photoFull: { width: '100%', height: 400, borderRadius: 8 },
  photoModalClose: { color: '#9ca3af', fontSize: 12, marginTop: 16 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 10 },
  drawer: {
    position: 'absolute', top: 0, left: 0, bottom: 0,
    width: DRAWER_WIDTH, backgroundColor: '#fff', zIndex: 20,
    elevation: 16,
  },
  drawerHeader: {
    backgroundColor: '#1e40af', paddingTop: 60, paddingBottom: 24, paddingHorizontal: 20,
  },
  drawerAvatar: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  drawerAvatarText: { fontSize: 24, fontWeight: 'bold', color: '#1e40af' },
  drawerName: { fontSize: 17, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  drawerEmail: { fontSize: 12, color: '#bfdbfe', marginBottom: 10 },
  drawerRoleBadge: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  drawerRoleText: { color: '#e0f2fe', fontSize: 11, fontWeight: '600' },
  drawerMenu: { flex: 1, paddingTop: 8 },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, gap: 14 },
  drawerItemIcon: { fontSize: 20, width: 28, textAlign: 'center' },
  drawerItemText: { fontSize: 15, color: '#1e293b', fontWeight: '500' },
  drawerDivider: { height: 1, backgroundColor: '#f1f5f9', marginHorizontal: 20, marginVertical: 4 },
  drawerStatusRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 10 },
  drawerStatusDot: { width: 8, height: 8, borderRadius: 4 },
  drawerStatusText: { fontSize: 13, color: '#64748b', flex: 1 },
  pendingBadge: { backgroundColor: '#f59e0b', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  pendingBadgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  drawerLogout: { marginTop: 4 },
  drawerLogoutText: { fontSize: 15, color: '#dc2626', fontWeight: '500' },
});
