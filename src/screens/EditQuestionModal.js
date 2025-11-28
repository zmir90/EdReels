import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, Modal, Image, Keyboard, Dimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('screen');

export default function EditQuestionModal({ session, onClose, question, onQuestionUpdated }) {
  const [description, setDescription] = useState(question.description || '');
  const [imageUri, setImageUri] = useState(question.image_url);
  const [isNewImage, setIsNewImage] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Tam Ekran Yazma Modu
  const [isTypingNote, setIsTypingNote] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('İzin', 'Galeri izni lazım.');
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    
    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
      setIsNewImage(true); 
    }
  };

  const handleUpdate = async () => {
    setUploading(true);
    try {
      let finalImageUrl = imageUri;

      if (isNewImage) {
        const response = await fetch(imageUri);
        const blob = await response.arrayBuffer();
        const fileExt = imageUri.split('.').pop();
        const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage.from('question-images').upload(fileName, blob, { contentType: 'image/jpeg' });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from('question-images').getPublicUrl(fileName);
        finalImageUrl = urlData.publicUrl;
      }

      const { error: dbError } = await supabase
        .from('questions')
        .update({
          description: description,
          image_url: finalImageUrl,
        })
        .eq('id', question.id);

      if (dbError) throw dbError;

      Alert.alert('Başarılı', 'Soru güncellendi!');
      onQuestionUpdated(); 
      onClose();

    } catch (error) {
      Alert.alert('Hata', error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    // DÜZELTME: Tam Ekran ve Transparan Olmayan Modal
    <Modal 
      visible={true} 
      animationType="slide" 
      presentationStyle="fullScreen" 
      transparent={false} 
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top']}>
        
        {/* BAŞLIK */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Soruyu Düzenle</Text>
          <View style={{ width: 30 }} />
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Fotoğrafı Değiştir</Text>
          <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
            <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%', borderRadius: 10 }} resizeMode="contain" />
            <View style={styles.editBadge}>
              <Ionicons name="camera" size={20} color="white" />
            </View>
          </TouchableOpacity>

          <Text style={styles.label}>Notu Düzenle</Text>
          {/* GÖRÜNÜR KUTU (Tıklayınca Tam Ekran Açar) */}
          <TouchableOpacity style={styles.inputMock} onPress={() => setIsTypingNote(true)}>
            <Text style={{ color: description ? 'white' : '#666' }} numberOfLines={2}>
              {description || "Not yok..."}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.updateButton, uploading && { opacity: 0.5 }]} onPress={handleUpdate} disabled={uploading}>
            {uploading ? <ActivityIndicator color="white" /> : <Text style={styles.updateButtonText}>Güncelle</Text>}
          </TouchableOpacity>
        </View>

        {/* --- TAM EKRAN YAZMA MODU --- */}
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
  imagePicker: { height: 200, borderWidth: 2, borderColor: '#333', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10, backgroundColor: '#1E1E1E', position: 'relative' },
  editBadge: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 20 },
  updateButton: { backgroundColor: '#007AFF', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 30 },
  updateButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  
  // Full Screen Input Stili (BETON GİBİ KAPLAMA)
  absoluteCover: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#121212', // Tam siyah
    zIndex: 9999,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT
  },
  fullScreenHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderColor: '#333' },
  fullScreenTitle: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  cancelText: { color: '#FF3B30', fontSize: 16 },
  doneText: { color: '#007AFF', fontSize: 16, fontWeight: 'bold' },
  fullScreenInput: { flex: 1, color: 'white', fontSize: 18, padding: 20, textAlignVertical: 'top' }
});