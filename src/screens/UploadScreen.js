import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, Modal, FlatList } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
// DÜZELTME: React Native'in kendi SafeAreaView'i yerine bu kütüphaneyi kullanıyoruz.
import { SafeAreaView } from 'react-native-safe-area-context';

export default function UploadScreen({ session, onClose, onUploadComplete }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [showSubjectModal, setShowSubjectModal] = useState(false);

  useEffect(() => {
    const getSubjects = async () => {
      const { data } = await supabase.from('subjects').select('*').order('id');
      if (data) setSubjects(data);
    };
    getSubjects();
  }, []);

  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('İzin Gerekli', 'Galeri izni lazım.');

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) setSelectedVideo(result.assets[0]);
  };

  const handleUpload = async () => {
    if (!selectedVideo || !title || !selectedSubject) return Alert.alert('Eksik', 'Tüm alanları doldurun.');
    setUploading(true);

    try {
      const response = await fetch(selectedVideo.uri);
      const blob = await response.arrayBuffer();
      const fileExt = selectedVideo.uri.split('.').pop() || 'mp4';
      const fileName = `${session.user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('videos').upload(fileName, blob, { contentType: 'video/mp4' });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('videos').getPublicUrl(fileName);
      
      const { error: dbError } = await supabase.from('videos').insert([{
        title, description, video_url: urlData.publicUrl, subject_id: selectedSubject.id, uploader_id: session.user.id,
      }]);

      if (dbError) throw dbError;

      Alert.alert('Başarılı', 'Video yüklendi!');
      onUploadComplete();
    } catch (error) {
      Alert.alert('Hata', error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    // DÜZELTME: edges prop'u ile sadece üstten boşluk bırakmasını sağlıyoruz
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}><Ionicons name="close" size={30} color="white" /></TouchableOpacity>
        <Text style={styles.headerTitle}>Video Yükle</Text>
        <View style={{ width: 30 }} /> 
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Başlık</Text>
        <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Başlık girin" placeholderTextColor="#666" />

        <Text style={styles.label}>Açıklama</Text>
        <TextInput style={[styles.input, { height: 80 }]} value={description} onChangeText={setDescription} multiline placeholder="Açıklama girin" placeholderTextColor="#666" />

        <Text style={styles.label}>Ders</Text>
        <TouchableOpacity style={styles.selector} onPress={() => setShowSubjectModal(true)}>
          <Text style={{color: selectedSubject ? 'white' : '#666'}}>{selectedSubject ? selectedSubject.name : "Seçiniz..."}</Text>
          <Ionicons name="chevron-down" size={20} color="#666" />
        </TouchableOpacity>

        <Text style={styles.label}>Video</Text>
        <TouchableOpacity style={styles.videoPicker} onPress={pickVideo}>
          {selectedVideo ? <Ionicons name="checkmark-circle" size={40} color="#34C759" /> : <Ionicons name="cloud-upload-outline" size={40} color="#007AFF" />}
        </TouchableOpacity>

        <TouchableOpacity style={[styles.uploadButton, uploading && { opacity: 0.5 }]} onPress={handleUpload} disabled={uploading}>
          {uploading ? <ActivityIndicator color="white" /> : <Text style={styles.uploadButtonText}>Yayınla</Text>}
        </TouchableOpacity>
      </View>

      <Modal visible={showSubjectModal} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#121212' }} edges={['top']}>
          <View style={{ padding: 20 }}><TouchableOpacity onPress={() => setShowSubjectModal(false)}><Ionicons name="close" size={30} color="white" /></TouchableOpacity></View>
          <FlatList data={subjects} keyExtractor={i => i.id.toString()} renderItem={({ item }) => (
            <TouchableOpacity style={styles.subjectItem} onPress={() => { setSelectedSubject(item); setShowSubjectModal(false); }}>
              <Text style={{color: 'white', fontSize: 16}}>{item.name}</Text>
            </TouchableOpacity>
          )} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Arka planı siyah yaptım ki daha şık dursun (Karanlık Mod)
  container: { flex: 1, backgroundColor: '#121212' },
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    padding: 20, 
    borderBottomWidth: 1, 
    borderColor: '#333',
    // Ekstra güvenlik boşluğu (Bazı çentikli telefonlar için)
    marginTop: 10 
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: 'white' },
  form: { padding: 20 },
  label: { fontSize: 16, fontWeight: '600', marginBottom: 8, marginTop: 15, color: '#ccc' },
  input: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 10, color: 'white', borderWidth: 1, borderColor: '#333' },
  selector: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1, borderColor: '#333' },
  videoPicker: { height: 100, borderWidth: 2, borderColor: '#333', borderStyle: 'dashed', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10, backgroundColor: '#1E1E1E' },
  uploadButton: { backgroundColor: '#007AFF', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 30 },
  uploadButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  subjectItem: { padding: 20, borderBottomWidth: 1, borderColor: '#333' }
});