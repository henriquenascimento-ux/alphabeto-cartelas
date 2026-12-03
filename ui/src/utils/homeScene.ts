import manifest from '../data/homeScene.json';

export const HOME_SCENE_WIDTH = manifest.width;
export const HOME_SCENE_HEIGHT = manifest.height;
export const HOME_SCENE_ASSETS = '/assets/home-scene/';
export const HOME_MOBILE_SCENE = {
  ...manifest.mobile,
  sceneHeight: manifest.mobile.height * manifest.mobile.sceneWidth / manifest.mobile.width,
  top: manifest.mobile.sceneBottom - manifest.mobile.height * manifest.mobile.sceneWidth / manifest.mobile.width,
};
export interface HomeSceneLayout {
  scale: number;
  x: number;
  y: number;
  visibleLeft: number;
  visibleRight: number;
  skyOffset: number;
  mobile: boolean;
}

/** Mobile frames the left 836 source pixels and the floor at source y=1063.
 * Desktop keeps the left facade anchored when the window aspect ratio changes.
 */
export function getHomeSceneLayout(width: number, height: number, mobile: boolean): HomeSceneLayout | null {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) return null;
  if (mobile) {
    const scale = Math.max(width / HOME_MOBILE_SCENE.sceneWidth, height / HOME_MOBILE_SCENE.sceneHeight);
    const y = height - HOME_MOBILE_SCENE.sceneBottom * scale;
    return { scale, x: 0, y, visibleLeft: 0, visibleRight: width / scale, skyOffset: Math.max(0, y / scale), mobile: true };
  }
  const scale = Math.max(width / HOME_SCENE_WIDTH, height / HOME_SCENE_HEIGHT);
  const x = 0;
  const y = (height - HOME_SCENE_HEIGHT * scale) * 0.5;
  return { scale, x, y, visibleLeft: -x / scale, visibleRight: (width - x) / scale, skyOffset: 0, mobile: false };
}

export const HOME_CLOUDS = manifest.clouds;

const cloudColumns = [
  { index: 0, top: 26, row: 0 },
  { index: 8, top: 304, row: 2 },
  { index: 6, top: 240, row: 1 },
  { index: 2, top: 38, row: 0 },
  { index: 5, top: 245, row: 2 },
  { index: 3, top: 175, row: 1 },
  { index: 1, top: 45, row: 0 },
  { index: 4, top: 310, row: 2 },
  { index: 7, top: 225, row: 1 },
];

/** One cloud per alternating column, with their centers locked to a shared flow.
 * Individual breeze offsets remain bounded so different rows never stack again.
 */
export function getCloudTracks(layout: HomeSceneLayout) {
  const visibleWidth = layout.visibleRight - layout.visibleLeft;
  const widest = Math.max(...HOME_CLOUDS.map(cloud => cloud.width));
  const period = Math.max(visibleWidth + widest + 32, cloudColumns.length * 150);
  const from = layout.visibleRight + 16, to = from - period;
  const firstCenter = layout.visibleLeft + visibleWidth * .325;
  return cloudColumns.map((column, order) => {
    const cloud = HOME_CLOUDS[column.index];
    const left = firstCenter + order * period / cloudColumns.length - cloud.width / 2;
    const phase = (((from - left) / period) % 1 + 1) % 1;
    return { ...cloud, lane: column.row, top: column.top * (1 + layout.skyOffset / 450), duration: 160,
      driftDuration: cloud.duration, driftDelay: -column.index * 11,
      from, middle: (from + to) / 2, to, phase };
  });
}

/** SVG affine sandwich: unit rotor → original fan perspective, and its inverse. */
export function getRotorFrame(hub: readonly number[], ellipse: readonly number[]) {
  const [cx, cy] = hub;
  const [rx, ry, degrees] = ellipse;
  const angle = degrees * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const a = cos / rx, b = -sin / ry, c = sin / rx, d = cos / ry;
  return {
    toImage: [cos * rx, sin * rx, -sin * ry, cos * ry, cx, cy],
    toUnit: [a, b, c, d, -(a * cx + c * cy), -(b * cx + d * cy)],
  };
}
