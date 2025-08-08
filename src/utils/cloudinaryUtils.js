// src/utils/cloudinaryUtils.js

import axios from 'axios';

export const uploadToCloudinary = async (fileUri, fileType = 'audio') => {
  try {
    const formData = new FormData();
    
    // Determine file type and name
    let type, name;
    if (fileType === 'image') {
      type = 'image/jpeg';
      name = 'image.jpg';
    } else {
      type = 'audio/mp3';
      name = 'audio.mp3';
    }
    
    formData.append('file', {
      uri: fileUri,
      type: type,
      name: name
    });
    formData.append('upload_preset', 'unsigned_preset');
    formData.append('resource_type', fileType);

    const response = await axios.post(
      `https://api.cloudinary.com/v1_1/ddqihctud/${fileType}/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );

    return response.data.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    throw error;
  }
};