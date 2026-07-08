import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl, TouchableOpacity
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../config/api';

interface Feedback {
  id: number;
  report_id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
  report_title: string;
  report_category: string;
}

const RATING_COLORS = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
const RATING_LABELS = ['', 'Sangat Buruk', 'Buruk', 'Cukup', 'Baik', 'Sangat Baik'];

export default function CommunityScreen() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [stats, setStats] = useState<{ average: string; total: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchFeedbacks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/feedbacks/all');
      setFeedbacks(res.data.data);
      setStats(res.data.stats);
    } catch {
      // silent fail
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchFeedbacks(); }, []));

  const renderStars = (rating: number) =>
    [1, 2, 3, 4, 5].map(i => (
      <Text key={i} style={[styles.star, { color: i <= rating ? '#f59e0b' : '#e5e7eb' }]}>
        ★
      </Text>
    ));

  const renderHeader = () => (
    <View>
      {/* Stats card */}
      <View style={styles.statsCard}>
        <View style={styles.statsMain}>
          <Text style={styles.statsAvg}>
            {stats?.average ? parseFloat(stats.average).toFixed(1) : '—'}
          </Text>
          <View>
            <View style={styles.starsRow}>
              {[1,2,3,4,5].map(i => (
                <Text key={i} style={[styles.statsStar,
                  { color: i <= Math.round(parseFloat(stats?.average || '0')) ? '#f59e0b' : '#e5e7eb' }]}>
                  ★
                </Text>
              ))}
            </View>
            <Text style={styles.statsTotal}>{stats?.total || 0} ulasan</Text>
          </View>
        </View>

        {/* Bar chart rating */}
        {[5,4,3,2,1].map(r => {
          const count = feedbacks.filter(f => f.rating === r).length;
          const pct = feedbacks.length > 0 ? (count / feedbacks.length) * 100 : 0;
          return (
            <View key={r} style={styles.barRow}>
              <Text style={styles.barLabel}>{r}</Text>
              <Text style={[styles.barStar, { color: '#f59e0b' }]}>★</Text>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${pct}%` as any,
                  backgroundColor: RATING_COLORS[r] }]} />
              </View>
              <Text style={styles.barCount}>{count}</Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Semua Ulasan</Text>
    </View>
  );

  const renderItem = ({ item }: { item: Feedback }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>
            {(item.user_name || 'U')[0].toUpperCase()}
          </Text>
        </View>
        <View style={styles.cardMeta}>
          <Text style={styles.userName}>{item.user_name || 'Pengguna'}</Text>
          <Text style={styles.dateText}>
            {new Date(item.created_at).toLocaleDateString('id-ID', {
              day: 'numeric', month: 'long', year: 'numeric'
            })}
          </Text>
        </View>
        <View style={[styles.ratingBadge, { backgroundColor: RATING_COLORS[item.rating] + '20' }]}>
          <Text style={[styles.ratingBadgeText, { color: RATING_COLORS[item.rating] }]}>
            {item.rating}/5
          </Text>
        </View>
      </View>

      <View style={styles.starsRow}>{renderStars(item.rating)}</View>
      <Text style={[styles.ratingLabel, { color: RATING_COLORS[item.rating] }]}>
        {RATING_LABELS[item.rating]}
      </Text>

      {item.comment ? (
        <Text style={styles.comment}>"{item.comment}"</Text>
      ) : null}

      <View style={styles.reportRef}>
        <Text style={styles.reportRefText}>
          Laporan: {item.report_title}
        </Text>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryPillText}>{item.report_category}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading && feedbacks.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 60 }} size="large" color="#2563eb" />
      ) : (
        <FlatList
          data={feedbacks}
          keyExtractor={item => item.id.toString()}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchFeedbacks} />}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>💬</Text>
                <Text style={styles.emptyText}>Belum ada ulasan dari komunitas</Text>
                <Text style={styles.emptySub}>Ulasan akan muncul setelah laporan diselesaikan</Text>
              </View>
            ) : null
          }
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  statsCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    marginBottom: 20, elevation: 3,
  },
  statsMain: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  statsAvg: { fontSize: 56, fontWeight: 'bold', color: '#111827' },
  statsStar: { fontSize: 22 },
  statsTotal: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  barLabel: { fontSize: 13, color: '#374151', width: 12, textAlign: 'right' },
  barStar: { fontSize: 13 },
  barBg: { flex: 1, backgroundColor: '#f3f4f6', borderRadius: 4, height: 8, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  barCount: { fontSize: 12, color: '#6b7280', width: 20, textAlign: 'right' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#111827', marginBottom: 12 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 12, elevation: 2,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  avatarCircle: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#2563eb',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  cardMeta: { flex: 1 },
  userName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  dateText: { fontSize: 12, color: '#9ca3af', marginTop: 1 },
  ratingBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  ratingBadgeText: { fontWeight: 'bold', fontSize: 13 },
  starsRow: { flexDirection: 'row', gap: 2, marginBottom: 4 },
  star: { fontSize: 18 },
  ratingLabel: { fontSize: 12, fontWeight: '600', marginBottom: 10 },
  comment: {
    fontSize: 14, color: '#374151', fontStyle: 'italic',
    lineHeight: 20, marginBottom: 12,
    paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: '#e5e7eb',
  },
  reportRef: {
    backgroundColor: '#f8fafc', borderRadius: 8, padding: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  reportRefText: { fontSize: 12, color: '#6b7280', flex: 1, marginRight: 8 },
  categoryPill: { backgroundColor: '#eff6ff', paddingHorizontal: 8,
    paddingVertical: 2, borderRadius: 10 },
  categoryPillText: { fontSize: 11, color: '#2563eb', fontWeight: '600' },
  emptyContainer: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, fontWeight: 'bold', color: '#374151', marginBottom: 6 },
  emptySub: { fontSize: 13, color: '#9ca3af', textAlign: 'center' },
});
