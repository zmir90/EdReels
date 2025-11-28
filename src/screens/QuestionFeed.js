import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';

export default function QuestionFeed({ session, onQuestionClick }) {
  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchSubjects();
    fetchQuestions();
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [selectedSubjectId]);

  const fetchSubjects = async () => {
    const { data } = await supabase.from('subjects').select('*').order('id');
    if (data) setSubjects(data);
  };

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('questions')
        .select(`*, profiles:user_id (username, avatar_url), subjects:subject_id (name)`)
        .order('created_at', { ascending: false });

      if (selectedSubjectId) query = query.eq('subject_id', selectedSubjectId);

      const { data, error } = await query;
      if (!error) setQuestions(data || []);
    } catch (err) { console.error(err); } 
    finally { setLoading(false); setRefreshing(false); }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchQuestions();
  };

  const renderFilterHeader = () => (
    <View style={{ paddingVertical: 10, paddingLeft: 10, backgroundColor: '#F2F2F7' }}>
      <FlatList
        data={[{ id: null, name: 'Tümü' }, ...subjects]}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id ? item.id.toString() : 'all'}
        renderItem={({ item }) => {
          const isSelected = selectedSubjectId === item.id;
          return (
            <TouchableOpacity onPress={() => setSelectedSubjectId(item.id)} style={[styles.filterBadge, isSelected && styles.filterBadgeActive]}>
              <Text style={[styles.filterText, isSelected && styles.filterTextActive]}>{item.name}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {renderFilterHeader()}
      {loading ? <ActivityIndicator style={{ marginTop: 50 }} color="#007AFF" /> : (
        <FlatList
          data={questions}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 15, paddingBottom: 100 }}
          refreshing={refreshing}
          onRefresh={onRefresh}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => onQuestionClick(item)}>
              <View style={styles.header}>
                <View style={styles.userInfo}>
                  {item.profiles?.avatar_url ? <Image source={{ uri: item.profiles.avatar_url }} style={styles.avatar} /> : <View style={styles.defaultAvatar}><Ionicons name="person" size={20} color="#fff" /></View>}
                  <View>
                    <Text style={styles.username}>{item.profiles?.username || "Öğrenci"}</Text>
                    <Text style={styles.time}>{new Date(item.created_at).toLocaleDateString()}</Text>
                  </View>
                </View>
                <View style={styles.badge}><Text style={styles.badgeText}>{item.subjects?.name || "Genel"}</Text></View>
              </View>
              {item.description && <Text style={styles.description} numberOfLines={3}>{item.description}</Text>}
              <Image source={{ uri: item.image_url }} style={styles.questionImage} resizeMode="cover" />
              <View style={styles.footer}>
                <View style={styles.actionButton}><Ionicons name="chatbubble-ellipses-outline" size={24} color="#333" /><Text style={styles.actionText}>Cevapla</Text></View>
                {item.is_solved ? <View style={[styles.statusBadge, { backgroundColor: '#34C759' }]}><Ionicons name="checkmark-circle" size={16} color="white" /><Text style={styles.statusText}>Çözüldü</Text></View> : <View style={[styles.statusBadge, { backgroundColor: '#FF9500' }]}><Ionicons name="help-circle" size={16} color="white" /><Text style={styles.statusText}>Bekliyor</Text></View>}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={{ textAlign: 'center', color: '#999', marginTop: 50 }}>Henüz soru yok.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  filterBadge: { backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 10, borderWidth: 1, borderColor: '#e5e5e5' },
  filterBadgeActive: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  filterText: { color: '#333', fontWeight: '600' },
  filterTextActive: { color: 'white' },
  card: { backgroundColor: 'white', borderRadius: 16, marginBottom: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15 },
  userInfo: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  defaultAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#ccc', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  username: { fontWeight: 'bold', fontSize: 15 },
  time: { color: 'gray', fontSize: 12 },
  badge: { backgroundColor: '#E1F5FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { color: '#0288D1', fontSize: 12, fontWeight: 'bold' },
  description: { paddingHorizontal: 15, paddingBottom: 10, fontSize: 15, color: '#333' },
  questionImage: { width: '100%', height: 300, backgroundColor: '#f0f0f0' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderTopWidth: 1, borderTopColor: '#eee' },
  actionButton: { flexDirection: 'row', alignItems: 'center' },
  actionText: { marginLeft: 5, fontWeight: '600', color: '#333' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: { color: 'white', fontSize: 12, fontWeight: 'bold', marginLeft: 5 }
});