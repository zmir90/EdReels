import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Dimensions, Share, Image, TouchableWithoutFeedback, Animated } from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../lib/supabase';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('screen');

const VideoItem = ({ item, index, isActive, isLiked, isSaved, onLike, onProfile, onCommentClick, onSave, onShare }) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const lastTap = useRef(0); 
  const scaleValue = useRef(new Animated.Value(0)).current;
  const opacityValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActive) {
      setIsPlaying(true);
      videoRef.current?.playAsync();
    } else {
      setIsPlaying(false);
      videoRef.current?.pauseAsync();
    }
  }, [isActive]);

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!isLiked) onLike(item.id);
      triggerHeartAnimation();
      lastTap.current = now;
      return;
    }

    lastTap.current = now;
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) videoRef.current?.playAsync();
      else videoRef.current?.pauseAsync();
      return next;
    });
  };

  const triggerHeartAnimation = () => {
    scaleValue.setValue(0);
    opacityValue.setValue(1);
    Animated.sequence([
      Animated.spring(scaleValue, { toValue: 1.2, friction: 4, useNativeDriver: true }),
      Animated.timing(opacityValue, { toValue: 0, duration: 500, delay: 500, useNativeDriver: true }),
    ]).start();
  };

  const uploaderAvatar = item.profiles?.avatar_url;
  const showPlayOverlay = isActive && !isPlaying;

  return (
    <TouchableWithoutFeedback onPress={handlePress}>
      <View style={styles.videoContainer}>
        <Video
          ref={videoRef}
          style={StyleSheet.absoluteFill}
          source={{ uri: item.video_url }}
          resizeMode={ResizeMode.COVER}
          shouldPlay={isActive && isPlaying}
          isLooping
          useNativeControls={false}
        />
        
        <View style={styles.heartContainer} pointerEvents="none">
          <Animated.View style={{ transform: [{ scale: scaleValue }], opacity: opacityValue }}>
             <Ionicons name="heart" size={120} color="white" style={{ textShadowColor: 'black', textShadowRadius: 10 }} />
          </Animated.View>
        </View>

        {showPlayOverlay && (
          <View style={{ position: 'absolute', zIndex: 10 }}>
            <Ionicons name="play" size={70} color="rgba(255,255,255,0.6)" />
          </View>
        )}

        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.gradient} />

        <View style={styles.rightSidebar}>
          <TouchableOpacity style={styles.sidebarItem} onPress={() => onProfile(item.uploader_id)}>
            <View style={styles.profileBorder}>
               {uploaderAvatar ? <Image source={{ uri: uploaderAvatar }} style={styles.avatarImg} /> : <Ionicons name="person" size={24} color="white" />}
            </View>
            <View style={styles.plusBadge}><Ionicons name="add" size={10} color="white" /></View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sidebarItem} onPress={() => onLike(item.id)}>
            <Ionicons name={isLiked ? "heart" : "heart-outline"} size={35} color={isLiked ? "#FF3B30" : "white"} />
            <Text style={styles.sidebarText}>{isLiked ? "1" : "0"}</Text>
          </TouchableOpacity>

          {/* İSİM STANDARDI: onCommentClick */}
          <TouchableOpacity style={styles.sidebarItem} onPress={() => onCommentClick(item.id)}>
            <Ionicons name="chatbubble-ellipses-outline" size={32} color="white" />
            <Text style={styles.sidebarText}>Yorum</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sidebarItem} onPress={() => onSave(item.id)}>
            <FontAwesome name={isSaved ? "bookmark" : "bookmark-o"} size={30} color={isSaved ? "#FFD700" : "white"} />
            <Text style={styles.sidebarText}>Kaydet</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sidebarItem} onPress={() => onShare(item.title)}>
            <FontAwesome name="share" size={30} color="white" />
            <Text style={styles.sidebarText}>Paylaş</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.overlayContainer}>
           <Text style={styles.videoTitle}>{item.title}</Text>
           {item.description && <Text style={styles.videoDesc} numberOfLines={2}>{item.description}</Text>}
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
};

export default function VideoFeed({ session, videos, onProfileClick, onCommentClick, isActiveTab, onToggleLike, onToggleSave, onShare }) {
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
  // Yerel state yerine prop'tan gelen fonksiyonları kullanacağız (HomeScreen yönetecek)
  
  return (
    <FlatList
      data={videos}
      keyExtractor={(item) => item.id.toString()}
      pagingEnabled
      vertical
      showsVerticalScrollIndicator={false}
      snapToInterval={SCREEN_HEIGHT}
      snapToAlignment="start"
      decelerationRate="fast"
      disableIntervalMomentum={true}
      getItemLayout={(data, index) => ({ length: SCREEN_HEIGHT, offset: SCREEN_HEIGHT * index, index })}
      onMomentumScrollEnd={(e) => {
        const index = Math.round(e.nativeEvent.contentOffset.y / SCREEN_HEIGHT);
        setCurrentVideoIndex(index);
      }}
      renderItem={({ item, index }) => (
        <VideoItem 
          item={item} 
          index={index}
          isActive={isActiveTab && index === currentVideoIndex}
          isLiked={session?.likedVideoIds?.includes(item.id)} // Home'dan gelen veriyi kullan
          isSaved={session?.savedVideoIds?.includes(item.id)}
          onLike={onToggleLike}
          onSave={onToggleSave}
          onShare={onShare}
          onProfile={onProfileClick}
          onCommentClick={onCommentClick} // İsimleri eşledik
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  videoContainer: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT, backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' },
  gradient: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 300 },
  heartContainer: { position: 'absolute', justifyContent: 'center', alignItems: 'center', zIndex: 20 },
  shadowIcon: { textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: {width:0, height:2}, textShadowRadius: 5 },
  rightSidebar: { position: 'absolute', bottom: 100, right: 10, alignItems: 'center', zIndex: 30 },
  sidebarItem: { marginBottom: 20, alignItems: 'center' },
  sidebarText: { color: 'white', fontSize: 12, fontWeight: '600', marginTop: 5 },
  profileBorder: { width: 45, height: 45, borderRadius: 25, borderWidth: 2, borderColor: 'white', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', backgroundColor:'#333' },
  avatarImg: { width: '100%', height: '100%' },
  plusBadge: { position: 'absolute', bottom: -5, backgroundColor: '#FF3B30', borderRadius: 8, padding: 2, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  overlayContainer: { position: 'absolute', bottom: 60, left: 15, right: 80, zIndex: 2 },
  videoTitle: { color: 'white', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  videoDesc: { color: '#eee', fontSize: 14, lineHeight: 20 },
});
