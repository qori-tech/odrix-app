/** Keep a temporary file alive while a system picker/viewer is acquiring it. */
export function createClinicalFileLease(dispose:()=>void, options:{now?:()=>number;schedule?:(callback:()=>void,delay:number)=>unknown;graceMs?:number}={}) {
  const now=options.now??Date.now;const schedule=options.schedule??setTimeout;const grace=options.graceMs??60_000;
  let holds=0,until=0,pending=false,released=false,timerScheduled=false;
  const release=()=>{
    if(released)return;pending=true;if(holds)return;
    const delay=until-now();if(delay>0){if(!timerScheduled){timerScheduled=true;schedule(()=>{timerScheduled=false;release();},delay+10);}return;}
    released=true;dispose();
  };
  return {release,hold:()=>{if(released)throw{code:'clinical_file_missing'};holds++;let active=true;return()=>{if(!active)return;active=false;holds--;until=now()+grace;if(pending)release();};}};
}
