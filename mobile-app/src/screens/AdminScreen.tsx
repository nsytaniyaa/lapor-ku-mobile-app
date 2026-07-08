import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Dimensions, Modal, FlatList,
  Animated, TouchableWithoutFeedback,
} from 'react-native';
import { BarChart, PieChart } from 'react-native-chart-kit';
import { api } from '../config/api';
import { exportReportsToExcel } from '../utils/exportExcel';
import { STATUS_COLORS, STATUS_OPTIONS } from '../constants/categories';
import { useAuth } from '../context/AuthContext';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_WIDTH = SCREEN_WIDTH - 48;
const DRAWER_WIDTH = SCREEN_WIDTH * 0.75;

const MONTHS = [
  { value: '01', label: 'Januari' }, { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },   { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },     { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },    { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },{ value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },{ value: '12', label: 'Desember' },
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => String(currentYear - i));

interface Stats {
  byMonth: { month: string; total: string }[];
  byCategory: { category: string; total: string }[];
  byStatus: { status: string; total: string }[];
}

interface Feedback {
  id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
  report_title: string;
}

const chartConfig = {
  backgroundColor: '#fff',
  backgroundGradientFrom: '#fff',
  backgroundGradientTo: '#fff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(30, 64, 175, ${opacity})`,
  labelColor: () => '#6b7280',
  style: { borderRadius: 8 },
};

const PIE_COLORS = ['#f59e0b','#3b82f6','#10b981','#8b5cf6','#ef4444','#06b6d4','#84cc16'];
const RATING_COLORS = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];

