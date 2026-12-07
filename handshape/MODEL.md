# Japanese fingerspelling recognition

The camera classifies 41 static Japanese kana separately for each detected hand. The chart includes all 46 basic kana. The training data omit の, も, り, を and ん, whose movements require temporal examples. A still frame of a moving sign may resemble a supported kana.

## Training data and reproduction

Mizuki Koyama published 41,000 webcam landmark frames, 1,000 per class, in [JSL-Recognition](https://github.com/koyama-mizuki/JSL-Recognition/tree/359fc11d7fcd48781a68d4391edc1154833f0c23). The [MIT notice](fingerspelling-LICENSE.txt) accompanies the deployed model. The upstream label dictionary and per-axis wrist normalization are used here. The trainer fits new prototypes from the CSV.

From the repository root, using Python with NumPy installed:

```sh
curl -fL https://raw.githubusercontent.com/koyama-mizuki/JSL-Recognition/359fc11d7fcd48781a68d4391edc1154833f0c23/data/NormalizedData.csv -o /tmp/NormalizedData.csv
OPENBLAS_NUM_THREADS=1 python3 tools/train-fingerspelling.py /tmp/NormalizedData.csv handshape/fingerspelling-model.json
```

The trainer pins the input checksum. It allocates whole 50-frame blocks to training, calibration and testing. It fits 12 mirror-invariant cluster centers per class on 28,700 frames. The 4,100 calibration frames determine the softmax temperature and per-class distance limits. The browser rejects distant poses and scores below 75%. A result requires three consecutive agreeing frames on the same side. The displayed percentage is their average model score, not a guarantee of correctness.

## Evaluation

Of 8,200 held-out frames, 7,154 passed the single-frame rejection gates and 6,972 of those matched the label. This split measures different blocks from the same collection, not performance on independently recruited signers.

A separate check used 36 labeled static fingerspelling photographs from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Yubimoji), none used for training or calibration. MediaPipe detected a hand in all 36. The classifier matched 22 labels, abstained on 12, and confused は with に and ほ with ゆ. This small check covers few signers and omits five of the trained classes.
