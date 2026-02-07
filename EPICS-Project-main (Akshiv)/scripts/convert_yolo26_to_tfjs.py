#!/usr/bin/env python3
"""
YOLO26 to TensorFlow.js Converter Script

This script downloads YOLO26n from Ultralytics and exports it to TensorFlow.js format
for use in React Native/Expo applications.

Requirements:
    pip install ultralytics tensorflowjs

Usage:
    python scripts/convert_yolo26_to_tfjs.py
    python scripts/convert_yolo26_to_tfjs.py --model yolo26s  # For larger model
"""

import argparse
import os
import sys
from pathlib import Path


def check_dependencies():
    """Check if required packages are installed."""
    try:
        import ultralytics
        import tensorflowjs as tfjs
        print("✅ All dependencies installed")
        return True
    except ImportError as e:
        print(f"❌ Missing dependency: {e}")
        print("\nInstall required packages:")
        print("pip install ultralytics tensorflowjs")
        return False


def convert_yolo26(model_name='yolo26n', output_dir='assets/models'):
    """
    Convert YOLO26 model to TensorFlow.js format.
    
    Args:
        model_name: Name of the YOLO26 model (yolo26n, yolo26s, yolo26m, yolo26l, yolo26x)
        output_dir: Directory to save the converted model
    """
    try:
        from ultralytics import YOLO
        import subprocess
        
        print(f"\n🚀 Converting {model_name} to TensorFlow.js...")
        print("=" * 60)
        
        # Step 1: Load YOLO26 model
        print(f"\n📥 Downloading {model_name}.pt...")
        model = YOLO(f"{model_name}.pt")
        print(f"✅ Model loaded successfully")
        
        # Step 2: Export to TensorFlow SavedModel
        print(f"\n🔄 Exporting to TensorFlow SavedModel...")
        saved_model_dir = f"{model_name}_saved_model"
        
        # Export with end-to-end (one-to-one head) for NMS-free inference
        model.export(
            format="saved_model",
            imgsz=640,
            batch=1,
            simplify=True,  # Simplify the model
            dynamic=False,  # Fixed input size
        )
        print(f"✅ SavedModel exported to: {saved_model_dir}")
        
        # Step 3: Convert to TensorFlow.js
        print(f"\n🔄 Converting to TensorFlow.js format...")
        tfjs_output_dir = os.path.join(output_dir, model_name)
        os.makedirs(tfjs_output_dir, exist_ok=True)
        
        cmd = [
            "tensorflowjs_converter",
            "--input_format=tf_saved_model",
            "--output_format=tfjs_graph_model",
            "--signature_name=serving_default",
            "--saved_model_tags=serve",
            saved_model_dir,
            tfjs_output_dir
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode == 0:
            print(f"✅ TensorFlow.js model saved to: {tfjs_output_dir}")
            print(f"\n📊 Model files:")
            for file in os.listdir(tfjs_output_dir):
                file_path = os.path.join(tfjs_output_dir, file)
                size_mb = os.path.getsize(file_path) / (1024 * 1024)
                print(f"   - {file} ({size_mb:.2f} MB)")
        else:
            print(f"❌ Conversion failed: {result.stderr}")
            return False
        
        # Step 4: Provide usage instructions
        print("\n" + "=" * 60)
        print("✅ CONVERSION COMPLETE!")
        print("=" * 60)
        print("\n📝 Next Steps:")
        print(f"\n1. Update your model URL in hooks/useObjectDetection.ts:")
        print(f"   const YOLO_MODEL_URL = require('../{tfjs_output_dir}/model.json');")
        print(f"\n2. Or host on a CDN and use:")
        print(f"   const YOLO_MODEL_URL = 'https://your-cdn.com/{model_name}/model.json';")
        print(f"\n3. Test the app:")
        print(f"   npx expo start --android")
        print("\n" + "=" * 60)
        
        return True
        
    except Exception as e:
        print(f"\n❌ Error during conversion: {e}")
        import traceback
        traceback.print_exc()
        return False


def main():
    parser = argparse.ArgumentParser(
        description='Convert YOLO26 models to TensorFlow.js format'
    )
    parser.add_argument(
        '--model',
        type=str,
        default='yolo26n',
        choices=['yolo26n', 'yolo26s', 'yolo26m', 'yolo26l', 'yolo26x'],
        help='YOLO26 model variant to convert (default: yolo26n)'
    )
    parser.add_argument(
        '--output',
        type=str,
        default='assets/models',
        help='Output directory for converted model (default: assets/models)'
    )
    
    args = parser.parse_args()
    
    print("🎯 YOLO26 to TensorFlow.js Converter")
    print("=" * 60)
    
    # Check dependencies
    if not check_dependencies():
        sys.exit(1)
    
    # Convert model
    success = convert_yolo26(args.model, args.output)
    
    if success:
        print("\n✨ All done! Your YOLO26 model is ready to use.")
        sys.exit(0)
    else:
        print("\n❌ Conversion failed. See error messages above.")
        sys.exit(1)


if __name__ == "__main__":
    main()
