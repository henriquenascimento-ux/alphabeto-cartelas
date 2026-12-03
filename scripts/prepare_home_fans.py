#!/usr/bin/env python3
"""Extract stationary fan structures and a separately rotating rotor.

No drawing, generation, color adjustment, or resolution reduction is used.
All native-canvas layer RGB values are original source pixels. A nearest-source
copy is used only where an overlaid stationary grille hid the underlying blade
or cavity. Run with Pillow, numpy and scipy.
"""
from pathlib import Path
import json, math, hashlib
import numpy as np
from PIL import Image
from scipy.ndimage import (map_coordinates, gaussian_filter, minimum_filter1d,
    maximum_filter1d, distance_transform_edt, binary_erosion)
from scipy.spatial import cKDTree

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/assets/home-scene/fans'
UPLOAD=ROOT/'public/assets/home-scene/source'
SPECS={
 'left':dict(source='fan-left.png',hub=[84.5,86.5],
   ellipse=[78.19447147*.86,87.13446033*.86,34.34962781],
   placement=[9.03268565,539.952635,.371396398,.372175657]),
 'right':dict(source='fan-right.png',hub=[94,90.5],
   ellipse=[92.07553166*.86,87.04857994*.86,-34.72494578],
   placement=[269.480977,534.054393,.371562712,.371665697])
}


def sstep(lo,hi,x):
 t=np.clip((x-lo)/(hi-lo),0,1)
 return t*t*(3-2*t)

def save_rgba(path,rgb,alpha):
 ar=np.concatenate([rgb.astype('uint8'),np.round(np.clip(alpha,0,1)*255).astype('uint8')[:,:,None]],-1)
 source_info=Image.open(UPLOAD/SPECS[path.name.split('-')[0]]['source']).info
 options={key:source_info[key] for key in ('icc_profile','dpi') if key in source_info}
 Image.fromarray(ar,'RGBA').save(path,**options)
 return ar

