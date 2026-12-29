(() => {
  let owner=false, busy=0, failure='', retry;
  const dialog=document.createElement('dialog');
  dialog.className='owner-dialog';
  dialog.innerHTML=`<form><h2>Study sign-in</h2>
    <p>Use your owner key for Daymark and Algo Atlas. Signing in imports this browser’s older records when you open each page. Existing database records take priority.</p>
    <label>Owner key<input type="password" required autocomplete="current-password"></label>
    <div role="alert"></div><div class="owner-actions"><button type="button">Cancel</button><button type="submit">Sign in</button></div></form>
    <section hidden><h2>Study account</h2><p>Signed in as owner on both pages.</p><div class="owner-actions"><button type="button">Close</button><button type="button">Sign out</button></div></section>`;
  document.body.append(dialog);
  dialog.setAttribute('aria-label','Study account');
  const form=dialog.querySelector('form'), account=dialog.querySelector('section');
  function open(){
    form.hidden=owner; account.hidden=!owner;
    if(!dialog.open)dialog.showModal();
  }
  function render(){
    const button=document.querySelector('study-account button');
    if(!button)return;
    button.textContent=busy?'Syncing…':failure?'Retry sync':owner?'Synced':'Sign in';
    button.title=failure||(owner?'Manage study sign-in':'Sign in to save and sync');
    button.dataset.state=failure?'error':owner?'owner':'guest';
    button.disabled=busy>0;
  }
  async function request(body){
    const response=await fetch('/api/study-records',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      signal:AbortSignal.timeout(30000)
    });
    if(response.status===401&&owner&&body.action!=='login')location.reload();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Could not sync. Try again.');
    return data;
  }
  async function task(work,again){
    busy++;render();
    try{const result=await work();failure='';return result}
    catch(e){failure=e.message;retry=again;throw e}
    finally{busy--;render()}
  }
  const channel='BroadcastChannel' in window?new BroadcastChannel('study-session'):null;
  if(channel)channel.onmessage=()=>location.reload();
  function reload(){channel?.postMessage(1);location.reload()}
  for(const panel of [account,form])panel.querySelector('button').onclick=()=>dialog.close();
  account.querySelector('button:last-child').onclick=async()=>{
    try{await request({action:'logout'});reload()}catch{account.querySelector('p').textContent='Sign-out failed. Try again.'}
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('[type=submit]');
    button.disabled=true;
    try{await request({action:'login',key:form.querySelector('input').value.trim()});reload()}
    catch(e){form.querySelector('[role=alert]').textContent=e.message;button.disabled=false}
  };
  customElements.define('study-account',class extends HTMLElement{
    connectedCallback(){
      this.innerHTML='<button type="button" aria-live="polite"></button>';
      this.firstChild.onclick=()=>failure?(retry?retry():location.reload()):open();
      render();
    }
  });
  const ready=task(async()=>{owner=(await request({action:'session'})).owner;return owner});
  ready.catch(()=>{});
  window.studyCloud={request,task,ready,open,get owner(){return owner},require(){
    if(owner)return true;
    open();return false;
  }};
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
})();
