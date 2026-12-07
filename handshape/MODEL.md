# HaGRID landmark classifier

The browser demo uses a k-nearest-neighbours classifier trained from hand landmarks extracted from public HaGRID images.

## Data and attribution

- Upstream dataset: [HaGRID](https://github.com/hukenovs/hagrid)
- Download mirror used for deterministic sampling: [HaGRID Gesture Recognition Subset](https://huggingface.co/datasets/schwein69/hagrid-subset)
- Upstream license: the HaGRID variant of Creative Commons Attribution-ShareAlike 4.0 International
- Classes: `fist`, `palm`, `one`, `dislike`, `like`, `peace`, `ok`, and `no_gesture`

No source image pixels are distributed with this repository or the website. The generated landmark model retains the dataset attribution and license metadata.

## Training result

- Requested training images: 384
- Detected training hands: 351
- Requested independent test images: 144
- Detected test hands: 139
- Correct test predictions: 123
- Top-1 accuracy on detected test hands: 88.49%

The measurement applies only to the selected HaGRID subset. It is not evidence of Japanese Sign Language recognition accuracy.

## Reproduction

Run the following command from the repository root:

```sh
node tools/train-handshape-model.mjs
```

The script downloads the deterministic sample into the system temporary directory, extracts 21 MediaPipe hand landmarks, normalizes the resulting 63-dimensional vectors, evaluates the classifier on the separate test split, and writes `handshape/hagrid-landmark-model.json`.
