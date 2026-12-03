import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import fanManifest from '../data/homeFans.json';
import {
  HOME_SCENE_ASSETS, HOME_SCENE_HEIGHT, HOME_SCENE_WIDTH, HOME_MOBILE_SCENE,
  getCloudTracks, getHomeSceneLayout, getRotorFrame, type HomeSceneLayout,
} from '../utils/homeScene';
import './home-scene.css';

type Fan = (typeof fanManifest.fans)[keyof typeof fanManifest.fans];
const fans = Object.entries(fanManifest.fans);
const matrix = (values: number[]) => `matrix(${values.join(' ')})`;

function SceneFan({ id, fan }: { id: string; fan: Fan }) {
  const [width, height] = fan.native_size;
  const frame = getRotorFrame(fan.hub, fan.ellipse);
  return (
    <svg className="home-scene-fan" data-fan={id} viewBox={`0 0 ${width} ${height}`} focusable="false"
      style={{ left: fan.placement[0], top: fan.placement[1], width: fan.scene_size[0], height: fan.scene_size[1] }}>
      <image data-fan-layer="cavity" href={`${HOME_SCENE_ASSETS}fans/${fan.layers.cavity}`} width={width} height={height} />
      <g transform={matrix(frame.toImage)}>
        <g className="home-scene-fan-rotor" style={{ animationDelay: id === 'right' ? '-2.7s' : '0s' }}>
          <g transform={matrix(frame.toUnit)}>
            <image data-fan-layer="blades" href={`${HOME_SCENE_ASSETS}fans/${fan.layers.rotor}`} width={width} height={height} />
          </g>
        </g>
      </g>
      <image data-fan-layer="fixed" href={`${HOME_SCENE_ASSETS}fans/${fan.layers.fixed}`} width={width} height={height} />
    </svg>
  );
}

export function HomeScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<HomeSceneLayout | null>(null);
  const [paused, setPaused] = useState(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const mobile = window.matchMedia('(max-width: 767px)');
    const update = () => {
      const bounds = container.getBoundingClientRect();
      const next = getHomeSceneLayout(bounds.width, bounds.height, mobile.matches);
      setLayout(current => current?.scale === next?.scale && current?.x === next?.x && current?.y === next?.y
        && current?.visibleLeft === next?.visibleLeft && current?.visibleRight === next?.visibleRight
        && current?.skyOffset === next?.skyOffset && current?.mobile === next?.mobile ? current : next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    mobile.addEventListener('change', update);
    return () => { observer.disconnect(); mobile.removeEventListener('change', update); };
  }, []);

  useEffect(() => {
    const update = () => setPaused(document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const plane = layout || getHomeSceneLayout(HOME_SCENE_WIDTH, HOME_SCENE_HEIGHT, false)!;
  const mobileFrame = {
    left: 0, top: HOME_MOBILE_SCENE.top,
    width: HOME_MOBILE_SCENE.sceneWidth, height: HOME_MOBILE_SCENE.sceneHeight,
  };
  const mobileVersion = HOME_MOBILE_SCENE.sha256.slice(0, 8);
  const skyStyle: React.CSSProperties | undefined = plane.mobile ? {
    ...mobileFrame,
    maskImage: `url("${HOME_SCENE_ASSETS}${HOME_MOBILE_SCENE.skyMask}?v=${mobileVersion}")`,
    WebkitMaskImage: `url("${HOME_SCENE_ASSETS}${HOME_MOBILE_SCENE.skyMask}?v=${mobileVersion}")`,
  } : undefined;
  return (
    <div id="home-scene" ref={containerRef} className="home-scene" aria-hidden={true} data-paused={paused}>
      <div className="home-scene-plane" style={{
        width: HOME_SCENE_WIDTH, height: HOME_SCENE_HEIGHT,
        visibility: layout ? 'visible' : 'hidden',
        transform: `translate3d(${plane.x}px, ${plane.y}px, 0) scale(${plane.scale})`,
      }}>
        <div className="home-scene-mobile-factory" style={{ ...mobileFrame,
          backgroundImage: `url("${HOME_SCENE_ASSETS}${HOME_MOBILE_SCENE.asset}?v=${mobileVersion}")`,
        }} />
        <div className="home-scene-sky" style={skyStyle}>
          {getCloudTracks(plane).map(cloud => (
              <div key={cloud.id} className="home-scene-cloud" data-cloud={cloud.id} data-cloud-lane={cloud.lane} style={{
                top: cloud.top, width: cloud.width, height: cloud.height,
                '--cloud-from-x': `${cloud.from}px`, '--cloud-middle-x': `${cloud.middle}px`, '--cloud-to-x': `${cloud.to}px`,
                '--cloud-rest-x': `${cloud.from + (cloud.to - cloud.from) * cloud.phase}px`,
                animationDuration: `${cloud.duration}s`, animationDelay: `${-cloud.duration * cloud.phase}s`,
              } as React.CSSProperties}>
                <img className="home-scene-cloud-art" src={`${HOME_SCENE_ASSETS}${cloud.asset}`} alt="" draggable={false} decoding="async"
                  style={{ animationDuration: `${cloud.driftDuration}s`, animationDelay: `${cloud.driftDelay}s` }} />
              </div>
          ))}
        </div>
        {fans.map(([id, fan]) => <SceneFan key={id} id={id} fan={fan} />)}
      </div>
    </div>
  );
}
