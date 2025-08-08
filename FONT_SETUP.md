# Font Setup for BeAthah App

## Poppins Font Requirements

The app uses the Poppins font family for all text elements. To properly display the fonts, you need to:

### For Android:
1. Download Poppins font files from Google Fonts:
   - Poppins-Light.ttf (300 weight)
   - Poppins-Medium.ttf (500 weight)
   - Poppins-SemiBold.ttf (600 weight)

2. Place the font files in: `android/app/src/main/assets/fonts/`

3. The fonts will be automatically available to React Native.

### For iOS:
1. Download the same Poppins font files
2. Add them to your Xcode project in the Info.plist under "Fonts provided by application"
3. Or place them in the iOS project's fonts directory

### Font Weights Used:
- **300 (Light)**: Used for subtitles and smaller text
- **500 (Medium)**: Used for main splash screen text
- **600 (SemiBold)**: Used for headings and important text

### Current Implementation:
The app currently uses `fontFamily: 'Poppins'` in the styles. If the Poppins font is not available, the system will fall back to the default system font.

### To Download Fonts:
You can download Poppins fonts from:
- Google Fonts: https://fonts.google.com/specimen/Poppins
- Or use the direct GitHub links:
  - https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Light.ttf
  - https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Medium.ttf
  - https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-SemiBold.ttf 