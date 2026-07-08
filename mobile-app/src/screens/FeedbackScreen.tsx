import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, ScrollView, Animated
} from 'react-native';
import { api } from '../config/api';

export default function FeedbackScreen({ route, navigation }: any) {
  const { report } = route.params;
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [existingFeedback, setExistingFeedback] = useState<any>(null);
  const [scaleAnims] = useState(
    Array.from({ length: 5 }, () => new Animated.Value(1))
  );

  useEffect(() => {
    checkExisting();
  }, []);

  const checkExisting = async () => {
    try {
      const res = await api.get(`/api/feedbacks/check/${report.id}`);
      if (res.data.hasFeedback) {
        setExistingFeedback(res.data.data);
        setRating(res.data.data.rating);
        setComment(res.data.data.comment || '');
      }
    } catch {
      // tidak ada feedback sebelumnya
    } finally {
      setChecking(false);
    }
  };

  const animateStar = (index: number) => {
    Animated.sequence([
      Animated.timing(scaleAnims[index], {
        toValue: 1.4, duration: 100, useNativeDriver: true,
      }),
      Animated.timing(scaleAnims[index], {
        toValue: 1, duration: 100, useNativeDriver: true,
      }),
    ]).start();
  };

  const handleStarPress = (val: number) => {
    setRating(val);
    animateStar(val - 1);
  };

  const getRatingLabel = () => {
    const labels = ['', 'Sangat Buruk', 'Buruk', 'Cukup', 'Baik', 'Sangat Baik'];
    return labels[rating] || '';
  };

  const getRatingColor = () => {
    const colors = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
    return colors[rating] || '#9ca3af';
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Perlu Rating', 'Pilih bintang terlebih dahulu');
      return;
    }
    setLoading(true);
    try {
      await api.post('/api/feedbacks', {
        report_id: report.id,
        rating,
        comment,
      });
      Alert.alert(
        existingFeedback ? 'Feedback Diperbarui' : 'Terima Kasih!',
        'Feedback kamu sudah tersimpan.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.response?.data?.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingBottom: 48 }}>
      {/* Info laporan */}
      <View style={styles.reportCard}>
        <Text style={styles.reportLabel}>Laporan</Text>
        <Text style={styles.reportTitle}>{report.title}</Text>
        <View style={styles.resolvedBadge}>
          <Text style={styles.resolvedText}>Resolved</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>
        {existingFeedback ? 'Perbarui Feedback Kamu' : 'Bagaimana pelayanannya?'}
      </Text>
      <Text style={styles.sectionSub}>
        Berikan penilaian untuk membantu meningkatkan kualitas layanan
      </Text>

      {/* Bintang rating */}
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map(i => (
          <TouchableOpacity key={i} onPress={() => handleStarPress(i)} activeOpacity={0.7}>
            <Animated.Text
              style={[styles.star, { transform: [{ scale: scaleAnims[i - 1] }] }]}>
              {i <= rating ? '★' : '☆'}
            </Animated.Text>
          </TouchableOpacity>
        ))}
      </View>

      {rating > 0 && (
        <Text style={[styles.ratingLabel, { color: getRatingColor() }]}>
          {getRatingLabel()}
        </Text>
      )}

      {/* Kolom komentar */}
      <Text style={styles.inputLabel}>Komentar (opsional)</Text>
      <TextInput
        style={styles.input}
        placeholder="Ceritakan pengalamanmu..."
        placeholderTextColor="#9ca3af"
        value={comment}
        onChangeText={setComment}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />

      <TouchableOpacity
        style={[styles.submitBtn, rating === 0 && styles.submitBtnDisabled]}
        onPress={handleSubmit}
        disabled={loading || rating === 0}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.submitBtnText}>
              {existingFeedback ? 'Perbarui Feedback' : 'Kirim Feedback'}
            </Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  reportCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 24, elevation: 2,
    borderLeftWidth: 4, borderLeftColor: '#10b981',
  },
  reportLabel: { fontSize: 11, color: '#6b7280', fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  reportTitle: { fontSize: 16, fontWeight: 'bold', color: '#111827', marginBottom: 8 },
  resolvedBadge: { alignSelf: 'flex-start', backgroundColor: '#d1fae5',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  resolvedText: { fontSize: 11, fontWeight: 'bold', color: '#065f46' },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#111827',
    textAlign: 'center', marginBottom: 6 },
  sectionSub: { fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 28 },
  starsContainer: { flexDirection: 'row', justifyContent: 'center',
    gap: 8, marginBottom: 12 },
  star: { fontSize: 48, color: '#f59e0b' },
  ratingLabel: { fontSize: 15, fontWeight: 'bold', textAlign: 'center', marginBottom: 24 },
  inputLabel: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#e5e7eb', fontSize: 14,
    minHeight: 100, marginBottom: 24, color: '#111827',
  },
  submitBtn: { backgroundColor: '#2563eb', borderRadius: 12, padding: 16, alignItems: 'center' },
  submitBtnDisabled: { backgroundColor: '#93c5fd' },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
