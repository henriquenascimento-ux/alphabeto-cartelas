import {stackOffset,stackCardPose,stackTransform,stepStackSpring,wrapStackIndex,type OrbitGeometry,COMPACT_ORBIT} from './homeStack';
interface Environment { window:Pick<Window,'requestAnimationFrame'|'cancelAnimationFrame'|'matchMedia'>; document:Pick<Document,'hidden'|'activeElement'|'addEventListener'|'removeEventListener'>; now:()=>number }
export interface StackController { navigate:(direction:number)=>void; select:(index:number)=>void; canOpen:()=>boolean; canSelect:()=>boolean; refresh:()=>void; destroy:()=>void }
/** Pointer, keyboard and spring ownership stays outside React's render loop. */
export function attachStackInteraction(root:HTMLElement,cards:HTMLElement[],onSelect:(index:number)=>void,environment:Environment={window,document,now:()=>performance.now()},getGeometry:()=>OrbitGeometry=()=>COMPACT_ORBIT):StackController {
  const env=environment,count=cards.length,media=env.window.matchMedia('(prefers-reduced-motion: reduce)');
  let state={position:0,velocity:0},target=0,direction=1,frame:number|undefined,lastTime=0,stopped=false,suppressUntil=0,pendingFocus=false,wheelTotal=0,lastWheel=-Infinity;
  let drag:{id:number;x:number;y:number;position:number;step:number;horizontal:boolean;axis:'x'|'y';touch:boolean;lastX:number;lastTime:number;speed:number}|undefined;
  const moving=()=>Math.abs(state.position-target)>.001||Math.abs(state.velocity)>.01;
  const render=()=>{
    root.dataset.moving=String(Boolean(drag?.horizontal||moving()));
    cards.forEach((card,index)=>{
      const offset=stackOffset(index,state.position,count),pose=stackCardPose(index,state.position,count,direction,getGeometry());
      card.style.transform=stackTransform(pose);card.style.opacity=String(pose.opacity);card.style.filter=pose.blur===0?'none':`blur(${pose.blur}px)`;
      card.style.visibility=pose.opacity>.001?'visible':'hidden';card.setAttribute('aria-hidden',String(pose.opacity<=.001));
      card.style.willChange=pose.opacity>.001&&(drag?.horizontal||moving())?'transform, opacity, filter':'auto';
      card.style.zIndex=String(Math.round(1000-Math.abs(offset)*100+pose.z));
    });
  };
  const release=()=>{const prior=drag;drag=undefined;if(prior){try{if(root.hasPointerCapture(prior.id))root.releasePointerCapture(prior.id);}catch{}}root.dataset.dragging='false';};
  const settle=()=>{state={position:target,velocity:0};release();if(frame!==undefined)env.window.cancelAnimationFrame(frame);frame=undefined;lastTime=0;render();if(pendingFocus&&env.document.activeElement===root){const card=cards[wrapStackIndex(target,count)];card?.setAttribute('aria-hidden','false');card?.focus({preventScroll:true});}pendingFocus=false;};
  const tick=(time:number)=>{
    frame=undefined;if(stopped||env.document.hidden)return;
    state=stepStackSpring(state,target,lastTime?(time-lastTime)/1000:1/60);lastTime=time;render();
    if(moving())frame=env.window.requestAnimationFrame(tick);else settle();
  };
  const animate=()=>{if(media.matches||env.document.hidden){settle();return;}if(frame===undefined){lastTime=0;frame=env.window.requestAnimationFrame(tick);}};
  const choose=(next:number)=>{if(stopped||count<2)return;release();direction=Math.sign(next-state.position)||direction;target=next;const selected=wrapStackIndex(target,count);pendingFocus=cards.includes(env.document.activeElement as HTMLElement)||(pendingFocus&&env.document.activeElement===root);if(pendingFocus){root.tabIndex=-1;root.focus({preventScroll:true});}onSelect(selected);animate();};
  const navigate=(delta:number)=>choose(target+Math.sign(delta));
  const select=(index:number)=>{const current=wrapStackIndex(target,count),wanted=wrapStackIndex(index,count);let delta=wanted-current;if(delta>count/2)delta-=count;if(delta< -count/2)delta+=count;choose(target+delta);};
  const down=(event:PointerEvent)=>{
    if(stopped||count<2||!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0))return;
    if((event.target as HTMLElement)?.closest?.('.home-stack-arrow,.home-stack-markers'))return;
    const card=cards[wrapStackIndex(target,count)];
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,position:state.position,step:Math.max(90,(card?.getBoundingClientRect().width||200)*.72),horizontal:false,axis:'x',touch:event.pointerType!=='mouse',lastX:event.clientX,lastTime:env.now(),speed:0};
  };
  const move=(event:PointerEvent)=>{
    if(!drag||event.pointerId!==drag.id)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.horizontal){
      if(drag.touch&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){release();return;}
      if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
      drag.axis=!drag.touch&&Math.abs(dy)>Math.abs(dx)?'y':'x';
      if(drag.touch&&Math.abs(dx)<=Math.abs(dy)*1.1)return;
      drag.horizontal=true;drag.lastX=drag.axis==='x'?drag.x:drag.y;
      if(frame!==undefined)env.window.cancelAnimationFrame(frame);frame=undefined;
      try{root.setPointerCapture(drag.id);}catch{}root.dataset.dragging='true';
    }
    event.preventDefault();const now=env.now(),coordinate=drag.axis==='x'?event.clientX:event.clientY,delta=drag.axis==='x'?dx:dy;
    drag.speed=(drag.lastX-coordinate)/drag.step/Math.max(.016,(now-drag.lastTime)/1000);drag.lastX=coordinate;drag.lastTime=now;
    direction=Math.sign(-delta)||direction;state={position:drag.position-delta/drag.step,velocity:0};if(!media.matches)render();
  };
  const finish=(event:PointerEvent,cancelled=false)=>{
    if(!drag||drag.id!==event.pointerId)return;
    const moved=drag.horizontal;
    if(moved){suppressUntil=env.now()+400;const projection=env.now()-drag.lastTime<100?Math.max(-.45,Math.min(.45,drag.speed*.1)):0;const next=cancelled?Math.round(drag.position):Math.round(state.position+projection);release();choose(next);}
    else release();
  };
  const up=(event:PointerEvent)=>finish(event),cancel=(event:PointerEvent)=>finish(event,true);
  const captureLost=(event:PointerEvent)=>{if(event.target===root)finish(event,true);};
  const owner=root.closest?.('#home-palette-stack')||root;
  const focused=()=>owner===env.document.activeElement||Boolean(owner.contains?.(env.document.activeElement))||cards.includes(env.document.activeElement as HTMLElement);
  const key=(event:KeyboardEvent)=>{
    if(!focused()||event.altKey||event.ctrlKey||event.metaKey||(event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"]'))return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();navigate(event.key==='ArrowRight'||event.key==='ArrowDown'?1:-1);}
  };
  const wheel=(event:WheelEvent)=>{
    if(event.ctrlKey||event.metaKey||count<2)return;
    const card=(event.target as HTMLElement)?.closest?.('[data-stack-card]');
    if(!focused()&&(!card||card.getAttribute('aria-hidden')==='true'))return;
    const delta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY:event.deltaX;
    if(!delta)return;event.preventDefault();
    if(env.now()-lastWheel<300)return;
    wheelTotal+=delta*(event.deltaMode===1?16:event.deltaMode===2?300:1);
    if(Math.abs(wheelTotal)>=45){navigate(Math.sign(wheelTotal));wheelTotal=0;lastWheel=env.now();}
  };
  const hidden=()=>{if(env.document.hidden)settle();};const reduced=()=>{if(media.matches)settle();};
  root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move,{passive:false});root.addEventListener('pointerup',up);root.addEventListener('pointercancel',cancel);root.addEventListener('lostpointercapture',captureLost);
  root.addEventListener('wheel',wheel,{passive:false});env.document.addEventListener('keydown',key);env.document.addEventListener('visibilitychange',hidden);media.addEventListener('change',reduced);render();
  return {navigate,select,refresh:render,canSelect:()=>!stopped&&!drag?.horizontal&&env.now()>=suppressUntil,canOpen:()=>!stopped&&!drag?.horizontal&&!moving()&&env.now()>=suppressUntil,destroy(){stopped=true;release();if(frame!==undefined)env.window.cancelAnimationFrame(frame);root.removeEventListener('pointerdown',down);root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',up);root.removeEventListener('pointercancel',cancel);root.removeEventListener('lostpointercapture',captureLost);root.removeEventListener('wheel',wheel);env.document.removeEventListener('keydown',key);env.document.removeEventListener('visibilitychange',hidden);media.removeEventListener('change',reduced);}};
}
