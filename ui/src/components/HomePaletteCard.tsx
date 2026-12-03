import React from 'react';
import {ArrowRight} from 'lucide-react';
import type {Palette,PrinterProfile} from '../types';
import {getItemHex,getItemName,getItemReference} from '../utils/colorUtils';
export function HomePaletteCard({palette,index,active,activePrinter,printerOverrides,onOpen}:{palette:Palette;index:number;active:boolean;activePrinter:PrinterProfile;printerOverrides:Record<string,string>;onOpen:()=>void}) {
  const subtitle=index===3?'TS300P · Tinta LB Printer':'Arquivo Illustrator · FABRIJET';
  return <button type="button" id={active?'carousel-card-center':undefined} data-stack-card={palette.id} className="home-stack-card" tabIndex={active?0:-1} aria-label={`${active?'Abrir':'Selecionar'} ${palette.title}, ${palette.items.length} cores`} onClick={onOpen}>
    <div className="space-y-1">
      <div className="flex items-center justify-between mb-1"><span className="home-stack-season inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-black/50 text-zinc-200">{palette.seasonLabel||(palette.season==='summer'?'VERÃO':'INVERNO')}</span><span className="home-stack-count text-[11px] font-medium text-zinc-400">{palette.items.length} cores</span></div>
      <h3 className="text-base font-bold text-zinc-100 truncate">{palette.title}</h3>
      <p className="text-[11px] text-zinc-400 truncate">{subtitle}</p>
    </div>
    <div className="my-2.5 grid grid-cols-7 gap-1.5 p-2 bg-zinc-800/50 rounded-xl border border-zinc-800/80">
      {palette.items.slice(0,14).map((item,colorIndex)=>{const key=`${palette.id}:${colorIndex}`,hex=getItemHex(item,activePrinter?.id,printerOverrides,key);return <div key={colorIndex} className="w-full aspect-square rounded-xs border border-black/10 shadow-2xs" style={{backgroundColor:hex}} title={`${getItemName(item)} (${getItemReference(item)}) - ${hex}`}/>;})}
    </div>
    <div className="pt-2 flex items-center justify-between border-t border-zinc-800/70 text-xs"><span className="text-[11px] font-semibold text-zinc-200 flex items-center gap-1">Ver cartela completa <ArrowRight className="w-3.5 h-3.5"/></span><span className="home-stack-label text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-black/60 text-zinc-200">{active?'Principal':'Cartela'}</span></div>
  </button>;
}
