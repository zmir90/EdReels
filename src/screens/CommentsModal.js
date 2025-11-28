import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, TextInput, TouchableOpacity, Modal, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Dimensions, Keyboard } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT } = Dimensions.get('screen');

export default function CommentsModal({ visible, onClose, videoId, session }) {
  const insets = useSafeAreaInsets();
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState(''); // <-- İSİM DOĞRU
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (visible && videoId) {
      fetchComments();
    }
  }, [visible, videoId]);

  const fetchComments = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('comments')
      .select(`*, profiles:user_id (username, avatar_url)`)
      .eq('video_id', videoId)
      .order('created_at', { ascending: true });

    if (error) console.error(error);
    else setComments(data);
    setLoading(false);
  };

  const handleSend = async () => {
    if (!newComment.trim()) return; // <-- İSİM DOĞRU
    setSending(true);

    const { error } = await supabase
      .from('comments')
      .insert([{
          user_id: session.user.id,
          video_id: videoId,
          text: newComment.trim(), // <-- İSİM DOĞRU
      }]);

    if (error) {
      Alert.alert("Hata", "Yorum gönderilemedi.");
    } else {
      setNewComment(''); // <-- İSİM DOĞRU
      Keyboard.dismiss();
      await fetchComments();
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 300);
    }
    setSending(false);
  };

  const handleDeleteComment = (comment) => {
    if (comment.user_id !== session.user.id) return;

    Alert.alert("Yorumu Sil", "Yorumu silmek istiyor musunuz?", [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: async () => {
          const { error } = await supabase.from('comments').delete().eq('id', comment.id);
          if (!error) setComments(prev => prev.filter(c => c.id !== comment.id));
      }}
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} statusBarTranslucent={true}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "padding"} style={styles.keyboardView}>
          <View style={[styles.modalContainer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            
            <View style={styles.header}>
              <Text style={styles.title}>Yorumlar ({comments.length})</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {loading ? (<ActivityIndicator style={{ flex: 1 }} />) : (
              <FlatList
                ref={flatListRef}
                data={comments}
                keyExtractor={(item) => item.id.toString()}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                style={styles.list}
                contentContainerStyle={{ padding: 15 }}
                renderItem={({ item }) => (
                  <TouchableOpacity activeOpacity={1} onLongPress={() => handleDeleteComment(item)} style={styles.commentRow}>
                    <View style={styles.avatar}><Ionicons name="person" size={16} color="white" /></View>
                    <View style={styles.bubble}>
                      <Text style={styles.username}>{item.profiles?.username || "Kullanıcı"}</Text>
                      <Text style={styles.commentText}>{item.text}</Text>
                    </View>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={ <View style={styles.emptyContainer}><Text style={styles.emptyText}>İlk yorumu sen yaz!</Text></View> }
              />
            )}

            <View style={styles.footer}>
              <TextInput 
                style={styles.input} 
                placeholder="Yorum ekle..." 
                placeholderTextColor="#888" 
                value={newComment} // <-- İSİM DOĞRU
                onChangeText={setNewComment} // <-- İSİM DOĞRU
                multiline 
              />
              <TouchableOpacity 
                style={[styles.sendButton, (!newComment.trim() || sending) && { opacity: 0.5 }]} 
                onPress={handleSend}
                disabled={!newComment.trim() || sending}
              >
                {sending ? <ActivityIndicator color="white" size="small" /> : <Ionicons name="arrow-up" size={20} color="white" />}
              </TouchableOpacity>
            </View>

          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  keyboardView: { width: '100%', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: 'white', maxHeight: SCREEN_HEIGHT * 0.85, minHeight: SCREEN_HEIGHT * 0.5, width: '100%', borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden', elevation: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee', backgroundColor: '#fff' },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  closeButton: { padding: 5, backgroundColor: '#f0f0f0', borderRadius: 15 },
  list: { flex: 1 },
  commentRow: { flexDirection: 'row', marginBottom: 15 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#ccc', justifyContent: 'center', alignItems: 'center', marginRight: 10, marginTop: 5 },
  bubble: { backgroundColor: '#f2f2f7', padding: 10, borderRadius: 12, borderTopLeftRadius: 2, flex: 1 },
  username: { fontWeight: 'bold', fontSize: 12, color: '#666', marginBottom: 2 },
  commentText: { fontSize: 14, color: '#222', lineHeight: 20 },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#999' },
  footer: { flexDirection: 'row', alignItems: 'center', padding: 10, borderTopWidth: 1, borderTopColor: '#eee', backgroundColor: '#fff' },
  input: { flex: 1, backgroundColor: '#f0f0f0', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 10, marginRight: 10, fontSize: 15, maxHeight: 100, color: 'black' },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#007AFF', justifyContent: 'center', alignItems: 'center' }
});