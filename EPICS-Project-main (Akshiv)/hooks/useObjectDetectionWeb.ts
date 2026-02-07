import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import React, { useEffect, useState, useRef } from 'react';
import { CameraView } from 'expo-camera';
import * as Speech from 'expo-speech';

export interface Detection {
    bbox: [number, number, number, number];
    class: string;
    score: number;
    imageWidth?: number;
    imageHeight?: number;
}

export function useObjectDetectionWeb() {
    const [isTfReady, setIsTfReady] = useState(false);
    const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null);
    const [predictions, setPredictions] = useState<Detection[]>([]);
    const [detecting, setDetecting] = useState(false);
    const detectionIntervalRef = useRef<number | null>(null);
    const detectingRef = useRef(false);

    useEffect(() => {
        const loadModel = async () => {
            try {
                // Initialize TensorFlow.js backend for web
                // Try webgl first, fallback to cpu
                try {
                    await tf.setBackend('webgl');
                    await tf.ready();
                    console.log("TensorFlow.js backend: webgl");
                } catch (webglError) {
                    console.warn("WebGL backend failed, falling back to CPU:", webglError);
                    await tf.setBackend('cpu');
                    await tf.ready();
                    console.log("TensorFlow.js backend: cpu");
                }
                
                console.log("Loading COCO-SSD model for web...");
                const loadedModel = await cocoSsd.load();
                setModel(loadedModel);
                setIsTfReady(true);
                console.log("COCO-SSD model loaded successfully for web");
            } catch (err) {
                console.error("Failed to load COCO-SSD model", err);
            }
        };
        loadModel();

        return () => {
            if (detectionIntervalRef.current) {
                clearInterval(detectionIntervalRef.current);
            }
        };
    }, []);

    const getDistanceLabel = (boxWidth: number, imageWidth: number) => {
        const ratio = boxWidth / imageWidth;
        if (ratio > 0.6) return "Very Close";
        if (ratio > 0.3) return "Close";
        return "Far";
    };

    const detectObject = async (cameraRef: React.RefObject<CameraView | null>) => {
        if (cameraRef.current && model && isTfReady && !detectingRef.current) {
            setDetecting(true);
            detectingRef.current = true;
            try {
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.8,
                    base64: false,
                });
                if (!photo) return;
                console.log("Photo taken:", photo.uri);

                // For web, create image element from photo URI
                const img = new Image();
                img.crossOrigin = 'anonymous';
                
                // Handle different URI types
                let imageSrc = photo.uri;
                let shouldRevoke = false;
                
                if (photo.uri.startsWith('blob:')) {
                    // Already a blob URL, use directly
                    imageSrc = photo.uri;
                } else if (photo.uri.startsWith('data:')) {
                    // Data URI, use directly
                    imageSrc = photo.uri;
                } else if (photo.uri.startsWith('file://')) {
                    // File URI - try to convert to blob
                    try {
                        const response = await fetch(photo.uri);
                        const blob = await response.blob();
                        imageSrc = URL.createObjectURL(blob);
                        shouldRevoke = true;
                    } catch (fetchError) {
                        console.warn("Failed to fetch file URI, trying direct:", fetchError);
                        // Fallback: try using the URI directly
                        imageSrc = photo.uri;
                    }
                }
                
                img.src = imageSrc;

                await new Promise<void>((resolve, reject) => {
                    const timeout = setTimeout(() => {
                        reject(new Error('Image load timeout'));
                    }, 10000);
                    
                    img.onload = () => {
                        clearTimeout(timeout);
                        resolve();
                    };
                    img.onerror = (err) => {
                        clearTimeout(timeout);
                        console.error('Image load error:', err);
                        reject(new Error('Failed to load image'));
                    };
                });

                // Run detection
                const detections = await model.detect(img);
                
                // Cleanup object URL if created
                if (shouldRevoke && imageSrc.startsWith('blob:')) {
                    URL.revokeObjectURL(imageSrc);
                }
                
                const formattedDetections: Detection[] = detections.map(det => ({
                    bbox: [
                        det.bbox[0], // x
                        det.bbox[1], // y
                        det.bbox[2], // width
                        det.bbox[3]  // height
                    ],
                    class: det.class,
                    score: det.score,
                    imageWidth: img.width,
                    imageHeight: img.height
                }));

                console.log("Detections:", formattedDetections);
                setPredictions(formattedDetections);

                if (formattedDetections.length > 0) {
                    const mainObject = formattedDetections[0];
                    const distance = getDistanceLabel(mainObject.bbox[2], img.width);
                    const text = `I see a ${mainObject.class}, which is ${distance}`;
                    Speech.speak(text);
                } else {
                    Speech.speak("I don't see anything.");
                }
            } catch (error) {
                console.error("Detection error:", error);
                Speech.speak("Error detecting object");
            } finally {
                setDetecting(false);
                detectingRef.current = false;
            }
        }
    };

    const startContinuousDetection = (cameraRef: React.RefObject<CameraView | null>, intervalMs: number = 2000) => {
        if (detectionIntervalRef.current) {
            clearInterval(detectionIntervalRef.current);
        }
        
        detectionIntervalRef.current = setInterval(() => {
            if (!detectingRef.current && model && isTfReady) {
                detectObject(cameraRef);
            }
        }, intervalMs);
    };

    const stopContinuousDetection = () => {
        if (detectionIntervalRef.current) {
            clearInterval(detectionIntervalRef.current);
            detectionIntervalRef.current = null;
        }
    };

    return {
        isTfReady,
        detecting,
        predictions,
        detectObject,
        startContinuousDetection,
        stopContinuousDetection
    };
}
