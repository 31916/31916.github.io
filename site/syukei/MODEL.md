# Japanese fingerspelling recognition

The camera classifies 41 static Japanese kana separately for each detected hand. The chart includes all 46 basic kana. The training data omit の, も, り, を and ん, whose movements require temporal examples. A still frame of a moving sign may resemble a supported kana.

## Training data and reproduction

Mizuki Koyama published 41,000 webcam landmark frames, 1,000 per class, in [JSL-Recognition](https://github.com/koyama-mizuki/JSL-Recognition/tree/359fc11d7fcd48781a68d4391edc1154833f0c23). The [MIT notice](fingerspelling-LICENSE.txt) accompanies the deployed model. The upstream label dictionary and per-axis wrist normalization are used here. The trainer fits new prototypes from the CSV.

From the repository root, using Python with NumPy installed:

```sh
curl -fL https://raw.githubusercontent.com/koyama-mizuki/JSL-Recognition/359fc11d7fcd48781a68d4391edc1154833f0c23/data/NormalizedData.csv -o /tmp/NormalizedData.csv
OPENBLAS_NUM_THREADS=1 python3 tools/train-fingerspelling.py /tmp/NormalizedData.csv site/syukei/fingerspelling-model.json
```

The trainer pins the input checksum. It allocates whole 50-frame blocks to training, calibration and testing. It fits 12 mirror-invariant cluster centers per class on 28,700 frames. The 4,100 calibration frames determine the softmax temperature. For each detected side, the page displays the top kana immediately when its unrounded score exceeds 50%. At or below 50% it abstains. The displayed percentage is rounded and is not a measured probability of being correct.

## Evaluation

Of 8,200 held-out frames, 8,092 scored above 50% and 7,659 of those matched the label. This split measures different blocks from the same collection, not performance on independently recruited signers.

A separate check used 36 labeled static fingerspelling photographs from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Yubimoji), none used for training or calibration. MediaPipe detected a hand in all 36. The classifier matched 29 labels and misclassified seven, with no abstentions. This small check covers few signers and omits five of the trained classes.
