"""Encode native-size article screenshots as lossless WebP previews."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "site"
SCREENSHOTS = ROOT / 'google-forms-profile/screenshots'
NAMES = (
    '01-resume-template', '02-spreadsheet-settings', '03-open-apps-script',
    '04-run-setup', '04b-created-trigger', '05-created-form',
    '06-form-submitted', '07-response-status', '08-generated-resume',
    '09-output-folder', '10-gmail-received',
)

if __name__ == '__main__':
    destination = SCREENSHOTS / 'previews'
    destination.mkdir(exist_ok=True)
    for name in NAMES:
        source = SCREENSHOTS / (name + '.png')
        if not source.exists():
            source = SCREENSHOTS / (name + '.jpg')
        with Image.open(source) as original:
            image = original.copy()
            if name == '10-gmail-received' and source.suffix == '.jpg':
                image = image.crop((0, 0, 710, 375))
            image.save(destination / (name + '.webp'), lossless=True, method=6)
