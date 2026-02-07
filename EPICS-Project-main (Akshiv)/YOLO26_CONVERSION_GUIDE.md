# YOLO26 to TensorFlow.js Conversion Guide

## Overview
The code has been updated to use **YOLO26n** (Ultralytics' latest model from January 2026), which offers:
- ✅ **43% faster CPU inference**
- ✅ **NMS-free end-to-end detection** (no post-processing)
- ✅ **Better small object detection**
- ✅ **Dual-head architecture**

## Current Status
The model URL in the code points to a TensorFlow.js version of YOLO26. If this model hasn't been officially converted yet, you'll need to export it yourself.

## Option 1: Use Official TFJS Export (When Available)
Check if Ultralytics has released an official TensorFlow.js version:
```bash
# The code currently tries to load from:
# https://storage.googleapis.com/tfjs-models/savedmodel/yolo26n/model.json
```

## Option 2: Export YOLO26 to TensorFlow.js Yourself

### Prerequisites
```bash
pip install ultralytics tensorflowjs
```

### Step 1: Download and Export YOLO26n
```python
from ultralytics import YOLO
import tensorflowjs as tfjs

# Load the pretrained YOLO26n model
model = YOLO("yolo26n.pt")

# Export to TensorFlow SavedModel first
model.export(format="saved_model", imgsz=640)

# Then convert to TensorFlow.js
# This will create a model.json and weight shards
import os
os.system("tensorflowjs_converter \
    --input_format=tf_saved_model \
    --output_format=tfjs_graph_model \
    --signature_name=serving_default \
    --saved_model_tags=serve \
    yolo26n_saved_model \
    yolo26n_tfjs")
```

### Step 2: Host the Model
You have several options:

#### A. Local Hosting (Development)
1. Place the `model.json` and weight files in `assets/models/yolo26n/`
2. Update the model URL in `useObjectDetection.ts`:
```typescript
const YOLO_MODEL_URL = require('../assets/models/yolo26n/model.json');
```

#### B. Cloud Hosting (Production)
Upload to Google Cloud Storage, AWS S3, or GitHub:
```typescript
const YOLO_MODEL_URL = 'https://your-bucket.storage.googleapis.com/yolo26n/model.json';
```

## Option 3: Temporary Fallback to YOLOv8n
If YOLO26 conversion is not working, use YOLOv8n temporarily:

```typescript
// In useObjectDetection.ts, change:
const YOLO_MODEL_URL = 'https://github.com/patlevin/tfjs-to-tf/releases/download/v1.0.0/yolov8n/model.json';
```

## YOLO26 Output Format

### One-to-One Head (Default - NMS-Free)
- **Output shape**: `[N, 300, 6]`
- **Format**: `[x1, y1, x2, y2, score, class_id]`
- **Max detections**: 300 per image
- **No NMS required** ✅

### One-to-Many Head (Traditional)
- **Output shape**: `[N, nc + 4, 8400]`
- **Requires NMS post-processing**
- **Slightly higher accuracy**

The code is configured to automatically detect and use the one-to-one head for optimal performance.

## Testing the Model

1. Run the app:
```bash
npm start
npx expo start --android
```

2. Check console logs:
- ✅ "YOLO26n model loaded successfully - NMS-free end-to-end inference"
- ✅ "YOLO26 end-to-end output detected"

3. If you see errors, the model may need to be converted using the steps above.

## Performance Expectations

| Model | mAP | Speed (ms) | Params (M) | Size (MB) |
|-------|-----|-----------|-----------|----------|
| YOLO26n | 40.9 | 38.9 | 2.4 | 5.4 |
| YOLOv8n | 37.3 | 80.4 | 3.2 | 6.2 |
| YOLOv5n | 28.0 | 45.7 | 1.9 | 3.8 |

YOLO26n is **43% faster** than YOLOv8n on CPU!

## Troubleshooting

### Model Loading Fails
```
Error: Failed to load YOLO26 model
```
**Solution**: The TensorFlow.js version may not exist yet. Use Option 2 or 3 above.

### Wrong Output Shape
```
Model returned array of X tensors
```
**Solution**: Check if the export used the `end2end=True` flag for one-to-one head.

### Low Accuracy
- Increase confidence threshold in code (currently 0.25)
- Ensure proper image preprocessing (640x640 resize)
- Try YOLO26s or YOLO26m for better accuracy

## Additional Resources
- [YOLO26 Documentation](https://docs.ultralytics.com/models/yolo26/)
- [Ultralytics GitHub](https://github.com/ultralytics/ultralytics)
- [TensorFlow.js Converter](https://github.com/tensorflow/tfjs/tree/master/tfjs-converter)
