import { useCameraPermissions, CameraView } from 'expo-camera';
import { useState, useRef, useEffect } from 'react';
import { StyleSheet, View, Text, Platform, TouchableOpacity, Dimensions } from 'react-native';
import { PermissionScreen } from '../components/PermissionScreen';
import { useObjectDetectionWeb, Detection as WebDetection } from '../hooks/useObjectDetectionWeb';

// Native module will be imported dynamically only on native platforms

export default function Index() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  
  // Web-specific detection hook
  const webDetection = useObjectDetectionWeb();
  
  // Native detection state
  const [nativePredictions, setNativePredictions] = useState<any[]>([]);
  
  // View dimensions for scaling bounding boxes (must be declared before any conditional returns)
  const [viewDimensions, setViewDimensions] = useState({ width: 0, height: 0 });

  // Determine which predictions to use
  const predictions = Platform.OS === 'web' 
    ? webDetection.predictions 
    : nativePredictions;

  // Start continuous detection on web
  useEffect(() => {
    if (Platform.OS === 'web' && permission?.granted && webDetection.isTfReady) {
      webDetection.startContinuousDetection(cameraRef, 2000);
      return () => {
        webDetection.stopContinuousDetection();
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Platform.OS, permission?.granted, webDetection.isTfReady]);

  if (!permission) return <View />;

  if (!permission.granted) {
    return <PermissionScreen onRequestPermission={requestPermission} />;
  }

  // Native detection handler
  const handleDetectionResult = (event: { nativeEvent: { detections: any[] } }) => {
    setNativePredictions(event.nativeEvent.detections);
  };

  // Web detection handler (manual trigger)
  const handleWebDetect = () => {
    if (Platform.OS === 'web') {
      webDetection.detectObject(cameraRef);
    }
  };

  // Render native view for Android/iOS
  if (Platform.OS !== 'web') {
    // Dynamically import native module only on native platforms
    try {
      // @ts-ignore - Native module only available on Android/iOS
      const ObjectDetectorView = require('sticker-smash-object-detector').default;
      
      return (
        <View style={styles.container}>
          <ObjectDetectorView 
            style={styles.camera}
            modelAssetPath=""
            onDetectionResult={handleDetectionResult}
          >
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {predictions.map((p: any, i: number) => {
              const box = p.boundingBox;
              const cat = p.categories[0];
              return (
                <View key={i} style={{
                  position: 'absolute',
                  left: box.originX,
                  top: box.originY,
                  width: box.width,
                  height: box.height,
                  borderWidth: 2,
                  borderColor: 'red',
                  zIndex: 100
                }}>
                  <Text style={{color: 'red', backgroundColor: 'white', alignSelf: 'flex-start'}}>
                    {cat?.categoryName} {Math.round((cat?.score || 0) * 100)}%
                  </Text>
                </View>
              );
            })}
          </View>
        </ObjectDetectorView>
      </View>
    );
    } catch (e) {
      console.warn('Native module not available:', e);
      // Fall through to web view as fallback
    }
  }

  // Render web view with CameraView
  return (
    <View style={styles.container}>
      <CameraView 
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setViewDimensions({ width, height });
        }}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {predictions.map((p: WebDetection, i: number) => {
            const [x, y, width, height] = p.bbox;
            
            // Scale coordinates from image space to view space
            let scaledX = x;
            let scaledY = y;
            let scaledWidth = width;
            let scaledHeight = height;
            
            if (p.imageWidth && p.imageHeight && viewDimensions.width > 0 && viewDimensions.height > 0) {
              // Calculate scale factors
              const scaleX = viewDimensions.width / p.imageWidth;
              const scaleY = viewDimensions.height / p.imageHeight;
              
              // Use the smaller scale to maintain aspect ratio
              const scale = Math.min(scaleX, scaleY);
              
              // Calculate the offset if the image is letterboxed
              const scaledImageWidth = p.imageWidth * scale;
              const scaledImageHeight = p.imageHeight * scale;
              const offsetX = (viewDimensions.width - scaledImageWidth) / 2;
              const offsetY = (viewDimensions.height - scaledImageHeight) / 2;
              
              // Scale and offset the bounding box
              scaledX = x * scale + offsetX;
              scaledY = y * scale + offsetY;
              scaledWidth = width * scale;
              scaledHeight = height * scale;
            }
            
            return (
              <View key={i} style={{
                position: 'absolute',
                left: scaledX,
                top: scaledY,
                width: scaledWidth,
                height: scaledHeight,
                borderWidth: 2,
                borderColor: 'red',
                zIndex: 100
              }}>
                <Text style={{color: 'red', backgroundColor: 'white', alignSelf: 'flex-start', fontSize: 12, padding: 2}}>
                  {p.class} {Math.round(p.score * 100)}%
                </Text>
              </View>
            );
          })}
        </View>
        {Platform.OS === 'web' && (
          <View style={styles.webControls}>
            <TouchableOpacity 
              style={styles.detectButton}
              onPress={handleWebDetect}
              disabled={!webDetection.isTfReady || webDetection.detecting}
            >
              <Text style={styles.detectButtonText}>
                {webDetection.detecting ? 'Detecting...' : 'Detect Objects'}
              </Text>
            </TouchableOpacity>
            {!webDetection.isTfReady && (
              <Text style={styles.loadingText}>Loading model...</Text>
            )}
          </View>
        )}
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  camera: {
    flex: 1,
  },
  webControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  detectButton: {
    backgroundColor: 'white',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 30,
    marginBottom: 10,
  },
  detectButtonText: {
    color: 'black',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingText: {
    color: 'white',
    fontSize: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 5,
  },
});
