"""Offline masks only. Original PNGs remain byte-identical and supply all artwork."""
from pathlib import Path
import hashlib
import json
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/home-scene'
SOURCE = OUT / 'source'
OUT.mkdir(parents=True, exist_ok=True)

def alpha_mask(path, values):
    rgba = np.full((*values.shape, 4), 255, dtype=np.uint8)
    rgba[:, :, 3] = values
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True)

factory = np.array(Image.open(SOURCE / 'factory.png').convert('RGBA'))
r, g, b = [factory[:, :, i].astype(float) for i in range(3)]
blue = (b - r > 18) & (g - r > 8) & (b - g > 1) & (b > 100)
labels, _ = ndimage.label(blue)
# Three real sky pockets are enclosed by the electrical wires above the left roof.
# Explicit sky seeds include those pockets without admitting blue metal or windows.
sky_seeds = [(255, 70), (165, 73), (4, 88)]
sky_ids = np.unique(np.r_[labels[0, :], [labels[y, x] for x, y in sky_seeds]])
sky_ids = sky_ids[sky_ids > 0]
sky = np.isin(labels, sky_ids)
distance = ndimage.distance_transform_edt(sky)
sky_alpha = np.rint(np.clip(distance - 0.5, 0, 1) * 255).astype(np.uint8)
alpha_mask(OUT / 'sky-mask.png', sky_alpha)

manifest = json.loads((OUT / 'manifest.json').read_text())
manifest['sources']['factory.png'] = {
    'sha256': hashlib.sha256((SOURCE / 'factory.png').read_bytes()).hexdigest(),
    'width': int(factory.shape[1]), 'height': int(factory.shape[0]),
}
mobile_path = SOURCE / 'factory-mobile.png'
if mobile_path.exists():
    mobile = np.array(Image.open(mobile_path).convert('RGBA'))
    r, g, b = [mobile[:, :, i].astype(float) for i in range(3)]
    blue = (b - r > 18) & (g - r > 8) & (b - g > 1) & (b > 100)
    labels, _ = ndimage.label(blue)
    sky_ids = np.unique(labels[0, :])
    mobile_sky = np.isin(labels, sky_ids[sky_ids > 0])
    distance = ndimage.distance_transform_edt(mobile_sky)
    alpha_mask(OUT / 'mobile-sky-mask.png', np.rint(np.clip(distance - .5, 0, 1) * 255).astype(np.uint8))
    manifest['mobile'] = {
        'asset': 'source/factory-mobile.png', 'skyMask': 'mobile-sky-mask.png',
        'sha256': hashlib.sha256(mobile_path.read_bytes()).hexdigest(),
        'width': int(mobile.shape[1]), 'height': int(mobile.shape[0]),
        # Register the portrait artwork with the existing fan and cloud coordinates.
        'sceneWidth': 836, 'sceneBottom': 1063,
    }
serialized = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
(OUT / 'manifest.json').write_text(serialized)
(ROOT / 'ui/src/data/homeScene.json').write_text(serialized)

# Cloud assets and their manifest are exported separately from the supplied PSD.
# Run prepare-home-clouds.mjs to replace clouds; this script only refreshes occlusion.
print(json.dumps({'skyPixels': int(sky.sum())}))
