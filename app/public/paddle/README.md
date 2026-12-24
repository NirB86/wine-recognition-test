# Label reader files

Used by src/lib/paddleOcr.ts (through src/lib/paddle.worker.ts). Fetched on the first scan, then cached
on the phone (vite.config.ts, "label-reader"); not part of the app's install.

- det.onnx, rec.onnx, keys.txt: PaddleOCR PP-OCRv3 text detection and recognition models
  (ch_PP-OCRv3_det_infer, ch_PP-OCRv3_rec_infer) and the recognizer's character list, Apache License 2.0,
  https://github.com/PaddlePaddle/PaddleOCR. Taken as converted to ONNX in the rapidocr-onnxruntime
  package (Apache License 2.0, https://github.com/RapidAI/RapidOCR); keys.txt is the model's own
  "character" metadata.
- ort-wasm-simd-threaded.wasm: ONNX Runtime Web 1.31.1 (MIT License, https://github.com/microsoft/onnxruntime),
  copied from node_modules/onnxruntime-web/dist. Copy it again when upgrading onnxruntime-web.

Measured on 148 real phone photos of wines (Open Food Facts) and the 100 X-Wines test labels: see
reports/20261224-label-reader.
