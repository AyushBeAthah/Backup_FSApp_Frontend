import React from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, PanResponder } from 'react-native';

const { width, height } = Dimensions.get('window');

const Onboarding03 = ({ navigation }) => {
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      const { dx, dy } = gestureState;
      // Only respond to horizontal swipes, not vertical or small movements
      return Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10;
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dx } = gestureState;
      const swipeThreshold = 50; // Minimum distance for swipe

      if (dx > swipeThreshold) {
        // Swipe right - go to previous screen
        navigation.navigate('Onboarding02');
      }
    },
  });

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
        {/* Status Bar */}
       

        {/* Skip Button */}
        <TouchableOpacity 
          style={styles.skipButton}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>

        {/* Main Content */}
        <View style={styles.contentContainer}>
                 {/* Robot Image */}
         <View style={styles.imageContainer}>
           <View style={styles.robotImage}>
             {/* Placeholder for light green/beige robot image */}
             <View style={styles.robotPlaceholder}>
               <View style={styles.robotEyes}>
                 <View style={styles.eye} />
                 <View style={styles.eye} />
               </View>
               <View style={styles.tabletContainer}>
                 <View style={styles.tablet}>
                   <View style={styles.tabletScreen}>
                     <View style={styles.dotPattern}>
                       <View style={styles.dot} />
                       <View style={styles.dot} />
                       <View style={styles.dot} />
                       <View style={styles.dot} />
                       <View style={styles.dot} />
                       <View style={styles.dot} />
                     </View>
                   </View>
                 </View>
               </View>
               <Text style={styles.robotText}>PEPPER</Text>
             </View>
           </View>
         </View>

                 {/* Pagination Dots */}
         <View style={styles.paginationContainer}>
           <View style={[styles.dot, styles.inactiveDot]} />
           <View style={[styles.dot, styles.inactiveDot]} />
           <View style={[styles.dot, styles.activeDot]} />
         </View>

         {/* Heading */}
         <View style={styles.headingContainer}>

         <Text style={styles.heading}>
           Let AI Think{'\n'}Ahead
         </Text>

         {/* Subtitle */}
         <Text style={styles.subtitle}>
           Predict. Prioritize. Prevent burnout.
         </Text>
         </View>


         {/* Navigation Buttons */}
         <View style={styles.navigationContainerMain}>
         <View style={styles.navigationContainer}>
           <TouchableOpacity 
             style={[styles.navButton, styles.activeButton]}
             onPress={() => navigation.navigate('Onboarding02')}
           >
             <Text style={styles.activeArrow}>←</Text>
           </TouchableOpacity>
           
           <View style={styles.separator} />
           
           <TouchableOpacity 
             style={[styles.navButton, styles.disabledButton]}
             disabled={true}
           >
             <Text style={styles.disabledArrow}>→</Text>
           </TouchableOpacity>
         </View>
                  </View>
       </View>
     </View>
 );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
 
  skipButton: {
    position: 'absolute',
    top: height * 0.05,
    right: width * 0.05,
    zIndex: 1,
  },
  skipText: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.04,
    color: '#999999',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: width * 0.05,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageContainer: {
    width: width * 0.8,
    height: height * 0.4,
    marginBottom: height * 0.03,
  },
     robotImage: {
     flex: 1,
     backgroundColor: '#E8F5E8',
     borderRadius: width * 0.05,
     justifyContent: 'center',
     alignItems: 'center',
     shadowColor: '#000',
     shadowOffset: {
       width: 0,
       height: 3,
     },
     shadowOpacity: 0.15,
     shadowRadius: 6,
     elevation: 5,
   },
   robotPlaceholder: {
     justifyContent: 'center',
     alignItems: 'center',
   },
   robotEyes: {
     flexDirection: 'row',
     gap: width * 0.02,
     marginBottom: height * 0.02,
   },
   eye: {
     width: width * 0.04,
     height: width * 0.04,
     backgroundColor: '#000000',
     borderRadius: width * 0.02,
   },
   tabletContainer: {
     marginBottom: height * 0.02,
   },
   tablet: {
     width: width * 0.1,
     height: width * 0.08,
     backgroundColor: '#333333',
     borderRadius: width * 0.01,
     padding: width * 0.005,
   },
   tabletScreen: {
     flex: 1,
     backgroundColor: '#FFFFFF',
     borderRadius: width * 0.005,
     justifyContent: 'center',
     alignItems: 'center',
   },
   dotPattern: {
     flexDirection: 'row',
     flexWrap: 'wrap',
     justifyContent: 'center',
     alignItems: 'center',
     gap: width * 0.005,
   },
   dot: {
     width: width * 0.008,
     height: width * 0.008,
     backgroundColor: '#FF6B6B',
     borderRadius: width * 0.004,
   },
   robotText: {
     fontSize: width * 0.06,
     color: '#333333',
     fontWeight: '500',
   },
  paginationContainer: {
    width:'80%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: width * 0.02,
    marginBottom: height * 0.04,
  },
  dot: {
    width: width * 0.02,
    height: width * 0.02,
    borderRadius: width * 0.01,
  },
  activeDot: {
    backgroundColor: '#000000',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    width: width * 0.05,
    height: width * 0.05,
    borderRadius: width * 0.1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
     shadowOpacity: 0.2,
     shadowRadius: 2,
     elevation: 2,
   },
  inactiveDot: {
    backgroundColor: '#CCCCCC',
  },
  headingContainer: {
    width:'90%',
    justifyContent:'center',
    alignItems:'center',
  },
  heading: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '600',
    fontSize: width * 0.08, // 32px equivalent
    lineHeight: width * 0.127, // 50.85px equivalent
    letterSpacing: -0.02, // -2%
    color: '#000000',
    textAlign: 'left',
    alignSelf: 'flex-start',
    marginBottom: height * 0.02,
  },
  subtitle: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.041, // 16.3px equivalent
    lineHeight: width * 0.072, // 28.94px equivalent
    letterSpacing: 0,
    color: '#000000',
    textAlign: 'left',
    alignSelf: 'flex-start',
    marginBottom: height * 0.06,
  },
  navigationContainerMain: {
    width:'80%',
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '50%',
    backgroundColor: '#FFFFFF',
    borderRadius: width * 0.025,
    paddingVertical: height * 0.015,
    paddingHorizontal: width * 0.04,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  navButton: {
    width: width * 0.08,
    height: width * 0.08,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: 'transparent',
  },
  activeButton: {
    color: 'black',
  },
  separator: {
    width: 1,
    height: width * 0.08,
    backgroundColor: '#E5E5E5',
    marginHorizontal: width * 0.03,
  },
  disabledArrow: {
    fontSize: width * 0.06,
    color: '#CCCCCC',
    fontWeight: '300',
  },
  activeArrow: {
    fontSize: width * 0.06,
    color: 'black',
    fontWeight: '800',
  },
});

export default Onboarding03; 