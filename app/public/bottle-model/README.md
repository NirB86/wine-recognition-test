# Bottle model

MobileNet V2 (1.0, 224), the ImageNet image classifier published by Google for TensorFlow.js
(https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/), Apache License 2.0.
Weights stored as 8-bit numbers (3.5 MB instead of 14 MB).

The scan screen uses it only to ask "is this a wine bottle?": the photo's chances for the
ImageNet classes "wine bottle" and "red wine" (src/lib/bottleCheck.ts). Measured on 100 wine
label photos and 998 photos of other objects (one per ImageNet class): with the words read on the
label, 98 of 100 wines pass and no right match is lost; 9 of 998 other objects pass on the picture.
