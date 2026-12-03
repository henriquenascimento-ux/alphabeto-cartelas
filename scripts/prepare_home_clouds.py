"""Preserve native PSD layer pixels; export smaller lossless PNGs for the browser."""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/assets/home-scene'
ORIGINALS = ROOT / 'asset-sources/home-clouds'
WEB = ASSETS / 'clouds'
ORIGINALS.mkdir(parents=True, exist_ok=True)
WEB.mkdir(parents=True, exist_ok=True)
staging = Path(sys.argv[1])
source = json.loads((staging / 'layers.json').read_text())
layers = {layer['id']: layer for layer in source['layers']}

for number, layer in layers.items():
    image = Image.frombytes('RGBA', (layer['width'], layer['height']), (staging / f'cloud-{number}.rgba').read_bytes())
    filename = f'cloud-{number:02d}.png'
    image.save(ORIGINALS / filename)
    # Double the displayed native-scene size for crisp texture on dense screens.
    web_size = tuple(round(size * .2) for size in image.size)
    web = image.resize(web_size, Image.Resampling.LANCZOS)
    web.save(WEB / filename, optimize=True)
    layer.update({'file': filename, 'webWidth': web.width, 'webHeight': web.height,
                  'webRgbaSha256': hashlib.sha256(web.tobytes()).hexdigest()})

# The supplied sketch is a placement guide, never the background artwork.
# Each original layer is displayed at 10%, without changing its aspect ratio.
# Repeated instances reproduce the clouds visible in that sketch.
placements = [
    (1, 490, 26, 160), (2, 1604, 45, 152), (3, 1098, 38, 144),
    (4, 1285, 108, 128), (5, 1308, 230, 104), (6, 1054, 190, 120),
    (7, 740, 261, 112), (3, 1406, 239, 136), (5, 545, 304, 96),
]
clouds = []
for index, (number, left, top, duration) in enumerate(placements, 1):
    layer = layers[number]
    clouds.append({'id': f'cloud-{index:02d}', 'sourceLayer': number,
                   'asset': f"clouds/{layer['file']}", 'width': layer['width'] * .1,
                   'height': layer['height'] * .1, 'left': left, 'top': top, 'duration': duration})

manifest = json.loads((ASSETS / 'manifest.json').read_text())
manifest.pop('cloudSheetWidth', None)
manifest.pop('cloudSheetHeight', None)
manifest.pop('excluded', None)
manifest.update({'cloudSource': source, 'clouds': clouds})
serialized = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
(ASSETS / 'manifest.json').write_text(serialized)
(ROOT / 'ui/src/data/homeScene.json').write_text(serialized)
(ORIGINALS / 'source.json').write_text(json.dumps(source, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({'originalLayers': len(layers), 'animatedInstances': len(clouds),
                  'browserBytes': sum(path.stat().st_size for path in WEB.glob('*.png'))}))
