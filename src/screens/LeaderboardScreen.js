import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, Image, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons'; // Madalya ikonları için
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LeaderboardScreen({ onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, xp, rank')
        .order('xp', { ascending: false }) // En yüksek puan en üstte
        .limit(20); // İlk 20 kişi

      if (error) throw error;
      setUsers(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getRankBadge = (index) => {
    if (index === 0) return <FontAwesome5 name="medal" size={24} color="#FFD700" />; // Altın
    if (index === 1) return <FontAwesome5 name="medal" size={24} color="#C0C0C0" />; // Gümüş
    if (index === 2) return <FontAwesome5 name="medal" size={24} color="#CD7F32" />; // Bronz
    return <Text style={styles.rankNumber}>#{index + 1}</Text>;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Liderlik Tablosu 🏆</Text>
        <View style={{ width: 28 }} />
      </View>

      {/* LİSTE */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color="#FFD700" />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 15 }}
          renderItem={({ item, index }) => (
            <View style={[
              styles.card, 
              index === 0 && styles.firstPlace, // 1. sıraya özel stil
              index === 1 && styles.secondPlace,
              index === 2 && styles.thirdPlace
            ]}>
              
              {/* SIRALAMA ROZETİ */}
              <View style={styles.rankContainer}>
                {getRankBadge(index)}
              </View>

              {/* PROFİL RESMİ */}
              {item.avatar_url ? (
                <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.defaultAvatar}>
                  <Ionicons name="person" size={20} color="#fff" />
                </View>
              )}

              {/* İSİM VE RÜTBE */}
              <View style={styles.infoContainer}>
                <Text style={styles.username}>{item.username || "İsimsiz Öğrenci"}</Text>
                <Text style={styles.rankTitle}>{item.rank || "Acemi"}</Text>
              </View>

              {/* PUAN (XP) */}
              <View style={styles.xpContainer}>
                <Text style={styles.xpText}>{item.xp || 0}</Text>
                <Text style={styles.xpLabel}>XP</Text>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#333' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFD700' },
  backButton: { padding: 5 },

  card: { 
    flexDirection: 'row', alignItems: 'center', 
    backgroundColor: '#1E1E1E', 
    padding: 15, borderRadius: 15, marginBottom: 10,
    borderWidth: 1, borderColor: '#333'
  },
  
  // ÖZEL RENKLER
  firstPlace: { borderColor: '#FFD700', backgroundColor: '#2A2A20' },
  secondPlace: { borderColor: '#C0C0C0', backgroundColor: '#202020' },
  thirdPlace: { borderColor: '#CD7F32', backgroundColor: '#2A201A' },

  rankContainer: { width: 40, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  rankNumber: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  
  avatar: { width: 50, height: 50, borderRadius: 25, marginRight: 15, borderWidth: 1, borderColor: '#555' },
  defaultAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  
  infoContainer: { flex: 1 },
  username: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  rankTitle: { color: '#aaa', fontSize: 12, marginTop: 2 },
  
  xpContainer: { alignItems: 'flex-end' },
  xpText: { color: '#FFD700', fontWeight: 'bold', fontSize: 18 },
  xpLabel: { color: '#666', fontSize: 10, fontWeight: 'bold' }
});