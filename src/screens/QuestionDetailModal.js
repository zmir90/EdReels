import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, TextInput, TouchableOpacity, Modal, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image, Dimensions, Keyboard } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import EditQuestionModal from './EditQuestionModal'; // <-- YENİ

const { width, height } = Dimensions.get('window');

export default function QuestionDetailModal({ visible, onClose, question, session }) {
  const insets = useSafeAreaInsets();
  
  // DÜZELTME: Güncel soruyu takip et
  const [currentQuestion, setCurrentQuestion] = useState(question);
  
  const [answers, setAnswers] = useState([]);
  const [newAnswer, setNewAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef(null);
  
  const [zoomImage, setZoomImage] = useState(false);
  const [showEdit, setShowEdit] = useState(false); // Düzenleme Modalı

  // Soru benim mi?
  const isMyQuestion = session.user.id === currentQuestion.user_id;

  useEffect(() => {
    if (visible && question) {
      fetchQuestionDetails(); // Günceli çek
      fetchAnswers();
    }
  }, [visible, question]);

  const fetchQuestionDetails = async () => {
    const { data } = await supabase.from('questions').select(`*, profiles:user_id (username, avatar_url)`).eq('id', question.id).single();
    if (data) setCurrentQuestion(data);
  };

  const fetchAnswers = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('answers').select(`*, profiles:user_id (username, avatar_url)`).eq('question_id', question.id).order('created_at', { ascending: true });
    if (error) console.error(error); else setAnswers(data);
    setLoading(false);
  };

  const handleSend = async () => {
    if (!newAnswer.trim()) return;
    setSending(true);
    const { error } = await supabase.from('answers').insert([{ user_id: session.user.id, question_id: question.id, text: newAnswer.trim() }]);
    if (error) { Alert.alert("Hata", "Cevap gönderilemedi."); } 
    else { setNewAnswer(''); Keyboard.dismiss(); await fetchAnswers(); setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 300); }
    setSending(false);
  };

  // --- SİLME İŞLEMİ ---
  const handleDelete = () => {
    Alert.alert("Sil", "Soruyu silmek istiyor musun?", [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: async () => {
          await supabase.from('questions').delete().eq('id', currentQuestion.id);
          onClose(); // Modalı kapat
      }}
    ]);
  };

  const renderHeader = () => (
    <View style={styles.questionContainer}>
      {/* ÜST BAR: Profil ve Aksiyonlar */}
      <View style={styles.topRow}>
        <View style={styles.userInfo}>
          {currentQuestion.profiles?.avatar_url ? <Image source={{ uri: currentQuestion.profiles.avatar_url }} style={styles.avatar} /> : <Ionicons name="person-circle" size={40} color="#ccc" />}
          <View style={{marginLeft: 10}}>
            <Text style={styles.username}>{currentQuestion.profiles?.username || "Öğrenci"}</Text>
            <Text style={styles.time}>{new Date(currentQuestion.created_at).toLocaleDateString()}</Text>
          </View>
        </View>

        {/* EĞER SORU BENİMSE: DÜZENLE/SİL BUTONLARI */}
        {isMyQuestion && (
          <View style={{flexDirection: 'row'}}>
            <TouchableOpacity onPress={() => setShowEdit(true)} style={{marginRight: 15}}>
              <Ionicons name="create-outline" size={24} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete}>
              <Ionicons name="trash-outline" size={24} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        )}
      </View>
      
      {currentQuestion.description && <Text style={styles.description}>{currentQuestion.description}</Text>}
      
      <TouchableOpacity onPress={() => setZoomImage(true)}>
        <Image source={{ uri: currentQuestion.image_url }} style={styles.questionImage} resizeMode="contain" />
        <Text style={styles.zoomText}>Büyütmek için dokun</Text>
      </TouchableOpacity>
      
      <View style={styles.divider} />
      <Text style={styles.sectionTitle}>Cevaplar ({answers.length})</Text>
    </View>
  );

  if (showEdit) {
    return (
      <EditQuestionModal 
        session={session} 
        question={currentQuestion}
        onClose={() => setShowEdit(false)}
        onQuestionUpdated={() => {
          setShowEdit(false);
          fetchQuestionDetails(); // Güncel hali çek
        }}
      />
    );
  }

  return (
    <Modal animationType="slide" visible={visible} onRequestClose={onClose} presentationStyle="fullScreen" transparent={false} statusBarTranslucent={true}>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}><Ionicons name="arrow-back" size={24} color="white" /></TouchableOpacity>
          <Text style={styles.headerTitle}>Soru Detayı</Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <FlatList
            ref={flatListRef}
            data={answers}
            keyExtractor={(item) => item.id.toString()}
            ListHeaderComponent={renderHeader}
            contentContainerStyle={{ paddingBottom: 20 }}
            renderItem={({ item }) => (
              <View style={styles.answerItem}>
                <View style={styles.answerAvatar}>{item.profiles?.avatar_url ? <Image source={{ uri: item.profiles.avatar_url }} style={{width: 30, height: 30, borderRadius: 15}} /> : <Ionicons name="person-circle" size={30} color="#ccc" />}</View>
                <View style={styles.answerBubble}><Text style={styles.answerUser}>{item.profiles?.username || "Kullanıcı"}</Text><Text style={styles.answerText}>{item.text}</Text></View>
              </View>
            )}
            ListEmptyComponent={!loading && <Text style={styles.emptyText}>Henüz cevap yok. İlk cevabı sen yaz!</Text>}
          />
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <TextInput style={styles.input} placeholder="Cevabını yaz..." placeholderTextColor="#999" value={newAnswer} onChangeText={setNewAnswer} multiline />
            <TouchableOpacity style={[styles.sendButton, (!newAnswer.trim() || sending) && { opacity: 0.5 }]} onPress={handleSend} disabled={!newAnswer.trim() || sending}>
              {sending ? <ActivityIndicator color="white" size="small" /> : <Ionicons name="send" size={20} color="white" />}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
        
        <Modal visible={zoomImage} transparent={true} animationType="fade" statusBarTranslucent={true}>
          <View style={styles.zoomContainer}>
            <TouchableOpacity style={[styles.zoomClose, {top: insets.top + 20}]} onPress={() => setZoomImage(false)}><Ionicons name="close-circle" size={40} color="white" /></TouchableOpacity>
            <Image source={{ uri: currentQuestion.image_url }} style={{ width: width, height: height }} resizeMode="contain" />
          </View>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' }, 
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#333' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: 'white' },
  closeButton: { padding: 5 },
  
  questionContainer: { backgroundColor: '#1E1E1E', padding: 15, marginBottom: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  userInfo: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  username: { fontWeight: 'bold', fontSize: 16, color: 'white' },
  time: { color: '#999', fontSize: 12 },
  description: { fontSize: 16, marginBottom: 10, color: '#ddd' },
  questionImage: { width: '100%', height: 300, backgroundColor: '#000', borderRadius: 10 },
  zoomText: { color: '#007AFF', textAlign: 'center', marginTop: 5, fontSize: 12 },
  divider: { height: 1, backgroundColor: '#333', marginVertical: 15 },
  sectionTitle: { fontWeight: 'bold', fontSize: 14, color: '#999' },

  answerItem: { flexDirection: 'row', paddingHorizontal: 15, marginBottom: 15 },
  answerAvatar: { marginRight: 10, marginTop: 5 },
  answerBubble: { backgroundColor: '#2C2C2E', padding: 10, borderRadius: 12, borderTopLeftRadius: 2, flex: 1 },
  answerUser: { fontWeight: 'bold', fontSize: 12, color: '#0A84FF', marginBottom: 2 },
  answerText: { fontSize: 14, color: 'white', lineHeight: 20 },
  emptyText: { textAlign: 'center', color: '#666', marginTop: 20, marginBottom: 50 },

  footer: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#1E1E1E', borderTopWidth: 1, borderColor: '#333' },
  input: { flex: 1, backgroundColor: '#333', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 10, marginRight: 10, fontSize: 15, maxHeight: 100, color: 'white' },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#34C759', justifyContent: 'center', alignItems: 'center' },

  zoomContainer: { flex: 1, backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' },
  zoomClose: { position: 'absolute', right: 20, zIndex: 10 }
});