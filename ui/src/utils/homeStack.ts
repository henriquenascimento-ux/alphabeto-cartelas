export const STACK_WIDTH = 600;
export const STACK_HEIGHT = 500;
export function wrapStackIndex(index: number, count: number): number { return count > 0 ? ((Math.round(index) % count) + count) % count : 0; }
export function stackOffset(index: number, position: number, count: number): number {
  if (count <= 1) return 0;
  return ((index - position + count / 2) % count + count) % count - count / 2;
}
export interface StackPose { x:number; y:number; z:number; rx:number; ry:number; rz:number; scale:number; opacity:number; blur:number }
export interface OrbitGeometry {
  radiusX:number; radiusY:number; angleStep:number; cardScale:number;
  shrink:number; visible:number; anchorX:number; anchorY:number;
}
/** Coordinates come from the two supplied composition drawings. The wheel
 * extends beyond the right edge; the selected card alone stays upright. */
export function mobileOrbit(width:number,height:number,centerY=.56,searchBottom=0):OrbitGeometry {
  const cardWidth=Math.min(width*.308,height*.32),halfHeight=cardWidth*.742/2;
  const x=width-32-cardWidth/2;
  const y=Math.max(halfHeight+18,Math.min(height-halfHeight-32,Math.max(height*centerY,searchBottom+halfHeight+18)));
  const density=height<500?3:2;
  const radiusY=Math.max(height*.20,cardWidth*.742*1.8);
  return {radiusX:Math.min(width*.4,radiusY*1.3),radiusY,angleStep:15,
    cardScale:cardWidth/335,shrink:.035/Math.pow(density,1.3),visible:6,
    anchorX:x-width/2,anchorY:y-height/2};
}
export function desktopOrbit(width:number,height:number,searchBottom=0):OrbitGeometry {
  const cardWidth=Math.min(300,Math.max(180,width*.18),height*.45,Math.max(80,(height-searchBottom-78)/.742));
  const visualWidth=cardWidth*.8,halfHeight=visualWidth*.742/2;
  const x=width-32-visualWidth/2;
  const y=Math.min(height-halfHeight-56,Math.max(height*.52,searchBottom+halfHeight+18));
  const radiusY=Math.max(height*.3675,visualWidth*.742*1.8);
  return {radiusX:Math.min(width*.244,radiusY*1.3),radiusY,angleStep:15,
    cardScale:cardWidth*.8/335,shrink:.035/Math.pow(2,1.3),visible:6,anchorX:x-width/2,anchorY:y-height/2};
}
export const COMPACT_ORBIT:OrbitGeometry=mobileOrbit(STACK_WIDTH,STACK_HEIGHT);
/** The front is the leftmost point of an ellipse whose center is offscreen right.
 * Every fractional offset follows the same path, regardless of travel direction. */
export function stackPose(offset:number,_direction:number,geometry:OrbitGeometry=COMPACT_ORBIT):StackPose {
  const distance=Math.abs(offset),degrees=offset*geometry.angleStep,angle=degrees*Math.PI/180;
  const recession=1-Math.cos(angle);
  // The first two neighbors stay opaque; the third starts a smooth fade
  // which reaches zero at the end of either side of the arc.
  const fadeStart=Math.min(2,geometry.visible/2);
  const fade=Math.max(0,Math.min(1,(distance-fadeStart)/Math.max(1,geometry.visible-fadeStart)));
  return {x:geometry.radiusX*recession+geometry.anchorX,y:geometry.radiusY*Math.sin(angle)+geometry.anchorY,
    z:recession?-64*recession:0,rx:-degrees*.04,ry:-Math.abs(degrees)*.05,rz:degrees?-degrees:0,
    scale:geometry.cardScale/(1+geometry.shrink*Math.pow(distance,1.3)),
    opacity:1-fade*fade*(3-2*fade),
    // 12px is full blur: neighbors 1 / 2 / 3 use 50% / 75% / 100%.
    blur:distance<=1?distance*6:Math.min(12,6+(distance-1)*3)};
}
/** Fade at the circular seam for small catalogs, where recycled cards would
 * otherwise jump from the upper layer to the lower layer while still visible. */
export function stackCardPose(index:number,position:number,count:number,direction:number,geometry:OrbitGeometry=COMPACT_ORBIT):StackPose {
  const offset=stackOffset(index,position,count),pose=stackPose(offset,direction,geometry);
  if(count>1&&count/2<geometry.visible+.7)pose.opacity*=Math.max(0,Math.min(1,(count/2-Math.abs(offset))/.35));
  return pose;
}
export function stackTransform(p:StackPose):string {
  return `translate(-50%, -50%) translate3d(${p.x}px, ${p.y}px, ${p.z}px) rotateX(${p.rx}deg) rotateY(${p.ry}deg) rotateZ(${p.rz}deg) scale(${p.scale})`;
}
export function fitStackScale(width:number,height:number,worldHeight=STACK_HEIGHT):number { return Math.max(.01,Math.min(1,Math.max(0,width)/STACK_WIDTH,Math.max(0,height)/worldHeight)); }
export interface SpringState { position:number; velocity:number }
export function stepStackSpring(state:SpringState,target:number,seconds:number):SpringState {
  const dt=Math.max(0,Math.min(seconds,.032));
  const velocity=state.velocity+((target-state.position)*190-state.velocity*28)*dt;
  return {position:state.position+velocity*dt,velocity};
}
