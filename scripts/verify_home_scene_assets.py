"""Offline checks for the supplied artwork and non-destructive layer masks."""
from pathlib import Path
import json
import hashlib
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/assets/home-scene'
manifest = json.loads((ASSETS / 'manifest.json').read_text())
metadata = json.loads((ASSETS / 'fans/metadata.json').read_text())
sky = np.array(Image.open(ASSETS / 'sky-mask.png').getchannel('A'))
for x, y in [(1024, 100), (800, 300), (1200, 400), (1000, 430), (255, 70), (165, 73), (4, 88)]:
    assert sky[y, x] == 255, ('Missing sky', x, y)
for x, y in [(200, 400), (100, 580), (1750, 350), (2000, 120), (1024, 500), (550, 430), (158, 70), (170, 70), (250, 70), (263, 70), (162, 98), (178, 108)]:
    assert sky[y, x] == 0, ('Foreground must occlude clouds', x, y)
originals = ROOT / 'asset-sources/home-clouds'
assert len(manifest['cloudSource']['layers']) == 7
for layer in manifest['cloudSource']['layers']:
    image = Image.open(originals / layer['file']).convert('RGBA')
    assert image.size == (layer['width'], layer['height'])
    assert hashlib.sha256(image.tobytes()).hexdigest() == layer['rgbaSha256'], 'Native PSD pixels must be preserved exactly'
    web = Image.open(ASSETS / 'clouds' / layer['file']).convert('RGBA')
    assert web.size == (layer['webWidth'], layer['webHeight'])
    assert hashlib.sha256(web.tobytes()).hexdigest() == layer['webRgbaSha256']
    assert web.getchannel('A').getextrema() == (0, 255), 'Original transparency must survive export'
    resized = image.resize(web.size, Image.Resampling.LANCZOS)
    assert np.array_equal(np.array(web), np.array(resized)), 'Only uniform resampling of original cloud art is allowed'
for cloud in manifest['clouds']:
    assert (ASSETS / cloud['asset']).is_file()
report = {'sky_occlusion_points': 19, 'native_psd_layers_exact': 7, 'animated_clouds': len(manifest['clouds']), 'fans': {}}
for name, spec in metadata['fans'].items():
    original = Image.open(ASSETS / 'source' / spec['source']).convert('RGBA')
    source = np.array(original)
    source_profile = original.info.get('icc_profile')
    rgb = source[:, :, :3].astype(np.uint32)
    colors = np.unique((rgb[:, :, 0] << 16) | (rgb[:, :, 1] << 8) | rgb[:, :, 2])
    for layer, file in spec['layers'].items():
        image = Image.open(ASSETS / 'fans' / file)
        values = np.array(image)
        assert values.shape == source.shape, (name, layer, 'native resolution')
        assert image.info.get('icc_profile') == source_profile, (name, layer, 'ICC profile')
        values = values[:, :, :3].astype(np.uint32)
        codes = (values[:, :, 0] << 16) | (values[:, :, 1] << 8) | values[:, :, 2]
        assert np.isin(codes, colors).all(), (name, layer, 'Only original source RGB is allowed')
    fixed = np.array(Image.open(ASSETS / 'fans' / spec['layers']['fixed']))
    y, x = np.indices(source.shape[:2]); cx, cy = spec['hub']; rx, ry, angle = spec['ellipse']
    angle = np.deg2rad(angle)
    radius = np.hypot((np.cos(angle)*(x-cx)+np.sin(angle)*(y-cy))/rx, (-np.sin(angle)*(x-cx)+np.cos(angle)*(y-cy))/ry)
    protected = (np.hypot(x-cx, y-cy) < 20) | (radius > 1.01)
    assert np.array_equal(fixed[protected], source[protected]), (name, 'Original hub and rim pixels must remain fixed')
    report['fans'][name] = {'original_rgb_only': True, 'source_icc_preserved': True, 'hub_and_rim_exact': True, 'native_size': original.size}
print(json.dumps(report, indent=2))
