# Local meal classifier

The opt-in photo picker starts inference on the selected photo. Expo Asset reads bundled resources. A development session may fetch the assets from Metro on first use. The photo stays on the device. The local WebView uses WebAssembly and a blob URL for the runtime, and can be discarded after one prediction. Photo capture and the platform picker may retain cached originals.

- food.zip contains an evaluation-mode ONNX export of the [MobileNet V2 Food-101 checkpoint](https://huggingface.co/AlexKoff88/mobilenet_v2_food101/tree/7d05d3878ee7f2aad7ad159018a8e5fdb4953d41) by AlexKoff88, [Apache 2.0](pose-license.txt). The checkpoint is pytorch_model.bin. The repository's pre-exported ONNX file produced effectively flat scores in our checks. Run scripts/export_food.py to reproduce our export. The 101 labels follow the [Food-101 dataset index](https://huggingface.co/datasets/ethz/food101). No training images are included.
- runtime.json (JSON string) and runtime.zip (single stored entry) contain unmodified dist/ort.wasm.min.js and dist/ort-wasm-simd.wasm from [Microsoft ONNX Runtime Web 1.17.3](https://www.npmjs.com/package/onnxruntime-web/v/1.17.3). See [MIT license](ort-LICENSE) and [third-party notices](ort-ThirdPartyNotices.txt).
- Run `node scripts/check_food_model.cjs` from the project root for a numerical regression check. It uses the real script, model, chunked transfer and synthetic pixels. It does not test native decoding, device compatibility or food recognition accuracy.

Center a single food. Top scores rank a closed set of classes and are uncalibrated. Visually similar and regional dishes can be mislabeled. The user chooses a nutrition record, enters a portion and explicitly saves. No automatic gram or calorie inference from pixels.
