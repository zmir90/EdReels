import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

// 'onNotificationClick' prop'unu ekledik
export default function NotificationsScreen({ onClose, session, onNotificationClick }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
    markAsRead(); 
  }, []);

  const fetchNotifications = async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        profiles:actor_id (username, avatar_url)
      `)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) console.error(error);
    else setNotifications(data || []);
    
    setLoading(false);
  };

  const markAsRead = async () => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', session.user.id)
      .eq('is_read', false);
  };

  const getIcon = (type) => {
    switch (type) {
      case 'like': return <Ionicons name="heart" size={20} color="#FF3B30" />;
      case 'comment': return <Ionicons name="chatbubble" size={20} color="#007AFF" />;
      case 'answer': return <Ionicons name="school" size={20} color="#34C759" />;
      default: return <Ionicons name="notifications" size={20} color="gray" />;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bildirimler</Text>
        <View style={{ width: 28 }} />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color="#007AFF" />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 10 }}
          renderItem={({ item }) => (
            // KART ARTIK TIKLANABİLİR (TouchableOpacity)
            <TouchableOpacity 
              style={[styles.card, !item.is_read && styles.unreadCard]}
              onPress={() => onNotificationClick(item)}
            >
              {item.profiles?.avatar_url ? (
                <Image source={{ uri: item.profiles.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.defaultAvatar}><Ionicons name="person" size={20} color="#ccc" /></View>
              )}

              <View style={styles.content}>
                <Text style={styles.text}>
                  <Text style={styles.username}>{item.profiles?.username || "Biri"} </Text>
                  {item.message}
                </Text>
                <Text style={styles.time}>{new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text>
              </View>

              <View style={styles.iconContainer}>
                {getIcon(item.type)}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="notifications-off-outline" size={50} color="#666" />
              <Text style={styles.emptyText}>Henüz bildirim yok.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#333' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: 'white' },
  backButton: { padding: 5 },

  card: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#222' },
  unreadCard: { backgroundColor: '#1E1E2E' }, 
  
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  defaultAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  
  content: { flex: 1 },
  text: { color: '#eee', fontSize: 15 },
  username: { fontWeight: 'bold', color: 'white' },
  time: { color: '#666', fontSize: 12, marginTop: 4 },
  
  iconContainer: { marginLeft: 10 },
  
  emptyState: { alignItems: 'center', marginTop: 50 },
  emptyText: { color: '#666', marginTop: 10, fontSize: 16 }
});