export default function AdminScreen({ navigation }: any) {
  const { logout, user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [feedbackStats, setFeedbackStats] = useState<{ average: string; total: string } | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard'|'stats'|'ratings'|'export'>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;
  const [selectedMonth, setSelectedMonth] = useState(
    String(new Date().getMonth() + 1).padStart(2, '0')
  );
  const [selectedYear, setSelectedYear] = useState(String(currentYear));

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

  const fetchAll = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [statsRes, feedRes] = await Promise.all([
        api.get('/api/reports/admin/stats'),
        api.get('/api/feedbacks/all'),
      ]);
      setStats(statsRes.data);
      setFeedbacks(feedRes.data.data.slice(0, 10));
      setFeedbackStats(feedRes.data.stats);
    } catch {
      Alert.alert('Error', 'Gagal memuat data');
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleLogout = () => {
    closeDrawer();
    setTimeout(() => {
      Alert.alert('Keluar', 'Yakin ingin keluar dari akun admin?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: logout },
      ]);
    }, 300);
  };

  const totalReports = stats?.byStatus.reduce((s, x) => s + parseInt(x.total), 0) ?? 0;
  const pendingCount = stats?.byStatus.find(s => s.status === 'pending')?.total ?? '0';
  const resolvedCount = stats?.byStatus.find(s => s.status === 'resolved')?.total ?? '0';
  const avgRating = feedbackStats?.average ? parseFloat(feedbackStats.average).toFixed(1) : '—';
  const totalFeedbacks = parseInt(feedbackStats?.total || '0');

  const selectedMonthLabel = MONTHS.find(m => m.value === selectedMonth)?.label ?? selectedMonth;

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/api/reports/admin/all', {
        params: { month: parseInt(selectedMonth), year: parseInt(selectedYear) },
      });
      if (res.data.data.length === 0) {
        Alert.alert('Info', `Tidak ada laporan di ${selectedMonthLabel} ${selectedYear}`);
        return;
      }
      await exportReportsToExcel(res.data.data, selectedMonthLabel, selectedYear);
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Terjadi kesalahan');
    } finally {
      setExporting(false);
    }
  };

  const renderStars = (rating: number, size = 13) =>
    [1,2,3,4,5].map(i => (
      <Text key={i} style={{ color: i <= rating ? '#f59e0b' : '#e5e7eb', fontSize: size }}>★</Text>
    ));

  const navItems = [
    { key: 'dashboard', icon: '🏠', label: 'Dashboard' },
    { key: 'stats',     icon: '📊', label: 'Statistik' },
    { key: 'ratings',   icon: '💬', label: 'Ulasan' },
    { key: 'export',    icon: '📥', label: 'Export Excel' },
  ];

  if (loadingStats) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e40af" />
        <Text style={styles.loadingText}>Memuat data...</Text>
      </View>
    );
  }

  const renderDashboard = () => (
    <>
      {/* Summary 4 kartu */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { borderTopColor: '#1e40af' }]}>
          <Text style={[styles.summaryValue, { color: '#1e40af' }]}>{totalReports}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={[styles.summaryCard, { borderTopColor: '#f59e0b' }]}>
          <Text style={[styles.summaryValue, { color: '#f59e0b' }]}>{pendingCount}</Text>
          <Text style={styles.summaryLabel}>Pending</Text>
        </View>
        <View style={[styles.summaryCard, { borderTopColor: '#10b981' }]}>
          <Text style={[styles.summaryValue, { color: '#10b981' }]}>{resolvedCount}</Text>
          <Text style={styles.summaryLabel}>Resolved</Text>
        </View>
        <View style={[styles.summaryCard, { borderTopColor: '#f59e0b' }]}>
          <Text style={[styles.summaryValue, { color: '#f59e0b', fontSize: 18 }]}>{avgRating}</Text>
          <Text style={styles.summaryLabel}>Rating</Text>
        </View>
      </View>

      {/* Quick action: Kelola Laporan */}
      <TouchableOpacity
        style={styles.manageBtn}
        onPress={() => navigation.navigate('AdminReports')}>
        <Text style={styles.manageBtnIcon}>📋</Text>
        <Text style={styles.manageBtnText}>Kelola Semua Laporan</Text>
        <Text style={styles.manageBtnArrow}>→</Text>
      </TouchableOpacity>

      {/* Rating ringkasan di dashboard */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Rating komunitas</Text>
        <View style={styles.ratingMainRow}>
          <Text style={styles.ratingAvgBig}>{avgRating}</Text>
          <View>
            <View style={{ flexDirection: 'row', gap: 2, marginBottom: 4 }}>
              {renderStars(Math.round(parseFloat(avgRating === '—' ? '0' : avgRating)), 18)}
            </View>
            <Text style={styles.ratingTotalText}>{totalFeedbacks} ulasan</Text>
          </View>
        </View>
        {[5,4,3,2,1].map(r => {
          const count = feedbacks.filter(f => f.rating === r).length;
          const pct = feedbacks.length > 0 ? (count / feedbacks.length) * 100 : 0;
          return (
            <View key={r} style={styles.barRow}>
              <Text style={styles.barLabel}>{r}</Text>
              <Text style={{ color: '#f59e0b', fontSize: 10 }}>★</Text>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: RATING_COLORS[r] }]} />
              </View>
              <Text style={styles.barCount}>{count}</Text>
            </View>
          );
        })}

        {/* Komentar terbaru */}
        {feedbacks.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.cardTitle, { marginBottom: 8 }]}>Komentar terbaru</Text>
            {feedbacks.slice(0, 3).map(fb => (
              <View key={fb.id} style={styles.feedbackCard}>
                <View style={styles.feedbackTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{(fb.user_name || 'U')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.feedbackUser}>{fb.user_name || 'Pengguna'}</Text>
                    <Text style={styles.feedbackDate}>
                      {new Date(fb.created_at).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric' })}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 1 }}>
                    {renderStars(fb.rating, 11)}
                  </View>
                </View>
                {fb.comment ? (
                  <Text style={styles.feedbackComment}>"{fb.comment}"</Text>
                ) : null}
                <Text style={styles.feedbackReport}>{fb.report_title}</Text>
              </View>
            ))}
            {feedbacks.length > 3 && (
              <TouchableOpacity onPress={() => setActiveTab('ratings')} style={styles.seeAllBtn}>
                <Text style={styles.seeAllText}>Lihat semua {totalFeedbacks} ulasan</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Status breakdown */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Status laporan</Text>
        {stats?.byStatus.map(s => {
          const pct = totalReports > 0 ? ((parseInt(s.total) / totalReports) * 100).toFixed(0) : '0';
          const opt = STATUS_OPTIONS.find(o => o.value === s.status);
          return (
            <View key={s.status} style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[s.status] || '#ccc' }]} />
              <Text style={styles.statusLabel}>{opt?.label ?? s.status}</Text>
              <View style={styles.statusBarBg}>
                <View style={[styles.statusBarFill, {
                  width: `${pct}%` as any,
                  backgroundColor: STATUS_COLORS[s.status] || '#ccc',
                }]} />
              </View>
              <Text style={styles.statusCount}>{s.total} ({pct}%)</Text>
            </View>
          );
        })}
      </View>
    </>
  );

  const renderStats = () => (
    <>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Laporan per bulan</Text>
        {stats?.byMonth.length ? (
          <BarChart
            data={{
              labels: stats.byMonth.map(m => m.month.slice(5)),
              datasets: [{ data: stats.byMonth.map(m => parseInt(m.total)) }],
            }}
            width={CHART_WIDTH} height={200}
            chartConfig={chartConfig} style={{ borderRadius: 8, marginLeft: -16 }}
            showValuesOnTopOfBars yAxisLabel="" yAxisSuffix="" fromZero
          />
        ) : <Text style={styles.noData}>Belum ada data</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Masalah per kategori</Text>
        {stats?.byCategory && stats.byCategory.length > 0 ? (
          <PieChart
            data={stats.byCategory.map((c, i) => ({
              name: c.category, population: parseInt(c.total),
              color: PIE_COLORS[i % PIE_COLORS.length],
              legendFontColor: '#374151', legendFontSize: 12,
            }))}
            width={CHART_WIDTH} height={200}
            chartConfig={chartConfig} accessor="population"
            backgroundColor="transparent" paddingLeft="8" absolute
          />
        ) : <Text style={styles.noData}>Belum ada data</Text>}
      </View>
    </>
  );

  const renderRatings = () => (
    <View style={styles.card}>
      <View style={styles.ratingMainRow}>
        <Text style={styles.ratingAvgBig}>{avgRating}</Text>
        <View>
          <View style={{ flexDirection: 'row', gap: 2, marginBottom: 4 }}>
            {renderStars(Math.round(parseFloat(avgRating === '—' ? '0' : avgRating)), 20)}
          </View>
          <Text style={styles.ratingTotalText}>{totalFeedbacks} ulasan total</Text>
        </View>
      </View>

      {[5,4,3,2,1].map(r => {
        const count = feedbacks.filter(f => f.rating === r).length;
        const pct = feedbacks.length > 0 ? (count / feedbacks.length) * 100 : 0;
        return (
          <View key={r} style={styles.barRow}>
            <Text style={styles.barLabel}>{r}</Text>
            <Text style={{ color: '#f59e0b', fontSize: 10 }}>★</Text>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: RATING_COLORS[r] }]} />
            </View>
            <Text style={styles.barCount}>{count}</Text>
          </View>
        );
      })}

      <View style={{ marginTop: 16 }}>
        {feedbacks.length === 0 ? (
          <Text style={styles.noData}>Belum ada ulasan dari pengguna</Text>
        ) : feedbacks.map(fb => (
          <View key={fb.id} style={[styles.feedbackCard, { marginBottom: 10 }]}>
            <View style={styles.feedbackTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(fb.user_name || 'U')[0].toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.feedbackUser}>{fb.user_name || 'Pengguna'}</Text>
                <Text style={styles.feedbackDate}>
                  {new Date(fb.created_at).toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })}
                </Text>
              </View>
              <View style={[styles.ratingBadge, { backgroundColor: RATING_COLORS[fb.rating] + '20' }]}>
                <Text style={[styles.ratingBadgeText, { color: RATING_COLORS[fb.rating] }]}>{fb.rating}/5</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 1, marginBottom: 6 }}>
              {renderStars(fb.rating, 14)}
            </View>
            {fb.comment ? (
              <Text style={styles.feedbackComment}>"{fb.comment}"</Text>
            ) : null}
            <View style={styles.reportRefRow}>
              <Text style={styles.reportRefText} numberOfLines={1}>Laporan: {fb.report_title}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const renderExport = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Export laporan ke Excel</Text>
      <Text style={styles.exportDesc}>Pilih periode yang ingin diekspor</Text>

      <Text style={styles.fieldLabel}>Bulan</Text>
      <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowMonthPicker(true)}>
        <Text style={styles.pickerBtnText}>{selectedMonthLabel}</Text>
        <Text style={styles.pickerArrow}>▼</Text>
      </TouchableOpacity>

      <Text style={styles.fieldLabel}>Tahun</Text>
      <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowYearPicker(true)}>
        <Text style={styles.pickerBtnText}>{selectedYear}</Text>
        <Text style={styles.pickerArrow}>▼</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.exportBtn, exporting && { backgroundColor: '#93c5fd' }]}
        onPress={handleExport} disabled={exporting}>
        {exporting
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.exportBtnText}>Export {selectedMonthLabel} {selectedYear}</Text>
        }
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>LAPOR-ADMIN</Text>
          <Text style={styles.headerSub}>Halo, {user?.name || 'Admin'}</Text>
          <View style={styles.statusPill}>
            <View style={styles.dotOnline} />
            <Text style={styles.statusPillText}>Online</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.menuBtn} onPress={openDrawer}>
          <View style={styles.menuLine} />
          <View style={[styles.menuLine, { width: 16 }]} />
          <View style={styles.menuLine} />
        </TouchableOpacity>
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {navItems.map(item => (
          <TouchableOpacity
            key={item.key}
            style={[styles.tabItem, activeTab === item.key && styles.tabItemActive]}
            onPress={() => setActiveTab(item.key as any)}>
            <Text style={styles.tabIcon}>{item.icon}</Text>
            <Text style={[styles.tabLabel, activeTab === item.key && styles.tabLabelActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'stats'     && renderStats()}
        {activeTab === 'ratings'   && renderRatings()}
        {activeTab === 'export'    && renderExport()}
      </ScrollView>

      {/* Month picker modal */}
      <Modal visible={showMonthPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setShowMonthPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pilih Bulan</Text>
            <FlatList data={MONTHS} keyExtractor={m => m.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, selectedMonth === item.value && styles.modalItemSelected]}
                  onPress={() => { setSelectedMonth(item.value); setShowMonthPicker(false); }}>
                  <Text style={[styles.modalItemText, selectedMonth === item.value && { color: '#1e40af', fontWeight: '500' }]}>
                    {item.label}
                  </Text>
                  {selectedMonth === item.value && <Text style={{ color: '#1e40af' }}>✓</Text>}
                </TouchableOpacity>
              )} />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Year picker modal */}
      <Modal visible={showYearPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setShowYearPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pilih Tahun</Text>
            <FlatList data={YEARS} keyExtractor={y => y}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, selectedYear === item && styles.modalItemSelected]}
                  onPress={() => { setSelectedYear(item); setShowYearPicker(false); }}>
                  <Text style={[styles.modalItemText, selectedYear === item && { color: '#1e40af', fontWeight: '500' }]}>
                    {item}
                  </Text>
                  {selectedYear === item && <Text style={{ color: '#1e40af' }}>✓</Text>}
                </TouchableOpacity>
              )} />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Drawer overlay */}
      {drawerOpen && (
        <TouchableWithoutFeedback onPress={closeDrawer}>
          <Animated.View style={[styles.overlay, { opacity: overlayAnim }]} />
        </TouchableWithoutFeedback>
      )}

      {/* Sidebar drawer */}
      <Animated.View style={[styles.drawer, { transform: [{ translateX: drawerAnim }] }]}>
        <View style={styles.drawerHeader}>
          <View style={styles.drawerAvatar}>
            <Text style={styles.drawerAvatarText}>{(user?.name || 'A')[0].toUpperCase()}</Text>
          </View>
          <Text style={styles.drawerName}>{user?.name || 'Admin'}</Text>
          <Text style={styles.drawerEmail}>{user?.email}</Text>
          <View style={styles.drawerRoleBadge}>
            <Text style={styles.drawerRoleText}>Admin</Text>
          </View>
        </View>

        <View style={styles.drawerMenu}>
          {navItems.map(item => (
            <TouchableOpacity
              key={item.key}
              style={[styles.drawerItem, activeTab === item.key && styles.drawerItemActive]}
              onPress={() => { setActiveTab(item.key as any); closeDrawer(); }}>
              <Text style={styles.drawerItemIcon}>{item.icon}</Text>
              <Text style={[styles.drawerItemText, activeTab === item.key && { color: '#1e40af', fontWeight: '500' }]}>
                {item.label}
              </Text>
              {activeTab === item.key && <View style={styles.drawerActiveBar} />}
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.drawerItem}
            onPress={() => { closeDrawer(); setTimeout(() => navigation.navigate('AdminReports'), 300); }}>
            <Text style={styles.drawerItemIcon}>📋</Text>
            <Text style={styles.drawerItemText}>Kelola Laporan</Text>
          </TouchableOpacity>

          <View style={styles.drawerDivider} />

          <TouchableOpacity style={[styles.drawerItem, { marginTop: 4 }]} onPress={handleLogout}>
            <Text style={styles.drawerItemIcon}>🚪</Text>
            <Text style={[styles.drawerItemText, { color: '#dc2626' }]}>Keluar</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f8' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#6b7280' },

  header: {
    backgroundColor: '#1e40af', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
  },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  headerSub: { color: '#bfdbfe', fontSize: 12, marginTop: 1 },
  statusPill: {
    marginTop: 8, alignSelf: 'flex-start',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.2)',
  },
  dotOnline: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ade80' },
  statusPillText: { color: '#e0f2fe', fontSize: 11, fontWeight: '500' },
  menuBtn: { padding: 8, gap: 5, justifyContent: 'center' },
  menuLine: { width: 22, height: 2.5, backgroundColor: '#fff', borderRadius: 2 },

  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 0.5, borderBottomColor: '#e2e8f0',
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1, alignItems: 'center', paddingVertical: 8,
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabItemActive: { borderBottomColor: '#1e40af' },
  tabIcon: { fontSize: 16, marginBottom: 2 },
  tabLabel: { fontSize: 10, color: '#94a3b8' },
  tabLabelActive: { color: '#1e40af', fontWeight: '500' },

  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  summaryCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 10,
    alignItems: 'center', borderTopWidth: 3, elevation: 1,
  },
  summaryValue: { fontSize: 22, fontWeight: 'bold', color: '#111827' },
  summaryLabel: { fontSize: 10, color: '#6b7280', marginTop: 2 },
  
  manageBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 0.5,
    borderRadius: 10, padding: 14, marginBottom: 12, gap: 10,
  },
  manageBtnIcon: { fontSize: 18 },
  manageBtnText: { flex: 1, color: '#1e40af', fontWeight: '500', fontSize: 13 },
  manageBtnArrow: { color: '#1e40af', fontSize: 16 },

  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    marginBottom: 12, elevation: 1,
  },
  cardTitle: { fontSize: 13, fontWeight: '500', color: '#111827', marginBottom: 10 },

  ratingMainRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  ratingAvgBig: { fontSize: 40, fontWeight: 'bold', color: '#111827' },
  ratingTotalText: { fontSize: 12, color: '#6b7280' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  barLabel: { fontSize: 11, color: '#374151', width: 10, textAlign: 'right' },
  barBg: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 3, height: 6, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  barCount: { fontSize: 11, color: '#6b7280', width: 18, textAlign: 'right' },

  feedbackCard: {
    backgroundColor: '#f8fafc', borderRadius: 10, padding: 10,
    marginBottom: 8, borderWidth: 0.5, borderColor: '#e2e8f0',
  },
  feedbackTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  avatar: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: '#1e40af',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  feedbackUser: { fontSize: 12, fontWeight: '500', color: '#111827' },
  feedbackDate: { fontSize: 10, color: '#9ca3af' },
  feedbackComment: {
    fontSize: 12, color: '#374151', fontStyle: 'italic', lineHeight: 18,
    marginBottom: 5, paddingLeft: 10,
    borderLeftWidth: 2, borderLeftColor: '#e2e8f0',
  },
  feedbackReport: { fontSize: 10, color: '#9ca3af' },
  seeAllBtn: { alignItems: 'center', paddingVertical: 8 },
  seeAllText: { color: '#1e40af', fontSize: 12, fontWeight: '500' },

  ratingBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  ratingBadgeText: { fontWeight: 'bold', fontSize: 11 },
  reportRefRow: { marginTop: 5 },
  reportRefText: { fontSize: 10, color: '#9ca3af' },

  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 12, color: '#374151', width: 75 },
  statusBarBg: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 3, height: 8, overflow: 'hidden' },
  statusBarFill: { height: 8, borderRadius: 3 },
  statusCount: { fontSize: 11, color: '#6b7280', width: 60, textAlign: 'right' },

  noData: { color: '#9ca3af', textAlign: 'center', paddingVertical: 20 },

  exportDesc: { fontSize: 12, color: '#6b7280', marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 6 },
  pickerBtn: {
    backgroundColor: '#f8fafc', borderRadius: 8, padding: 12, marginBottom: 14,
    flexDirection: 'row', justifyContent: 'space-between',
    borderWidth: 0.5, borderColor: '#e2e8f0',
  },
  pickerBtnText: { fontSize: 14, color: '#111827' },
  pickerArrow: { color: '#6b7280' },
  exportBtn: {
    backgroundColor: '#1e40af', borderRadius: 10, padding: 14,
    alignItems: 'center', marginTop: 4,
  },
  exportBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 16,
    borderTopRightRadius: 16, padding: 20, maxHeight: '65%',
  },
  modalTitle: { fontSize: 16, fontWeight: '500', marginBottom: 14, textAlign: 'center' },
  modalItem: {
    padding: 14, borderBottomWidth: 0.5, borderBottomColor: '#f1f5f9',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  modalItemSelected: { backgroundColor: '#eff6ff' },
  modalItemText: { fontSize: 14, color: '#374151' },

  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 10 },
  drawer: {
    position: 'absolute', top: 0, left: 0, bottom: 0,
    width: DRAWER_WIDTH, backgroundColor: '#fff', zIndex: 20, elevation: 16,
  },
  drawerHeader: {
    backgroundColor: '#1e40af', paddingTop: 60, paddingBottom: 20, paddingHorizontal: 20,
  },
  drawerAvatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  drawerAvatarText: { fontSize: 22, fontWeight: 'bold', color: '#1e40af' },
  drawerName: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  drawerEmail: { fontSize: 11, color: '#bfdbfe', marginBottom: 8 },
  drawerRoleBadge: {
    alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20,
  },
  drawerRoleText: { color: '#e0f2fe', fontSize: 11, fontWeight: '500' },
  drawerMenu: { flex: 1, paddingTop: 6 },
  drawerItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 13, gap: 12, position: 'relative',
  },
  drawerItemActive: { backgroundColor: '#eff6ff' },
  drawerActiveBar: {
    position: 'absolute', right: 0, top: 8, bottom: 8,
    width: 3, backgroundColor: '#1e40af', borderRadius: 2,
  },
  drawerItemIcon: { fontSize: 18, width: 26, textAlign: 'center' },
  drawerItemText: { fontSize: 14, color: '#1e293b' },
  drawerDivider: { height: 0.5, backgroundColor: '#f1f5f9', marginHorizontal: 20, marginVertical: 4 },
});
