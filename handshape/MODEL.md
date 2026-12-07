# HaGRID landmark classifier

The browser demo uses a k-nearest-neighbours classifier trained from hand landmarks extracted from public HaGRID images.

## Data and attribution

- Upstream dataset: [HaGRID](https://github.com/hukenovs/hagrid)
- Download mirror used for deterministic sampling: [HaGRID Gesture Recognition Subset](https://huggingface.co/datasets/schwein69/hagrid-subset)
- Upstream license: the HaGRID variant of Creative Commons Attribution-ShareAlike 4.0 International
- Classes: `fist`, `palm`, `one`, `dislike`, `like`, `peace`, `ok`, and `no_gesture`

No HaGRID image pixels are distributed with this repository or the website. The generated landmark model retains the dataset attribution and license metadata.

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


## Japanese fingerspelling practice

The five unchanged photographs in `photos/` are by Nesnad. The page links to each original on Wikimedia Commons. The photographs and the reference coordinates derived from them are available under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

MediaPipe Hand Landmarker 1.3.0 in IMAGE mode extracted one 21-point example for each vowel. The reference file stores x and y in units of image width. Each detected hand is classified separately. The classifier compares palm-length-normalized joints with each example and its mirror image. It rejects distant or ambiguous matches. The displayed score combines normalized distance to the closest example with its separation from the runner-up. Scores are averaged over matching votes in a five-frame history. These similarity scores are uncalibrated. The HaGRID validation score above applies only to the separate gesture mode. Accuracy on new fingerspellers has not been measured.
