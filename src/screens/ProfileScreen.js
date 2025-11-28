import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Dimensions, ActivityIndicator, Alert, Image } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';

const { width } = Dimensions.get('window');
const ITEM_WIDTH = width / 3 - 2;

export default function ProfileScreen({ session, onClose, onPlayVideo, targetUserId }) {
  const [videoList, setVideoList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null); 
  const [uploading, setUploading] = useState(false);
  
  const [activeTab, setActiveTab] = useState('saved'); 

  const isMyProfile = targetUserId === session.user.id;

  useEffect(() => {
    fetchProfileInfo();
  }, [targetUserId]);

  useEffect(() => {
    fetchContent();
  }, [activeTab, targetUserId]);

  const fetchProfileInfo = async () => {
    const { data } = await supabase.from('profiles').select('username, avatar_url, xp, rank').eq('id', targetUserId).single();
    if (data) setProfileData(data);
  };

  const fetchContent = async () => {
    setLoading(true);
    try {
      let data, error;
      if (activeTab === 'saved' && isMyProfile) {
        const response = await supabase.from('saved_videos').select(`video_id, videos (*)`).eq('user_id', targetUserId).order('created_at', { ascending: false });
        if (response.data) data = response.data.map(item => item.videos).filter(v => v && v.id);
        error = response.error;
      } else {
        const response = await supabase.from('videos').select('*').eq('uploader_id', targetUserId).order('created_at', { ascending: false });
        data = response.data;
        error = response.error;
      }
      if (error) throw error;
      setVideoList(data || []);
    } catch (err) { console.error(err); } 
    finally { setLoading(false); }
  };

  // --- VİDEO SİLME FONKSİYONU ---
  const handleDeleteVideo = (video) => {
    // Sadece "Paylaştıklarım" sekmesinde ve kendi profilindeysen sil
    if (!isMyProfile || activeTab !== 'uploads') return;

    Alert.alert(
      "Videoyu Sil",
      "Bu videoyu kalıcı olarak silmek istiyor musun?",
      [
        { text: "Vazgeç", style: "cancel" },
        { 
          text: "Sil", 
          style: "destructive", 
          onPress: async () => {
            try {
              // 1. Önce Storage'dan dosyayı silmeye çalış (Dosya adını URL'den çıkarıyoruz)
              // URL örn: .../videos/USER_ID/12345.mp4
              const filePath = video.video_url.split('/videos/')[1]; 
              if (filePath) {
                await supabase.storage.from('videos').remove([filePath]);
              }

              // 2. Veritabanından sil
              const { error } = await supabase.from('videos').delete().eq('id', video.id);
              
              if (error) throw error;

              // 3. Listeden kaldır
              setVideoList(prev => prev.filter(item => item.id !== video.id));
              Alert.alert("Başarılı", "Video silindi.");

            } catch (e) {
              Alert.alert("Hata", "Video silinirken sorun oluştu.");
              console.error(e);
            }
          }
        }
      ]
    );
  };

  const uploadAvatar = async () => {
    if (!isMyProfile) return; 
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert("İzin Gerekli", "Galeri izni lazım.");
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (result.canceled) return;
    setUploading(true);
    try {
      const image = result.assets[0];
      const response = await fetch(image.uri);
      const blob = await response.arrayBuffer();
      const fileExt = image.uri.split('.').pop();
      const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;
      await supabase.storage.from('avatars').upload(fileName, blob, { contentType: image.mimeType });
      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', session.user.id);
      setProfileData(prev => ({ ...prev, avatar_url: data.publicUrl })); 
      Alert.alert("Güncellendi", "Profil resminiz değişti.");
    } catch (e) { Alert.alert("Hata", e.message); } 
    finally { setUploading(false); }
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('Hata', error.message);
  };

  const getRankColor = (xp) => {
    if (xp > 1000) return '#FFD700'; 
    if (xp > 500) return '#C0C0C0';  
    return '#CD7F32';                
  };

  const getRankName = (xp) => {
    if (xp > 1000) return 'Profesör';
    if (xp > 500) return 'Hırslı';
    return 'Acemi';
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconButton}>
          <Ionicons name="arrow-back" size={28} color="#000" />
        </TouchableOpacity>
        {isMyProfile ? (
          <TouchableOpacity onPress={handleLogout} style={styles.iconButton}>
            <Ionicons name="log-out-outline" size={28} color="#FF3B30" />
          </TouchableOpacity>
        ) : <View style={{width: 28}} />}
      </View>

      <View style={styles.profileInfo}>
        <TouchableOpacity onPress={uploadAvatar} disabled={!isMyProfile || uploading}>
          <View style={[styles.avatarContainer, { borderColor: getRankColor(profileData?.xp || 0), borderWidth: 3 }]}>
             {uploading ? <ActivityIndicator color="white" /> : 
              profileData?.avatar_url ? <Image source={{ uri: profileData.avatar_url }} style={styles.avatarImage} /> : <Ionicons name="person" size={40} color="#fff" />}
             {isMyProfile && <View style={styles.editBadge}><Ionicons name="camera" size={12} color="white" /></View>}
          </View>
        </TouchableOpacity>
        <Text style={styles.username}>{profileData?.username || (isMyProfile ? session.user.email.split('@')[0] : "Kullanıcı")}</Text>
        <View style={styles.rankContainer}>
          <View style={[styles.rankBadge, { backgroundColor: getRankColor(profileData?.xp || 0) }]}>
            <Text style={styles.rankText}>{getRankName(profileData?.xp || 0)}</Text>
          </View>
          <Text style={styles.xpText}>{profileData?.xp || 0} XP</Text>
        </View>
      </View>

      <View style={styles.tabContainer}>
        {isMyProfile && (
          <TouchableOpacity style={[styles.tabButton, activeTab === 'saved' && styles.activeTab]} onPress={() => setActiveTab('saved')}>
            <Ionicons name="bookmark" size={24} color={activeTab === 'saved' ? "black" : "gray"} />
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[styles.tabButton, (activeTab === 'uploads' || !isMyProfile) && styles.activeTab]} onPress={() => setActiveTab('uploads')}>
          <Ionicons name="grid" size={24} color={(activeTab === 'uploads' || !isMyProfile) ? "black" : "gray"} />
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator style={{marginTop: 50}} /> : videoList.length === 0 ? (
        <View style={styles.emptyState}>
           <Ionicons name={isMyProfile ? "bookmark-outline" : "images-outline"} size={50} color="#ccc" />
           <Text style={styles.emptyText}>{activeTab === 'saved' ? "Henüz video kaydetmedin." : "Henüz video paylaşılmamış."}</Text>
        </View>
      ) : (
        <FlatList
          data={videoList}
          keyExtractor={(item) => item.id.toString()}
          numColumns={3}
          renderItem={({ item }) => (
            <TouchableOpacity 
              style={styles.gridItem} 
              onPress={() => onPlayVideo(item)}
              onLongPress={() => handleDeleteVideo(item)} // BASILI TUTUNCA SİL
              delayLongPress={500}
            >
               <Video source={{ uri: item.video_url }} style={styles.thumbnail} resizeMode={ResizeMode.COVER} shouldPlay={false} isMuted={true} />
               <View style={styles.playIconOverlay}><Ionicons name="play" size={20} color="white" /></View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingTop: 50 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  iconButton: { padding: 10 },
  profileInfo: { alignItems: 'center', marginVertical: 10 },
  avatarContainer: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#ccc', justifyContent: 'center', alignItems: 'center', marginBottom: 10, overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  editBadge: { position: 'absolute', bottom: 5, right: 15, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, padding: 4 },
  username: { fontSize: 20, fontWeight: 'bold', color: '#000' },
  rankContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  rankBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginRight: 8 },
  rankText: { color: 'white', fontWeight: 'bold', fontSize: 12 },
  xpText: { fontSize: 14, fontWeight: '600', color: '#666' },
  tabContainer: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#eee', borderBottomWidth: 1, borderBottomColor: '#eee', marginTop: 20 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 15 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: 'black' },
  gridItem: { width: ITEM_WIDTH, height: ITEM_WIDTH * 1.5, margin: 1, backgroundColor: '#f0f0f0' },
  thumbnail: { width: '100%', height: '100%' },
  playIconOverlay: { position: 'absolute', top: 5, right: 5, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 10, padding: 2 },
  emptyState: { alignItems: 'center', marginTop: 50 },
  emptyText: { color: 'gray', marginTop: 10 }
});