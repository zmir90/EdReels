import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, FlatList, TouchableOpacity, ActivityIndicator, Image, Keyboard } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode } from 'expo-av';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SearchScreen({ onClose, onPlayVideo, onOpenProfile }) {
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState('videos'); // 'videos' veya 'users'
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // Arama metni değiştikçe veya sekme değiştikçe ara
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (searchText.trim().length > 0) {
        performSearch();
      } else {
        setResults([]);
      }
    }, 500); // Kullanıcı yazmayı bitirdikten 0.5sn sonra ara (Veritabanını yormamak için)

    return () => clearTimeout(delayDebounceFn);
  }, [searchText, activeTab]);

  const performSearch = async () => {
    setLoading(true);
    try {
      let data, error;

      if (activeTab === 'videos') {
        // --- VİDEO ARAMA ---
        // Başlık (title) VEYA Açıklama (description) içinde arar
        const response = await supabase
          .from('videos')
          .select(`*, profiles:uploader_id (username, avatar_url)`)
          .ilike('title', `%${searchText}%`)
          .order('created_at', { ascending: false });
        
        data = response.data;
        error = response.error;

      } else {
        // --- KULLANICI ARAMA ---
        // Kullanıcı adı (username) içinde arar
        const response = await supabase
          .from('profiles')
          .select('*')
          .ilike('username', `%${searchText}%`)
          .limit(20);

        data = response.data;
        error = response.error;
      }

      if (error) throw error;
      setResults(data || []);

    } catch (err) {
      console.error("Arama hatası:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      
      {/* HEADER: ARAMA ÇUBUĞU */}
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#999" style={{ marginRight: 10 }} />
          <TextInput
            style={styles.input}
            placeholder="Ara..."
            placeholderTextColor="#999"
            value={searchText}
            onChangeText={setSearchText}
            autoFocus={true}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={() => { Keyboard.dismiss(); onClose(); }} style={styles.cancelButton}>
          <Text style={styles.cancelText}>Vazgeç</Text>
        </TouchableOpacity>
      </View>

      {/* SEKMELER */}
      <View style={styles.tabs}>
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'videos' && styles.activeTab]} 
          onPress={() => setActiveTab('videos')}
        >
          <Text style={[styles.tabText, activeTab === 'videos' && styles.activeTabText]}>Videolar</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'users' && styles.activeTab]} 
          onPress={() => setActiveTab('users')}
        >
          <Text style={[styles.tabText, activeTab === 'users' && styles.activeTabText]}>Kullanıcılar</Text>
        </TouchableOpacity>
      </View>

      {/* SONUÇ LİSTESİ */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color="#007AFF" />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 10 }}
          renderItem={({ item }) => {
            
            // --- VİDEO KARTI ---
            if (activeTab === 'videos') {
              return (
                <TouchableOpacity style={styles.videoItem} onPress={() => onPlayVideo(item)}>
                  <Video
                    source={{ uri: item.video_url }}
                    style={styles.thumbnail}
                    resizeMode={ResizeMode.COVER}
                    shouldPlay={false} isMuted={true}
                  />
                  <View style={styles.videoInfo}>
                    <Text style={styles.videoTitle} numberOfLines={2}>{item.title}</Text>
                    <View style={styles.uploaderRow}>
                      <Ionicons name="person-circle" size={16} color="#666" />
                      <Text style={styles.uploaderName}>{item.profiles?.username || "Kullanıcı"}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            } 
            
            // --- KULLANICI KARTI ---
            else {
              return (
                <TouchableOpacity style={styles.userItem} onPress={() => onOpenProfile(item.id)}>
                  {item.avatar_url ? (
                    <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, { backgroundColor: '#333' }]}>
                      <Ionicons name="person" size={24} color="#fff" />
                    </View>
                  )}
                  <Text style={styles.usernameText}>{item.username || "İsimsiz"}</Text>
                  <Ionicons name="chevron-forward" size={20} color="#666" />
                </TouchableOpacity>
              );
            }
          }}
          ListEmptyComponent={
            searchText.length > 0 && (
              <Text style={styles.emptyText}>Sonuç bulunamadı.</Text>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#333' },
  searchBar: { 
    flex: 1, flexDirection: 'row', alignItems: 'center', 
    backgroundColor: '#1E1E1E', borderRadius: 10, paddingHorizontal: 10, height: 40 
  },
  input: { flex: 1, color: 'white', marginLeft: 5, height: '100%' },
  cancelButton: { marginLeft: 15 },
  cancelText: { color: '#007AFF', fontSize: 16 },
  
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#333' },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 15 },
  activeTab: { borderBottomWidth: 2, borderColor: 'white' },
  tabText: { color: '#666', fontWeight: 'bold' },
  activeTabText: { color: 'white' },

  // Video Kartı Stili
  videoItem: { flexDirection: 'row', marginBottom: 15, backgroundColor: '#1E1E1E', borderRadius: 10, overflow: 'hidden' },
  thumbnail: { width: 100, height: 80, backgroundColor: '#000' },
  videoInfo: { flex: 1, padding: 10, justifyContent: 'center' },
  videoTitle: { color: 'white', fontWeight: 'bold', fontSize: 14, marginBottom: 5 },
  uploaderRow: { flexDirection: 'row', alignItems: 'center' },
  uploaderName: { color: '#999', fontSize: 12, marginLeft: 5 },

  // Kullanıcı Kartı Stili
  userItem: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#222' },
  avatar: { width: 50, height: 50, borderRadius: 25, marginRight: 15, justifyContent: 'center', alignItems: 'center' },
  usernameText: { flex: 1, color: 'white', fontSize: 16, fontWeight: 'bold' },

  emptyText: { color: '#666', textAlign: 'center', marginTop: 50, fontSize: 16 }
});