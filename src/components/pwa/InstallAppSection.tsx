import * as React from "react";
import { CheckCircle2, CirclePlus, Download, Share2, Smartphone } from "lucide-react";
import { useStoreConfig, useStoreLogo } from "@/providers/StoreProvider";
interface Prompt extends Event{prompt():Promise<void>;userChoice:Promise<{outcome:string}>}
const isStandalone=()=>typeof window!=="undefined"&&(matchMedia("(display-mode: standalone)").matches||("standalone" in navigator&&(navigator as Navigator&{standalone?:boolean}).standalone));
export function InstallAppSection(){
 const{name}=useStoreConfig(),logo=useStoreLogo();
 const[prompt,setPrompt]=React.useState<Prompt|null>(null),[installed,setInstalled]=React.useState(false),[help,setHelp]=React.useState(false),[ios,setIos]=React.useState(false);
 React.useEffect(()=>{setInstalled(Boolean(isStandalone()));setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
  const ready=(e:Event)=>{e.preventDefault();setPrompt(e as Prompt)},done=()=>{setInstalled(true);setPrompt(null)};
  addEventListener("beforeinstallprompt",ready);addEventListener("appinstalled",done);
  return()=>{removeEventListener("beforeinstallprompt",ready);removeEventListener("appinstalled",done)}},[]);
 const install=async()=>{if(!prompt)return setHelp(true);await prompt.prompt();if((await prompt.userChoice).outcome==="accepted")setInstalled(true);setPrompt(null)};
 return <section className="mt-6">
  <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">Mobile app</h2>
  <div className="overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-card shadow-[var(--shadow-card)]">
   <div className="flex items-start gap-4 p-5"><div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-background shadow-sm ring-1 ring-border"><img src={logo} alt="" className="size-11 object-contain"/></div>
    <div><div className="flex items-center gap-2"><h3 className="font-extrabold">Install {name}</h3><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">Free</span></div><p className="mt-1 text-sm leading-5 text-muted-foreground">Add the store to your home screen for faster access and an app-like experience.</p></div>
   </div>
   <div className="border-t border-border/70 bg-card/70 p-4">{installed?<div className="flex items-center gap-3 rounded-xl bg-emerald-500/10 px-4 py-3 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-5"/><div><p className="text-sm font-bold">{name} is installed</p><p className="text-xs">Open it from your home screen.</p></div></div>:<>
    <button type="button" onClick={install} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90">{ios?<Share2 className="size-4"/>:<Download className="size-4"/>}{ios?"How to add to Home Screen":"Install app"}</button>
    <p className="mt-2 text-center text-xs text-muted-foreground">Android, iPhone and iPad supported. No app store needed.</p></>}</div>
  </div>
  {help&&!installed&&<div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-3 sm:items-center"><button aria-label="Close" className="absolute inset-0" onClick={()=>setHelp(false)}/><div role="dialog" aria-modal="true" className="relative w-full max-w-md rounded-3xl bg-background p-5 shadow-2xl">
   <div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Smartphone className="size-6"/></div><div><h3 className="font-extrabold">Add {name} to Home Screen</h3><p className="text-xs text-muted-foreground">{ios?"Open this page in Safari":"Use your browser menu"}</p></div></div>
   <ol className="mt-5 space-y-3">{[[Share2,ios?"Tap Safari’s Share button.":"Open the browser menu."],[CirclePlus,"Choose “Add to Home Screen” or “Install app”."],[CheckCircle2,"Confirm by tapping Add or Install."]].map(([Icon,text],i)=><li key={String(text)} className="flex items-center gap-3 rounded-xl bg-muted/60 p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">{i+1}</span>{React.createElement(Icon as typeof Share2,{className:"size-5 shrink-0 text-primary"})}<span className="text-sm font-medium">{String(text)}</span></li>)}</ol>
   <button onClick={()=>setHelp(false)} className="mt-5 w-full rounded-xl border border-border px-4 py-3 text-sm font-bold hover:bg-accent">Got it</button>
  </div></div>}
 </section>
}