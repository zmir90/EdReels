import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, TouchableOpacity, Dimensions, SafeAreaView, StatusBar, Image, Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';

import ProfileScreen from './ProfileScreen';
import UploadScreen from './UploadScreen';
import CommentsModal from './CommentsModal';
import AskQuestionModal from './AskQuestionModal';
import QuestionFeed from './QuestionFeed';
import SearchScreen from './SearchScreen';
import LeaderboardScreen from './LeaderboardScreen';
import NotificationsScreen from './NotificationsScreen';
import QuestionDetailModal from './QuestionDetailModal';
import VideoFeed from '../components/VideoFeed'; 

const { height: SCREEN_HEIGHT } = Dimensions.get('screen');

export default function HomeScreen({ session }) {
  const [activeTab, setActiveTab] = useState('videos'); 
  const [subjects, setSubjects] = useState([]); 
  const [videos, setVideos] = useState([]);     
  const [selectedSubject, setSelectedSubject] = useState(null); 
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [hasUnreadNotif, setHasUnreadNotif] = useState(false);

  // Etkileşim State'leri (Burada tutup VideoFeed'e gönderiyoruz)
  const [likedVideoIds, setLikedVideoIds] = useState([]);
  const [savedVideoIds, setSavedVideoIds] = useState([]);

  // Modallar
  const [showProfile, setShowProfile] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [showAsk, setShowAsk] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [activeVideoId, setActiveVideoId] = useState(null);
  const [targetProfileId, setTargetProfileId] = useState(null);
  const [notificationQuestion, setNotificationQuestion] = useState(null);

  useEffect(() => {
    setSelectedSubject(null);
    setVideos([]);
    fetchSubjects();
    fetchProfile(); 
    if (session?.user) {
      fetchUserInteractions();
      checkNotifications();
    }
  }, []);

  useEffect(() => { if (!showProfile) fetchProfile(); }, [showProfile]);

  const fetchProfile = async () => {
    if (!session?.user) return;
    const { data } = await supabase.from('profiles').select('avatar_url').eq('id', session.user.id).single();
    if (data?.avatar_url) setAvatarUrl(data.avatar_url);
  };

  const checkNotifications = async () => {
    const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', session.user.id).eq('is_read', false);
    setHasUnreadNotif(count > 0);
  };

  const fetchSubjects = async () => {
    try {
      const { data, error } = await supabase.from('subjects').select('*').order('id');
      if (error) throw error;
      setSubjects(data || []);
    } catch (err) { console.error(err); } 
    finally { setLoadingSubjects(false); }
  };

  const fetchUserInteractions = async () => {
    const userId = session.user.id;
    const { data: likes } = await supabase.from('video_likes').select('video_id').eq('user_id', userId);
    if (likes) setLikedVideoIds(likes.map(item => item.video_id));
    const { data: saves } = await supabase.from('saved_videos').select('video_id').eq('user_id', userId);
    if (saves) setSavedVideoIds(saves.map(item => item.video_id));
  };

  const fetchVideos = async (subjectId) => {
    try {
      setLoadingVideos(true);
      const { data, error } = await supabase
        .from('videos')
        .select(`*, profiles:uploader_id (username, avatar_url)`)
        .eq('subject_id', subjectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setVideos(data || []);
    } catch (err) { console.error(err); } 
    finally { setLoadingVideos(false); }
  };
  
  useEffect(() => {
    if (selectedSubject && selectedSubject.id !== -1) fetchVideos(selectedSubject.id);
  }, [selectedSubject]);

  // --- AKSİYONLAR ---
  const toggleLike = async (videoId) => {
    const userId = session.user.id;
    if (likedVideoIds.includes(videoId)) {
      setLikedVideoIds(prev => prev.filter(id => id !== videoId));
      await supabase.from('video_likes').delete().eq('user_id', userId).eq('video_id', videoId);
    } else {
      setLikedVideoIds(prev => [...prev, videoId]);
      await supabase.from('video_likes').insert([{ user_id: userId, video_id: videoId }]);
    }
  };

  const toggleSave = async (videoId) => {
    const userId = session.user.id;
    if (savedVideoIds.includes(videoId)) {
      setSavedVideoIds(prev => prev.filter(id => id !== videoId));
      await supabase.from('saved_videos').delete().eq('user_id', userId).eq('video_id', videoId);
    } else {
      setSavedVideoIds(prev => [...prev, videoId]);
      await supabase.from('saved_videos').insert([{ user_id: userId, video_id: videoId }]);
      Alert.alert("Kaydedildi", "Profilinde bulabilirsin.");
    }
  };

  const onShare = async (videoTitle) => { try { await Share.share({ message: `EdReels: ${videoTitle}` }); } catch (e) {} };
  const onCommentClick = (videoId) => { setActiveVideoId(videoId); setShowComments(true); };

  const openMyProfile = () => { setTargetProfileId(session.user.id); setShowProfile(true); };
  const openUploaderProfile = (uploaderId) => { if (!uploaderId) return; setTargetProfileId(uploaderId); setShowProfile(true); };
  const handlePlayVideoFromSearchOrProfile = (video) => { setActiveTab('videos'); setVideos([video]); setSelectedSubject({ id: -1, name: 'Seçilen Video' }); setShowProfile(false); setShowSearch(false); };

  const handleNotificationClick = async (notification) => {
    setShowNotifications(false);
    if (notification.type === 'answer' && notification.related_id) {
      const { data } = await supabase.from('questions').select(`*, profiles:user_id (username, avatar_url)`).eq('id', notification.related_id).single();
      if (data) { setActiveTab('questions'); setTimeout(() => setNotificationQuestion(data), 100); }
    } else if ((notification.type === 'comment' || notification.type === 'like') && notification.related_id) {
      const { data } = await supabase.from('videos').select(`*, profiles:uploader_id (username, avatar_url)`).eq('id', notification.related_id).single();
      if (data) { setActiveTab('videos'); setVideos([data]); setSelectedSubject({ id: -1, name: 'Bildirim' }); if (notification.type === 'comment') { setActiveVideoId(data.id); setTimeout(() => setShowComments(true), 500); } }
    }
  };

  // --- RENDER ---
  if (showUpload) return <UploadScreen session={session} onClose={() => setShowUpload(false)} onUploadComplete={() => { setShowUpload(false); Alert.alert("Bilgi", "Video yüklendi."); }} />;
  if (showAsk) return <AskQuestionModal session={session} onClose={() => setShowAsk(false)} onQuestionPosted={() => { setShowAsk(false); }} />;
  if (showProfile) return <ProfileScreen session={session} targetUserId={targetProfileId} onClose={() => setShowProfile(false)} onPlayVideo={handlePlayVideoFromSearchOrProfile} />;
  if (showSearch) return <SearchScreen onClose={() => setShowSearch(false)} onPlayVideo={handlePlayVideoFromSearchOrProfile} onOpenProfile={(userId) => { setShowSearch(false); openUploaderProfile(userId); }} />;
  if (showLeaderboard) return <LeaderboardScreen onClose={() => setShowLeaderboard(false)} />;
  if (showNotifications) return <NotificationsScreen session={session} onClose={() => { setShowNotifications(false); setHasUnreadNotif(false); }} onNotificationClick={handleNotificationClick} />;

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <View style={styles.tabSwitcher}>
        <TouchableOpacity onPress={() => setActiveTab('videos')} style={[styles.tabItem, activeTab === 'videos' && styles.activeTabItem]}><Text style={[styles.tabText, activeTab === 'videos' && styles.activeTabText]}>Dersler</Text></TouchableOpacity>
        <View style={{width: 10}} /><TouchableOpacity onPress={() => setActiveTab('questions')} style={[styles.tabItem, activeTab === 'questions' && styles.activeTabItem]}><Text style={[styles.tabText, activeTab === 'questions' && styles.activeTabText]}>Sorular</Text></TouchableOpacity>
      </View>
      <View style={styles.headerButtons}>
        <TouchableOpacity onPress={() => setShowSearch(true)} style={styles.iconButton}><Ionicons name="search" size={26} color={activeTab === 'videos' ? "white" : "black"} /></TouchableOpacity>
        <TouchableOpacity onPress={() => setShowNotifications(true)} style={styles.iconButton}><Ionicons name="notifications" size={26} color={activeTab === 'videos' ? "white" : "black"} />{hasUnreadNotif && <View style={styles.redDot} />}</TouchableOpacity>
        <TouchableOpacity onPress={() => setShowLeaderboard(true)} style={styles.iconButton}><Ionicons name="trophy" size={26} color="#FFD700" /></TouchableOpacity>
        <TouchableOpacity onPress={() => { if (activeTab === 'videos') setShowUpload(true); else setShowAsk(true); }} style={styles.iconButton}><Ionicons name={activeTab === 'videos' ? "videocam" : "create"} size={28} color={activeTab === 'videos' ? "white" : "black"} /><View style={{position: 'absolute', bottom: -2, right: -2, backgroundColor: '#34C759', borderRadius: 10}}><Ionicons name="add" size={12} color="white" /></View></TouchableOpacity>
        <TouchableOpacity onPress={openMyProfile} style={styles.iconButton}>{avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.headerAvatar} /> : <Ionicons name="person-circle" size={38} color="#007AFF" />}</TouchableOpacity>
      </View>
    </View>
  );

  if (activeTab === 'questions') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#F2F2F7' }}>
        <StatusBar barStyle="dark-content" backgroundColor="white" />
        {renderHeader()}
        <QuestionFeed session={session} onQuestionClick={(q) => setNotificationQuestion(q)} />
        {notificationQuestion && (<QuestionDetailModal visible={true} question={notificationQuestion} session={session} onClose={() => setNotificationQuestion(null)} />)}
      </SafeAreaView>
    );
  }

  if (!selectedSubject) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor="#121212" />
        {renderHeader()}
        {loadingSubjects ? <ActivityIndicator size="large" color="#fff" style={{marginTop: 50}} /> : (
          <FlatList
            data={subjects}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.card} activeOpacity={0.7} onPress={() => setSelectedSubject(item)}>
                <View style={styles.cardIcon}><Ionicons name="book-outline" size={24} color="#fff" /></View>
                <View style={styles.cardTextContainer}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.cardSlug}>#{item.slug}</Text></View>
                <Ionicons name="chevron-forward" size={20} color="#666" />
              </TouchableOpacity>
            )}
          />
        )}
      </SafeAreaView>
    );
  }

  if (loadingVideos) return <View style={[styles.center, { backgroundColor: 'black' }]}><ActivityIndicator size="large" color="#fff" /></View>;
  if (!videos || videos.length === 0) return <View style={[styles.center, { backgroundColor: 'black', padding: 20 }]}><Ionicons name="videocam-off" size={64} color="#444" /><Text style={{color: 'white', fontSize: 18, marginVertical: 20}}>İçerik bulunamadı.</Text><TouchableOpacity style={styles.smallButton} onPress={() => setSelectedSubject(null)}><Text style={styles.smallButtonText}>Listeye Dön</Text></TouchableOpacity></View>;

  return (
    <View style={styles.videoContainer}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      <TouchableOpacity style={styles.backButton} onPress={() => { setSelectedSubject(null); setVideos([]); }}>
        <Ionicons name="arrow-back" size={28} color="white" />
      </TouchableOpacity>

      <VideoFeed 
        session={{...session, likedVideoIds, savedVideoIds}} // State'leri buraya gömdük
        videos={videos}
        isActiveTab={activeTab === 'videos'}
        onProfileClick={openUploaderProfile}
        onCommentClick={onCommentClick} // <-- İŞTE BU ÇALIŞACAK
        onToggleLike={toggleLike}
        onToggleSave={toggleSave}
        onShare={onShare}
      />

      <CommentsModal visible={showComments} onClose={() => setShowComments(false)} videoId={activeVideoId} session={session} />
      {notificationQuestion && <QuestionDetailModal visible={true} question={notificationQuestion} session={session} onClose={() => setNotificationQuestion(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#121212' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10, paddingTop: 40, paddingBottom: 15, zIndex: 10 },
  tabSwitcher: { flexDirection: 'row', flex: 1 },
  tabItem: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 20, marginRight: 2 },
  activeTabItem: { backgroundColor: '#333' },
  tabText: { fontSize: 15, fontWeight: 'bold', color: '#999' },
  activeTabText: { color: 'white' },
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { marginLeft: 8, padding: 4 },
  headerAvatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: '#007AFF' },
  redDot: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: 'red' },
  listContent: { padding: 15 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E1E1E', padding: 16, borderRadius: 16, marginBottom: 12 },
  cardIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#007AFF', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  cardTextContainer: { flex: 1 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: '#fff' },
  cardSlug: { fontSize: 13, color: '#aaa', marginTop: 2 },
  videoContainer: { flex: 1, backgroundColor: 'black' },
  backButton: { position: 'absolute', top: 60, left: 20, zIndex: 50, padding: 10, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 50 },
  smallButton: { padding: 15, backgroundColor: '#333', borderRadius: 10, paddingHorizontal: 30 },
  smallButtonText: { color: 'white', fontWeight: 'bold' }
});