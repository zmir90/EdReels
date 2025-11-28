import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, Modal, FlatList, Image, Keyboard, Dimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('screen');

export default function AskQuestionModal({ session, onClose, onQuestionPosted }) {
  const [description, setDescription] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [showSubjectModal, setShowSubjectModal] = useState(false);

  const [isTypingNote, setIsTypingNote] = useState(false);

  useEffect(() => {
    const getSubjects = async () => {
      const { data } = await supabase.from('subjects').select('*').order('id');
      if (data) setSubjects(data);
    };
    getSubjects();
  }, []);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('İzin', 'Galeri izni lazım.');
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (!result.canceled) setSelectedImage(result.assets[0]);
  };

  const handlePost = async () => {
    if (!selectedImage || !selectedSubject) return Alert.alert('Eksik', 'Lütfen ders seçin ve fotoğraf ekleyin.');
    setUploading(true);
    try {
      // 1. Fotoğrafı Yükle
      const response = await fetch(selectedImage.uri);
      const blob = await response.arrayBuffer();
      const fileExt = selectedImage.uri.split('.').pop();
      const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('question-images').upload(fileName, blob, { contentType: 'image/jpeg' });
      if (uploadError) throw uploadError;

      // 2. Veritabanına Kaydet
      const { data: urlData } = supabase.storage.from('question-images').getPublicUrl(fileName);
      const { error: dbError } = await supabase.from('questions').insert([
        {
          user_id: session.user.id,
          subject_id: selectedSubject.id,
          image_url: urlData.publicUrl,
          description: description,
        }
      ]);
      if (dbError) throw dbError;

      Alert.alert('Başarılı', 'Sorun paylaşıldı!');
      onQuestionPosted(); onClose();
    } catch (error) { Alert.alert('Hata', error.message); } 
    finally { setUploading(false); }
  };

  return (
    <Modal visible={true} animationType="slide" presentationStyle="fullScreen" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={30} color="white" /></TouchableOpacity>
          <Text style={styles.headerTitle}>Soru Sor</Text>
          <View style={{ width: 30 }} />
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Hangi Ders?</Text>
          <TouchableOpacity style={styles.selector} onPress={() => setShowSubjectModal(true)}>
            <Text style={{color: selectedSubject ? 'white' : '#666'}}>{selectedSubject ? selectedSubject.name : "Ders Seçiniz..."}</Text>
            <Ionicons name="chevron-down" size={20} color="#666" />
          </TouchableOpacity>

          <Text style={styles.label}>Sorunun Fotoğrafı</Text>
          <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
            {selectedImage ? (
              <Image source={{ uri: selectedImage.uri }} style={{ width: '100%', height: '100%', borderRadius: 10 }} resizeMode="contain" />
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="camera" size={40} color="#007AFF" />
                <Text style={{ marginTop: 5, color: '#007AFF' }}>Fotoğraf Ekle</Text>
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>Notun (Opsiyonel)</Text>
          <TouchableOpacity style={styles.inputMock} onPress={() => setIsTypingNote(true)}>
            <Text style={{ color: description ? 'white' : '#666' }} numberOfLines={2}>
              {description || "Hocam şıklar birbirine çok yakın..."}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.postButton, uploading && { opacity: 0.5 }]} onPress={handlePost} disabled={uploading}>
            {uploading ? <ActivityIndicator color="white" /> : <Text style={styles.postButtonText}>Soruyu Gönder</Text>}
          </TouchableOpacity>
        </View>

        <Modal visible={showSubjectModal} animationType="slide" transparent={false}>
          <SafeAreaView style={{ flex: 1, backgroundColor: '#121212' }}>
            <View style={{ padding: 20 }}><TouchableOpacity onPress={() => setShowSubjectModal(false)}><Ionicons name="close" size={30} color="white" /></TouchableOpacity></View>
            <FlatList data={subjects} keyExtractor={i => i.id.toString()} renderItem={({ item }) => (
              <TouchableOpacity style={styles.subjectItem} onPress={() => { setSelectedSubject(item); setShowSubjectModal(false); }}>
                <Text style={{color: 'white', fontSize: 16}}>{item.name}</Text>
              </TouchableOpacity>
            )} />
          </SafeAreaView>
        </Modal>

        {isTypingNote && (
          <View style={styles.absoluteCover}>
            <SafeAreaView style={{flex: 1}}>
              <View style={styles.fullScreenHeader}>
                <TouchableOpacity onPress={() => { Keyboard.dismiss(); setIsTypingNote(false); }}>
                  <Text style={styles.cancelText}>Vazgeç</Text>
                </TouchableOpacity>
                <Text style={styles.fullScreenTitle}>Not Ekle</Text>
                <TouchableOpacity onPress={() => { Keyboard.dismiss(); setIsTypingNote(false); }}>
                  <Text style={styles.doneText}>Tamam</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.fullScreenInput}
                value={description}
                onChangeText={setDescription}
                placeholder="Sorunu detaylandır..."
                placeholderTextColor="#666"
                multiline
                autoFocus={true}
                textAlignVertical="top"
              />
            </SafeAreaView>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderColor: '#333', marginTop: 10 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: 'white' },
  form: { padding: 20 },
  label: { fontSize: 16, fontWeight: '600', marginBottom: 8, marginTop: 15, color: '#ccc' },
  inputMock: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 10, borderWidth: 1, borderColor: '#333', height: 80, justifyContent: 'center' },
  selector: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1, borderColor: '#333' },
  imagePicker: { height: 200, borderWidth: 2, borderColor: '#333', borderStyle: 'dashed', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10, backgroundColor: '#1E1E1E' },
  postButton: { backgroundColor: '#34C759', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 30 },
  postButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  subjectItem: { padding: 20, borderBottomWidth: 1, borderColor: '#333' },
  absoluteCover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#121212', zIndex: 9999, width: SCREEN_WIDTH, height: SCREEN_HEIGHT },
  fullScreenHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderColor: '#333' },
  fullScreenTitle: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  cancelText: { color: '#FF3B30', fontSize: 16 },
  doneText: { color: '#007AFF', fontSize: 16, fontWeight: 'bold' },
  fullScreenInput: { flex: 1, color: 'white', fontSize: 18, padding: 20, textAlignVertical: 'top' }
});