def prepare(name,spec):
 src=np.array(Image.open(UPLOAD/spec['source']).convert('RGBA'));rgb=src[:,:,:3];alpha=src[:,:,3]/255
 h,w=alpha.shape;cx,cy=spec['hub'];rx,ry,phi=spec['ellipse'];phi=np.deg2rad(phi)
 Y,X=np.indices((h,w)); dx=X-cx;dy=Y-cy
 u=(np.cos(phi)*dx+np.sin(phi)*dy)/rx;v=(-np.sin(phi)*dx+np.cos(phi)*dy)/ry
 r=np.sqrt(u*u+v*v);theta=np.mod(np.arctan2(v,u),2*np.pi)
 NR=256;NT=1440
 PR,PT=np.meshgrid(np.linspace(0,1.12,NR),np.arange(NT)/NT*2*np.pi,indexing='ij')
 xx=cx+np.cos(phi)*rx*PR*np.cos(PT)-np.sin(phi)*ry*PR*np.sin(PT)
 yy=cy+np.sin(phi)*rx*PR*np.cos(PT)+np.cos(phi)*ry*PR*np.sin(PT)
 lum=rgb@np.array([.2126,.7152,.0722])
 polar=map_coordinates(lum,[yy,xx],order=1,mode='nearest')
 # A radial low/high envelope identifies the existing wire texture. The method
 # does not paint circles or spokes. Pixels are retained from their source spot.
 sm=gaussian_filter(polar,(.7,2.2),mode=('nearest','wrap'))
 radial_window=13
 low=minimum_filter1d(sm,radial_window,axis=0,mode='nearest')
 high=maximum_filter1d(sm,radial_window,axis=0,mode='nearest')
 contrast=(sm-low)/np.maximum(high-low,8)
 wire_p=sstep(.42,.84,contrast)
 # Slow radial/angle smoothing reads silhouettes under the wire without
 # assuming a blade count, angular spacing, or a newly drawn blade shape.
 body=gaussian_filter(polar,(7,8),mode=('nearest','wrap'))
 lo=np.percentile(body,20,axis=1)[:,None];hi=np.percentile(body,77,axis=1)[:,None]
 blade_p=1-sstep(.39,.57,(body-lo)/np.maximum(hi-lo,10))
 blade_p=gaussian_filter(blade_p,(1.0,1.2),mode=('nearest','wrap'))
 # Explicit mapping avoids a radial wrap on the outer edge.
 def cart(p):
  pad=np.concatenate([p,p[:,:1]],axis=1)
  return map_coordinates(pad,[np.clip(r/1.12*(NR-1),0,NR-1),theta/(2*np.pi)*NT],order=1,mode='nearest')
 blade=cart(blade_p)
 wire=cart(wire_p)
 # Keep the original hub and rim pixels wholly fixed, including the hub's
 # slight asymmetry. The hub is an original-pixel matte, not a redrawn disk.
 hub_r=np.sqrt(((X-cx)/23.4)**2+((Y-cy)/23.3)**2) if name=='left' else np.sqrt(((X-cx)/23.7)**2+((Y-cy)/23.6)**2)
 fixed_hub=1-sstep(.97,1.045,hub_r)
 fixed_rim=sstep(.945,1.005,r)
 # All identifiable original radial supports remain in the fixed layer.
 # Coordinates only define alpha around supports already present in source.
 support_paths={
  'left':[[[84,86],[84,17]],[[84,87],[19,58]],[[85,88],[147,104]],[[85,89],[122,145]],[[85,88],[81,162]],[[85,88],[61,142]]],
  'right':[[[94,90],[94,15]],[[94,90],[36,34]],[[94,90],[16,67]],[[94,90],[173,102]],[[94,91],[139,157]],[[94,91],[94,168]],[[94,90],[35,143]]]
 }
 support=np.zeros((h,w),float)
 for (x0,y0),(x1,y1) in support_paths[name]:
  vx=x1-x0;vy=y1-y0; t=np.clip(((X-x0)*vx+(Y-y0)*vy)/(vx*vx+vy*vy),0,1)
  dist=np.hypot(X-(x0+t*vx),Y-(y0+t*vy))
  # Narrow matte: retains the pixel position; it adds no support pixels.
  support=np.maximum(support,1-sstep(1.1,2.3,dist))
 fixed=np.maximum.reduce([wire,support,fixed_hub,fixed_rim])
 fixed=np.where(r<.28,1,fixed)
 fixed=np.where(r>1.005,1,fixed)
 fixed_alpha=alpha*fixed
 interior=(1-sstep(.99,1.005,r))
 # Donor selection is strict enough to exclude bright wire highlights. It
 # reuses whole RGB triplets. Nothing is recolored or invented.
 nongrille=(wire<.20)&(support<.08)&(hub_r>1.03)&(r<.98)&(alpha>.99)
 rotor_valid=nongrille&(blade>.94)&(lum<55)
 cavity_valid=nongrille&(blade<.05)&(lum<95)&(lum>38)
 if rotor_valid.sum()<20 or cavity_valid.sum()<20:raise RuntimeError('Insufficient original donor pixels')
 def polar_donor(valid):
  vy,vx=np.where(valid)
  features=np.stack([r[vy,vx]*1200,np.cos(theta[vy,vx])*8,np.sin(theta[vy,vx])*8],axis=1)
  tree=cKDTree(features)
  queries=np.stack([r.flatten()*1200,np.cos(theta.flatten())*8,np.sin(theta.flatten())*8],axis=1)
  _,nn=tree.query(queries)
  return rgb[vy[nn],vx[nn]].reshape(h,w,3)
 rotor_rgb=polar_donor(rotor_valid)
 cavity_rgb=polar_donor(cavity_valid)
 # Keep undisturbed pixels where they already are genuine original cavity or
 # blade pixels. Only the occluded regions use nearest donor values.
 rotor_rgb[rotor_valid]=rgb[rotor_valid]
 cavity_rgb[cavity_valid]=rgb[cavity_valid]
 # Rotor runs under the fixed hub/rim so its root/tips cannot reveal cut edges.
 rotor_alpha=alpha*blade*interior*(sstep(.20,.27,r))
 cavity_alpha=alpha*interior
 # Prefer actual medium-dark inter-blade gaps for visibility, without recoloring.
 fixed_q=np.round(fixed*255)/255; blade_q=np.round(blade*255)/255
 gap=(fixed_q<.10)&(blade_q<.05)&(r>.36)&(r<.94)&(src[:,:,3]>254)
 gap_valid=gap&(lum>=65)&(lum<=105)
 if gap_valid.sum()<20: raise RuntimeError('Insufficient original cavity gap donors')
 alternate=polar_donor(gap_valid)
 preserve=(r>.945)|(np.hypot((X-cx)/23.9,(Y-cy)/23.9)<1.05)|(fixed_q>.995)
 alternate[preserve]=cavity_rgb[preserve]
 cavity_rgb=alternate
 cavity=save_rgba(OUT/f'{name}-cavity.png',cavity_rgb,cavity_alpha)
 rotor=save_rgba(OUT/f'{name}-rotor.png',rotor_rgb,rotor_alpha)
 # The flattened art shades wires together with its original blades. Keeping
 # those shadows would leave stationary blade silhouettes. Recover a neutral
 # fixed grille using only already-visible original wire RGB from the SAME
 # fan, matched by normalized radius and wire phase. Geometry/alpha is never
 # changed by this step. Hub, rim and radial supports retain original RGB.
 valid_wire=(blade<.05)&(wire>.8)&(support<.08)&(hub_r>1.07)&(r<.95)&(r>.31)&(alpha>.99)
 vy,vx=np.where(valid_wire)
 features=np.stack([r[vy,vx]*2500,wire[vy,vx]*12,np.cos(theta[vy,vx])*3,np.sin(theta[vy,vx])*3],axis=1)
 tree=cKDTree(features)
 needs=(blade>.13)&(wire>.01)&(support<.6)&(hub_r>1.05)&(r<.945)&(r>.30)
 ny,nx=np.where(needs)
 qs=np.stack([r[ny,nx]*2500,wire[ny,nx]*12,np.cos(theta[ny,nx])*3,np.sin(theta[ny,nx])*3],axis=1)
 _,nn=tree.query(qs)
 grille_rgb=rgb.copy();grille_rgb[ny,nx]=rgb[vy[nn],vx[nn]]
 fixed_layer=save_rgba(OUT/f'{name}-fixed.png',grille_rgb,fixed_alpha)
 layers=(cavity,rotor,fixed_layer)
 spec['native_size']=[w,h]; spec['scene_hub']=[spec['placement'][0]+cx*spec['placement'][2],spec['placement'][1]+cy*spec['placement'][3]]
 spec['scene_size']=[w*spec['placement'][2],h*spec['placement'][3]]
 spec['source_rgb_preserved']=True
 spec['donor_pixels']={'rotor':int(rotor_valid.sum()),'cavity':int(cavity_valid.sum())}
 spec['layers']={'cavity':f'{name}-cavity.png','rotor':f'{name}-rotor.png','fixed':f'{name}-fixed.png'}
 spec['animation']={'duration_seconds':10,'timing':'linear','iterations':'infinite','degrees':360}
 return layers


if __name__ == '__main__':
 OUT.mkdir(parents=True, exist_ok=True)
 for name,spec in SPECS.items(): prepare(name,spec)
 meta={'fans':SPECS,'limitations':['Flattened blade/grille textures are separated approximately using masks and donors from the same original fan. Rim, hub, grille geometry and source RGB values remain fixed.']}
 serialized=json.dumps(meta,indent=2)+'\n'
 (OUT/'metadata.json').write_text(serialized)
 (ROOT/'ui/src/data/homeFans.json').write_text(serialized)
 print('Prepared original-pixel fan layers:',', '.join(SPECS))
