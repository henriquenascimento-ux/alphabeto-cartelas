import React,{useLayoutEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import type {Palette,PrinterProfile} from '../types';
import {HomePaletteCard} from './HomePaletteCard';
import {attachStackInteraction,type StackController} from '../utils/stackInteraction';
import {STACK_HEIGHT,STACK_WIDTH,COMPACT_ORBIT,desktopOrbit,mobileOrbit,type OrbitGeometry} from '../utils/homeStack';
export function HomePaletteStack({palettes,activePrinter,printerOverrides,onOpenPaletteDetail,compositionScale}:{palettes:Palette[];activePrinter:PrinterProfile;printerOverrides:Record<string,string>;onOpenPaletteDetail:(id:string)=>void;compositionScale?:number}) {
  const root=useRef<HTMLDivElement>(null),scene=useRef<HTMLDivElement>(null),controller=useRef<StackController|null>(null);
  const [activeIndex,setActiveIndex]=useState(0),[layout,setLayout]=useState({width:STACK_WIDTH,height:STACK_HEIGHT,desktop:false});
  const geometry=useRef<OrbitGeometry>(COMPACT_ORBIT);
  const hasPalettes=palettes.length>0;
  const catalogKey=JSON.stringify(palettes.map(p=>p.id));
  useLayoutEffect(()=>{
    const element=scene.current;if(!element)return;
    setActiveIndex(0);const interaction=attachStackInteraction(element,Array.from(element.querySelectorAll<HTMLElement>('[data-stack-card]')),setActiveIndex,undefined,()=>geometry.current);controller.current=interaction;
    return()=>{interaction.destroy();controller.current=null;};
  },[catalogKey]);
  useLayoutEffect(()=>{
    const element=root.current;if(!element)return;
    const mobile=window.matchMedia('(max-width: 767px)'),desktop=window.matchMedia('(min-width: 768px)');
    const update=()=>{
      const search=element.closest('.home-view')?.querySelector('.home-search')?.getBoundingClientRect();
      const bounds=element.getBoundingClientRect(),width=Math.max(1,element.clientWidth),height=Math.max(1,element.clientHeight);
      const searchBottom=search?Math.max(0,search.bottom-bounds.top):0;
      geometry.current=desktop.matches?desktopOrbit(width,height,searchBottom):mobileOrbit(width,height,mobile.matches?.72:.5,searchBottom);
      setLayout({width,height,desktop:desktop.matches});
      controller.current?.refresh();
    };
    update();const observer=new ResizeObserver(update);observer.observe(element);window.addEventListener('resize',update);window.visualViewport?.addEventListener('resize',update);mobile.addEventListener('change',update);desktop.addEventListener('change',update);
    return()=>{observer.disconnect();window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);mobile.removeEventListener('change',update);desktop.removeEventListener('change',update);};
  },[hasPalettes,compositionScale]);
  const active=Math.min(activeIndex,Math.max(0,palettes.length-1));
  if(!palettes.length)return <p className="p-8 text-center text-zinc-400 text-xs">Nenhuma cartela disponível.</p>;
  return <div ref={root} id="home-palette-stack" className={`home-stack ${layout.desktop?'is-orbit-desktop':'is-orbit-compact'}`} role="region" aria-roledescription="carrossel" aria-label="Cartelas de cores" style={{'--stack-scale':1,'--stack-width':`${layout.width}px`,'--stack-height':`${layout.height}px`,'--orbit-anchor':`${layout.width/2+geometry.current.anchorX}px`,'--orbit-anchor-y':`${layout.height/2+geometry.current.anchorY}px`,'--orbit-card-width':`${geometry.current.cardScale*335}px`} as React.CSSProperties}>
    <div className="home-stack-viewport">
      <div ref={scene} className="home-stack-scene" aria-label="Arraste para alternar as cartelas">
        {palettes.map((palette,index)=><HomePaletteCard key={palette.id} palette={palette} index={index} active={index===active} activePrinter={activePrinter} printerOverrides={printerOverrides} onOpen={()=>{if(index===active){if(controller.current?.canOpen())onOpenPaletteDetail(palette.id);}else if(controller.current?.canSelect())controller.current.select(index);}}/>)}
      </div>
      <button type="button" id="carousel-float-prev-btn" className="home-stack-arrow is-prev" style={{background:'transparent'}} disabled={palettes.length<2} onClick={()=>controller.current?.navigate(-1)} aria-label="Cartela anterior"><ChevronLeft/></button>
      <button type="button" id="carousel-float-next-btn" className="home-stack-arrow is-next" style={{background:'transparent'}} disabled={palettes.length<2} onClick={()=>controller.current?.navigate(1)} aria-label="Próxima cartela"><ChevronRight/></button>
    </div>
    <p className="sr-only" aria-live="polite" aria-atomic="true">Cartela {active+1} de {palettes.length}</p>
  </div>;
}
