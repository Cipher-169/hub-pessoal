window.addEventListener("local-progress-queued",event=>{
  const detail=event.detail||{},card=document.querySelector(`[data-local-progress-card][data-anime-id="${Number(detail.animeId)}"]`);
  const note=card?.querySelector("[data-local-progress-note]");
  if(note)note.textContent="Salvo neste dispositivo · aguardando sincronização com AniList";
  if(navigator.onLine&&fbUser&&window.hubFB?.syncAniListProgress)window.hubFB.syncAniListProgress().catch(error=>console.warn("A fila de progresso será retomada automaticamente",error));
});
window.addEventListener("anilist-progress-sync-updated",event=>{
  const detail=event.detail||{},card=document.querySelector(`[data-local-progress-card][data-anime-id="${Number(detail.animeId)}"]`);
  const note=card?.querySelector("[data-local-progress-note]");
  if(note)note.textContent=detail.changed?`Progresso atualizado no AniList · ${detail.progress} episódio(s)`: `AniList já estava atualizado · ${detail.progress} episódio(s)`;
  const anime=byId(Number(detail.animeId));
  if(anime){anime.progress=Math.max(Number(anime.progress)||0,Number(detail.progress)||0);const remoteValue=card?.querySelector(".progress-source:first-child strong");if(remoteValue){const total=Number(anime.eps)||0;remoteValue.innerHTML=`${anime.progress}${total?` <small>/ ${total}</small>`:""}`;}if(window.hubFB?.saveAniListCache)window.hubFB.saveAniListCache(OWNER_ANILIST_USERNAME,animes).catch(error=>console.warn("Não foi possível atualizar o cache do progresso AniList",error));}
});

function formatSyncTime(value){
  if(!value)return "Ainda não sincronizado";
  const date=value instanceof Date?value:new Date(value);
  return Number.isNaN(date.getTime())?"Última sincronização desconhecida":`Última sincronização: ${date.toLocaleString("pt-BR")}`;
}
let imageCacheInProgress=false;
let automaticSyncPromise=null;
function setNetworkState(state,detail=""){
  const indicator=$("network-indicator");
  if(!indicator)return;
  const labels={online:"Online",offline:"Offline",syncing:"Sincronizando"};
  indicator.dataset.state=state;
  indicator.querySelector(".network-label").textContent=labels[state]||"Conexão";
  indicator.title=detail||({online:"Conexão disponível",offline:"Sem conexão com a internet",syncing:"Atualizando os dados para uso offline"}[state]||"");
  indicator.setAttribute("aria-label",`${labels[state]||"Conexão"}. ${indicator.title}`);
}
function refreshNetworkState(){
  if(!navigator.onLine)setNetworkState("offline");
  else if(imageCacheInProgress||loadingCatalog)setNetworkState("syncing");
  else setNetworkState("online");
}
function requestOfflineImageCache(items){
  if(!Array.isArray(items)||!items.length||!('serviceWorker' in navigator)||!navigator.onLine)return;
  const urls=[...new Set(items.flatMap(anime=>[anime.cover,anime.banner]).filter(url=>{
    if(typeof url!=="string"||!url.startsWith("https://"))return false;
    try{const host=new URL(url).hostname;return host==="anilist.co"||host.endsWith(".anilist.co");}catch(_){return false;}
  }))];
  if(!urls.length)return;
  navigator.serviceWorker.ready.then(reg=>{
    const worker=reg.active||navigator.serviceWorker.controller;
    worker?.postMessage({type:"CACHE_ANIME_IMAGES",urls});
  }).catch(error=>console.warn("Não foi possível preparar as imagens offline",error));
}

if("serviceWorker" in navigator){
  navigator.serviceWorker.addEventListener("message",event=>{
    const data=event.data||{};
    if(data.type==="ANIME_IMAGE_CACHE_STARTED"){
      imageCacheInProgress=true;refreshNetworkState();
      $("sync-status").textContent=`Preparando imagens offline: 0/${data.total}`;
    }else if(data.type==="ANIME_IMAGE_CACHE_PROGRESS"){
      $("sync-status").textContent=`Preparando imagens offline: ${data.completed}/${data.total}`;
    }else if(data.type==="ANIME_IMAGE_CACHE_DONE"){
      imageCacheInProgress=false;
      $("sync-status").textContent=`Imagens offline verificadas: ${data.total-data.failed}/${data.total} disponíveis neste dispositivo`;
      refreshNetworkState();
    }
  });
}

async function requestPersistentStorage(){
  try{
    if(navigator.storage?.persist){
      const persisted=await navigator.storage.persist();
      if(!persisted)console.info("O navegador não concedeu armazenamento persistente; os dados continuam salvos localmente, sujeitos às políticas de espaço do dispositivo.");
    }
  }catch(error){console.warn("Não foi possível solicitar armazenamento persistente",error)}
}

async function performAniListSync(user){
  if(!navigator.onLine)throw new Error("O dispositivo está offline.");
  setNetworkState("syncing","Atualizando coleção do AniList");
  $("sync-status").textContent="Sincronizando com o AniList…";
  const fresh=await fetchList(user);
  await hubFB.saveAniListCache(user,fresh);
  renderCatalog(fresh,user,"Catálogo atualizado e armazenado neste dispositivo");
  const now=Date.now();
  $("sync-status").textContent=`${formatSyncTime(now)} · ${fresh.length} animes · preparando imagens para uso offline`;
  requestOfflineImageCache(fresh);
  return fresh;
}
async function load({sync=false}={}){
  const user=OWNER_ANILIST_USERNAME;if(loadingCatalog)return;
  loadingCatalog=true;
  const button=$("load");button.disabled=true;
  if(navigator.onLine)setNetworkState("syncing","Verificando e atualizando a coleção");
  else setNetworkState("offline");
  try{
    const cached=await hubFB.getAniListCache(user).catch(()=>null);
    if(cached?.items?.length){
      renderCatalog(cached.items,user,"Catálogo carregado do cache local");
      const last=Number(cached.savedAt)||0;
      const stale=!last||(Date.now()-last)>=SYNC_INTERVAL_MS;
      $("sync-status").textContent=`${formatSyncTime(last||null)} · ${cached.items.length} animes${stale?" · atualização necessária":" · cache válido por até 24h"}`;
      if(navigator.onLine)requestOfflineImageCache(cached.items);
      if(!sync&&(!stale||!navigator.onLine)){
        if(!navigator.onLine)$("sync-status").textContent=`${formatSyncTime(last||null)} · ${cached.items.length} animes · disponível offline`;
        return;
      }
    }else if(!navigator.onLine){
      $("sub").textContent="";$("view").innerHTML='<div class="msg err">Este dispositivo está offline e ainda não possui uma cópia local da coleção. Conecte-se à internet para carregar os animes.</div>';
      $("sync-status").textContent="Coleção ainda não disponível neste dispositivo.";
      return;
    }
    if(!navigator.onLine){
      $("sync-status").textContent="Sem conexão. Os dados locais foram preservados.";
      return;
    }
    await performAniListSync(user);
  }catch(e){
    if(animes.length){$("sub").textContent=`Não foi possível sincronizar com o AniList. Exibindo os ${animes.length} animes já carregados. (${e.message})`;$("sync-status").textContent="Catálogo local preservado; sincronização indisponível.";}
    else{$("sub").textContent="";$("view").innerHTML=`<div class="msg err">Não consegui carregar "${esc(user)}": ${esc(e.message)}. Confira se o perfil é público.</div>`;}
  }finally{
    loadingCatalog=false;button.disabled=false;refreshNetworkState();
  }
}
function scheduleAutomaticSync({force=false}={}){
  if(!navigator.onLine||automaticSyncPromise)return automaticSyncPromise;
  automaticSyncPromise=(async()=>{
    try{
      await load({sync:force});
      if(fbUser&&window.hubFB?.prepareOfflineData){
        await window.hubFB.prepareOfflineData().catch(error=>console.warn("Falha ao atualizar os dados pessoais offline",error));
      }
    }finally{automaticSyncPromise=null;refreshNetworkState();}
  })();
  return automaticSyncPromise;
}
window.addEventListener("online",()=>{
  setNetworkState("syncing","Conexão recuperada; atualizando os dados");
  scheduleAutomaticSync({force:true});
});
window.addEventListener("offline",()=>{
  imageCacheInProgress=false;setNetworkState("offline");
  $("sync-status").textContent="Sem conexão. Os dados já armazenados continuam disponíveis.";
});
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible"&&navigator.onLine)scheduleAutomaticSync({force:false});
});
window.addEventListener("focus",()=>{
  if(navigator.onLine)scheduleAutomaticSync({force:false});
});
setNetworkState(navigator.onLine?"online":"offline");
setInterval(()=>{
  if(document.visibilityState==="visible"&&navigator.onLine)scheduleAutomaticSync({force:false});
},30*60*1000);

function closeMobileMoreMenu(){
  const menu=$("mobile-more-menu"),backdrop=$("mobile-more-backdrop"),toggle=$("mobile-more-toggle");
  menu?.classList.add("hidden");backdrop?.classList.add("hidden");toggle?.setAttribute("aria-expanded","false");
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;
  // Fecha a página do anime ao navegar para outra área do Hub.
  closeAnimePage({historyMode:"replace"});
  document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-selected",String(x.dataset.tab===tab)));
  closeMobileMoreMenu();
  if(animes.length||["stats","ranking","writing-style","settings"].includes(tab))render()}));
$("mobile-more-toggle")?.addEventListener("click",()=>{
  const menu=$("mobile-more-menu"),backdrop=$("mobile-more-backdrop"),toggle=$("mobile-more-toggle"),opening=menu.classList.contains("hidden");
  menu.classList.toggle("hidden",!opening);backdrop.classList.toggle("hidden",!opening);toggle.setAttribute("aria-expanded",String(opening));
});
$("mobile-more-backdrop")?.addEventListener("click",closeMobileMoreMenu);
["search-query", "type", "year", "season", "limit"].forEach(id => {
  const el = $(id);
  if (!el) return;
  el.addEventListener("input", () => animes.length && render());
  if (el.tagName === "SELECT") el.addEventListener("change", () => animes.length && render());
});
function updateMe(){
  $("me").innerHTML=fbUser?`Logado como ${esc(fbUser.name)} · UID: <code>${esc(fbUser.uid)}</code> <button class="cp" data-copy="${esc(fbUser.uid)}">Copiar UID</button>`:"";
  $("login").textContent=fbUser?"Sair":"Entrar com Google";
  $("export-data").classList.toggle("hidden",!fbUser);
  $("import-data").classList.toggle("hidden",!fbUser);
  const name=fbUser?.name||"Visitante";const profile=document.querySelector(".sidebar-profile-info strong");if(profile)profile.innerHTML=`${esc(name)} <span class="profile-online" aria-label="Sessão ativa"></span>`;
  // Estatísticas e Ranking musical são públicos; somente os controles de edição
  // continuam condicionados à autenticação do proprietário.
  if(!fbUser)$("sync-status").textContent="Catálogo público via AniList; entre com a conta proprietária para editar seus dados.";
}
function setAniListFeedback(message="",kind=""){
  const el=$("anilist-feedback");if(!el)return;el.textContent=message;el.classList.toggle("error",kind==="error");
}
function updateAniListConnectionUI(){
  const status=$("anilist-connection-status"),meta=$("anilist-connection-meta"),connect=$("anilist-connect"),disconnect=$("anilist-disconnect"),retry=$("anilist-retry");
  if(!status||!connect||!disconnect||!retry)return;
  const state=anilistStatus.kind;
  status.textContent=({
    checking:"Verificando conexão com AniList…",
    unauthenticated:"Entre com a conta Google proprietária para verificar ou conectar o AniList.",
    disconnected:"Nenhuma conta AniList conectada.",
    connected:`Conectado como ${anilistStatus.accountName||"conta AniList"}.`,
    expired:`A conexão de ${anilistStatus.accountName||"sua conta AniList"} está expirada. Reconecte para voltar a utilizá-la.`,
    error:"Não foi possível verificar a conexão com AniList."
  })[state]||"Estado da conexão indisponível.";
  const expiry=anilistStatus.expiresAt;
  meta.textContent=state==="connected"||state==="expired"?(expiry!==null&&expiry!==undefined?`Expiração informada pelo Worker: ${String(expiry)}`:""):"";
  connect.textContent=state==="expired"?"Reconectar AniList":"Conectar AniList";
  connect.classList.toggle("hidden",state==="connected");
  connect.disabled=!fbUser||anilistBusy||state==="checking";
  disconnect.classList.toggle("hidden",!fbUser||!(state==="connected"||state==="expired"));
  disconnect.disabled=!fbUser||anilistBusy;
  retry.classList.toggle("hidden",!fbUser||state!=="error");
  retry.disabled=!fbUser||anilistBusy;
}
function callbackFeedback(code){
  const messages={
    connected:"O AniList retornou ao Hub. Verificando a conexão diretamente no Worker…",
    denied:"A autorização do AniList foi cancelada ou negada.",
    invalid_callback:"O Worker informou que o retorno OAuth é inválido.",
    invalid_state:"O Worker rejeitou o estado OAuth. Tente iniciar a conexão novamente.",
    token_error:"O Worker não conseguiu concluir a troca do código OAuth por um token.",
    verification_error:"O Worker não conseguiu verificar a conta AniList autorizada.",
    configuration_error:"O Worker informou um problema de configuração na integração OAuth."
  };
  return messages[code]||"O AniList retornou uma resposta de autenticação.";
}
function removeAniListCallbackParams(){
  const url=new URL(location.href);url.searchParams.delete("anilist");url.searchParams.delete("account");
  history.replaceState(history.state,"",url);
}
async function refreshAniListStatus({silent=false}={}){
  if(!fbUser||!window.hubFB?.getAniListStatus){
    anilistStatus={kind:"unauthenticated"};updateAniListConnectionUI();return null;
  }
  const uid=fbUser.uid;anilistStatus={kind:"checking"};updateAniListConnectionUI();
  if(!silent)setAniListFeedback("Consultando o estado da conexão…");
  try{
    const result=await window.hubFB.getAniListStatus();
    if(fbUser?.uid!==uid)return null;
    if(!result||typeof result.connected!=="boolean")throw new Error("Resposta de status inválida.");
    if(result.connected){
      anilistStatus={kind:result.expired?"expired":"connected",accountName:typeof result.accountName==="string"?result.accountName:"",savedAt:result.savedAt||null,expiresAt:result.expiresAt||null};
    }else anilistStatus={kind:"disconnected"};
    updateAniListConnectionUI();
    if(!silent)setAniListFeedback(anilistStatus.kind==="connected"?"Conexão verificada com sucesso.":anilistStatus.kind==="expired"?"A conexão existe, mas o token expirou.":"Nenhuma conta AniList está conectada.");
    return anilistStatus;
  }catch(err){
    if(fbUser?.uid!==uid)return null;
    console.warn("Falha ao consultar o estado OAuth do AniList",err);
    anilistStatus={kind:"error"};updateAniListConnectionUI();
    if(!silent)setAniListFeedback("Não foi possível consultar o Worker. Verifique sua conexão e tente novamente.","error");
    return anilistStatus;
  }
}
async function handleAniListCallback(){
  if(!anilistCallback||anilistCallbackHandled)return;
  anilistCallbackHandled=true;
  setAniListFeedback(callbackFeedback(anilistCallback.code),anilistCallback.code==="connected"?"":"error");
  removeAniListCallbackParams();
  if(!fbUser){
    anilistStatus={kind:"unauthenticated"};updateAniListConnectionUI();
    setAniListFeedback("Retorno do AniList recebido, mas não foi possível verificar a conexão. Entre com a conta Google proprietária e tente verificar novamente.","error");
    return;
  }
  const checked=await refreshAniListStatus({silent:true});
  if(anilistCallback.code==="connected"){
    if(checked?.kind==="connected")setAniListFeedback(`Conexão confirmada pelo Worker${checked.accountName?` para ${checked.accountName}`:""}.`);
    else setAniListFeedback("O retorno informou sucesso, mas o Worker não confirmou uma conexão ativa. Use Verificar novamente ou tente conectar outra vez.","error");
  }
}
window.addEventListener("fb-user",async e=>{
  fbUser=e.detail;updateMe();load({sync:false});if(tab==="writing-style")render();
  if(fbUser){
    if(anilistCallback&&!anilistCallbackHandled)await handleAniListCallback();
    else await refreshAniListStatus({silent:true});
  }else{
    anilistStatus={kind:"unauthenticated"};updateAniListConnectionUI();
    if(anilistCallback&&!anilistCallbackHandled)await handleAniListCallback();
  }
});
window.addEventListener("fb-error",e=>{fbErr=e.detail;if(animes.length&&tab==="hall")render()});
window.addEventListener("fb-scores",e=>{
  Object.keys(SONG_SCORES).forEach(k=>delete SONG_SCORES[k]);Object.assign(SONG_SCORES,e.detail);
  if(animes.length&&tab==="hall")render();
});
document.addEventListener("submit",async e=>{
  const form=e.target.closest("[data-edit-form]");if(!form)return;e.preventDefault();
  const data=new FormData(form),episode=Number(data.get("episode")),watchedAt=String(data.get("watchedAt")||""),comment=String(data.get("comment")||"").trim();
  const dateForgotten=data.get("dateForgotten")==="on";if(!Number.isInteger(episode)||episode<0||(!dateForgotten&&!watchedAt)||!comment)return;
  const btn=form.querySelector('button[type="submit"]');btn.disabled=true;
  try{await hubFB.updateLog(form.dataset.editForm,{episode,watchedAt:dateForgotten?"":watchedAt,comment});await loadDiary(activeDiaryAnime)}
  catch(err){alert("Não foi possível salvar a edição: "+(err.code||err.message));btn.disabled=false;}
});

$("anilist-connect").addEventListener("click",async()=>{
  if(!fbUser){setAniListFeedback("Entre com a conta Google proprietária antes de conectar o AniList.","error");return;}
  if(!window.hubFB?.beginAniListOAuth){setAniListFeedback("A integração ainda está inicializando. Recarregue a página e tente novamente.","error");return;}
  anilistBusy=true;updateAniListConnectionUI();setAniListFeedback("Preparando autorização segura com AniList…");
  try{const authorizationUrl=await window.hubFB.beginAniListOAuth();window.location.assign(authorizationUrl);}
  catch(err){console.warn("Falha ao iniciar OAuth do AniList",err);setAniListFeedback("Não foi possível iniciar a conexão. Verifique sua autenticação e tente novamente.","error");anilistBusy=false;updateAniListConnectionUI();}
});
$("anilist-disconnect").addEventListener("click",async()=>{
  if(!fbUser)return;
  if(!confirm("Deseja desconectar a conta AniList deste Hub?"))return;
  anilistBusy=true;updateAniListConnectionUI();setAniListFeedback("Desconectando conta AniList…");
  try{
    await window.hubFB.disconnectAniList();
    anilistStatus={kind:"disconnected"};anilistBusy=false;updateAniListConnectionUI();setAniListFeedback("Conta AniList desconectada com sucesso.");
  }catch(err){
    console.warn("Falha ao desconectar AniList",err);anilistBusy=false;updateAniListConnectionUI();setAniListFeedback("Não foi possível desconectar a conta. Verifique sua conexão e tente novamente.","error");
  }
});
$("anilist-retry").addEventListener("click",async()=>{if(!fbUser)return;anilistBusy=true;updateAniListConnectionUI();await refreshAniListStatus();anilistBusy=false;updateAniListConnectionUI()});

$("login").addEventListener("click",()=>{
  if(!window.hubFB){alert("O Firebase ainda não carregou. Confira a internet e recarregue.");return}
  (fbUser?hubFB.logout():hubFB.login()).catch(err=>alert("Não foi possível entrar: "+err.code));
});
document.addEventListener("click",async e=>{
  const localProgressButton=e.target.closest("[data-local-progress-step]");
  if(localProgressButton){
    const card=localProgressButton.closest("[data-local-progress-card]");
    const animeId=Number(card?.dataset.animeId);
    if(!animeId)return;
    const anime=byId(animeId);
    localProgressButton.disabled=true;
    try{
      const current=await getLocalEpisodeProgress(animeId,Number(anime?.progress)||0);
      const next=Math.max(0,current+Number(localProgressButton.dataset.localProgressStep));
      await setLocalEpisodeProgress(animeId,next);
      updateLocalProgressUI(animeId,next);
    }catch(error){
      console.error("Falha ao atualizar o contador local",error);
      const note=card.querySelector("[data-local-progress-note]");
      if(note)note.textContent="Não foi possível salvar neste dispositivo. Tente novamente.";
    }finally{
      if(localProgressButton.isConnected)localProgressButton.disabled=false;
      const down=card.querySelector('[data-local-progress-step="-1"]');
      if(down){const value=Number(card.querySelector("[data-local-progress-value]")?.textContent?.split("/")[0])||0;down.disabled=value<=0;}
    }
    return;
  }
  if(e.target.closest("[data-upcoming-retry]")){e.preventDefault();loadUpcomingEpisodes({force:true});return;}
  const calendarPickerMenus=document.querySelectorAll("#diary-calendar .calendar-picker-menu");
  if(!e.target.closest(".calendar-picker"))calendarPickerMenus.forEach(m=>m.classList.add("hidden"));
  const languageTrigger=e.target.closest("#language-trigger");
  if(languageTrigger){const menu=$("language-menu"),open=menu.classList.contains("hidden");menu.classList.toggle("hidden",!open);languageTrigger.setAttribute("aria-expanded",String(open));return;}
  const languageChoice=e.target.closest("[data-language-value]");
  if(languageChoice){const value=languageChoice.dataset.languageValue,labels={"":"Não informado",sub:"Legendado",dub:"Dublado",other:"Outro"};$("watch-language").value=value;$("language-label").textContent=labels[value];document.querySelectorAll("#language-menu [data-language-value]").forEach(option=>option.setAttribute("aria-selected",String(option===languageChoice)));$("language-menu").classList.add("hidden");$("language-trigger").setAttribute("aria-expanded","false");return;}
  const scoreStep=e.target.closest("[data-score-step]");
  if(scoreStep){const input=$("provisional-score");if(input){const current=input.value.trim()===""?0:Number(input.value),next=Math.max(0,Math.min(100,(Number.isFinite(current)?current:0)+Number(scoreStep.dataset.scoreStep)));input.value=String(next);}return;}
  const episodeStep=e.target.closest("[data-episode-step]");
  if(episodeStep){const input=$("diary-episode");if(input){const current=Number(input.value)||0;input.value=String(Math.max(0,current+Number(episodeStep.dataset.episodeStep)));}return;}
  const monthTrigger=e.target.closest("[data-calendar-month-trigger]"),yearTrigger=e.target.closest("[data-calendar-year-trigger]");
  if(monthTrigger||yearTrigger){const cal=$("diary-calendar"),monthMenu=cal.querySelector("[data-calendar-month-menu]"),yearMenu=cal.querySelector("[data-calendar-year-menu]"),trigger=monthTrigger||yearTrigger,menu=monthTrigger?monthMenu:yearMenu,open=menu.classList.contains("hidden");monthMenu.classList.add("hidden");yearMenu.classList.add("hidden");cal.querySelectorAll("[data-calendar-month-trigger],[data-calendar-year-trigger]").forEach(t=>t.setAttribute("aria-expanded","false"));menu.classList.toggle("hidden",!open);trigger.setAttribute("aria-expanded",String(open));if(open&&yearTrigger){const active=yearMenu.querySelector(".active");if(active)active.scrollIntoView({block:"center"});}return;}
  const monthChoice=e.target.closest("[data-calendar-month]");
  if(monthChoice){renderDiaryCalendar($("diary-date").value,Number(monthChoice.dataset.calendarMonth),Number($("diary-calendar").dataset.viewYear));return;}
  const yearChoice=e.target.closest("[data-calendar-year]");
  if(yearChoice){renderDiaryCalendar($("diary-date").value,Number($("diary-calendar").dataset.viewMonth),Number(yearChoice.dataset.calendarYear));return;}
  const dateTrigger=e.target.closest("#diary-date-trigger");
  if(dateTrigger){const cal=$("diary-calendar"),open=cal.classList.contains("hidden");cal.classList.toggle("hidden",!open);dateTrigger.setAttribute("aria-expanded",String(open));return;}
  const forgotten=e.target.closest("#diary-forgot");
  if(forgotten){const pressed=forgotten.getAttribute("aria-pressed")!=="true",dateTrigger=$("diary-date-trigger");forgotten.setAttribute("aria-pressed",String(pressed));forgotten.classList.toggle("active",pressed);$("diary-date").disabled=pressed;dateTrigger.disabled=pressed;if(pressed){dateTrigger.classList.add("date-forgotten");dateTrigger.querySelector("#diary-date-label").textContent="Data não informada";$ ("diary-calendar").classList.add("hidden");dateTrigger.setAttribute("aria-expanded","false");}else{dateTrigger.classList.remove("date-forgotten");$("diary-date").value=localDateISO();dateTrigger.querySelector("#diary-date-label").textContent=new Date(localDateISO()+"T12:00:00").toLocaleDateString("pt-BR");}return;}
  const day=e.target.closest("[data-calendar-date]");
  if(day){const date=day.dataset.calendarDate;$("diary-date").value=date;$("diary-date-label").textContent=new Date(date+"T12:00:00").toLocaleDateString("pt-BR");$("diary-calendar").classList.add("hidden");$("diary-date-trigger").setAttribute("aria-expanded","false");return;}
  const nav=e.target.closest("[data-calendar-nav]");
  if(nav){let month=Number($("diary-calendar").dataset.viewMonth),year=Number($("diary-calendar").dataset.viewYear);const d=new Date(year,month+Number(nav.dataset.calendarNav),1);renderDiaryCalendar($("diary-date").value,d.getMonth(),d.getFullYear());return;}
  const today=e.target.closest("[data-calendar-today]");
  if(today){const value=localDateISO();$("diary-date").value=value;$("diary-date-label").textContent=new Date(value+"T12:00:00").toLocaleDateString("pt-BR");$("diary-calendar").classList.add("hidden");$("diary-date-trigger").setAttribute("aria-expanded","false");return;}
  const openDefinitive=e.target.closest("[data-open-definitive]");
  if(openDefinitive){
    const editor=$("definitive-editor"),input=$("definitive-score");
    if(editor&&input){
      editor.hidden=false;input.focus();
    }
    return;
  }
  const cancelDefinitive=e.target.closest("[data-cancel-definitive]");
  if(cancelDefinitive){const editor=$("definitive-editor");if(editor)editor.hidden=true;return;}
  const confirmDefinitive=e.target.closest("[data-confirm-definitive]");
  if(confirmDefinitive){
    const input=$("definitive-score"),status=$("definitive-status"),editor=$("definitive-editor");
    const raw=input?.value.trim()||"",score=raw===""?NaN:Number(raw);
    if(!Number.isInteger(score)||score<0||score>100){if(status)status.textContent="Informe uma nota inteira entre 0 e 100.";input?.focus();return;}
    confirmDefinitive.disabled=true;if(status)status.textContent="Salvando nota definitiva…";
    try{
      const result=await hubFB.saveDefinitiveRating(activeDiaryAnime,score);
      if(status)status.textContent=result.changed?"Nota definitiva salva!":"Essa nota já é a nota definitiva atual; nenhuma alteração foi registrada.";
      await loadExperience(activeDiaryAnime);
    }catch(err){if(status)status.textContent="Não foi possível salvar: "+(err.code||err.message||"erro desconhecido");confirmDefinitive.disabled=false;}
    return;
  }
  const detailTab=e.target.closest("[data-detail-tab]");
  if(detailTab){const name=detailTab.dataset.detailTab;
    document.querySelectorAll("[data-detail-tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.detailTab===name && b.closest(".detail-tabs"))));
    ["overview","themes","experience","diary","reviews"].forEach(tabName=>$(`detail-${tabName}`).classList.toggle("hidden",name!==tabName));
    if(name==="diary"&&activeDiaryAnime!=null)loadDiary(activeDiaryAnime);
    if(name==="experience"&&activeDiaryAnime!=null)loadExperience(activeDiaryAnime);
    if(name==="reviews"&&activeDiaryAnime!=null&&fbUser&&typeof renderAnimeReviewPanel==="function")renderAnimeReviewPanel(activeDiaryAnime);
    return;
  }
  const editDate=e.target.closest('input[name="dateForgotten"]');
  if(editDate){const date=editDate.closest("form").querySelector('input[name="watchedAt"]');date.disabled=editDate.checked;if(editDate.checked)date.value="";else if(!date.value)date.value=localDateISO();return;}
  const forgot=e.target.closest("#diary-forgot");
  if(forgot){$("diary-date").disabled=forgot.checked;if(forgot.checked)$("diary-date").value="";else if(!$("diary-date").value)$("diary-date").value=localDateISO();return;}
  const refreshAnime=e.target.closest("[data-refresh-anime]");
  if(refreshAnime){const id=Number(refreshAnime.dataset.refreshAnime);if(Number.isFinite(id))await refreshOpenAnimeData(id,refreshAnime);return;}
  const associate=e.target.closest("[data-associate-provisional]");
  if(associate){
    if(!fbUser){alert("Entre com sua conta para associar avaliações.");return;}
    const kind=associate.dataset.associateProvisional,select=document.getElementById(`associate-${kind}`),status=document.getElementById(`associate-status-${kind}`),targetSlug=select?.value;
    if(!targetSlug){if(status)status.textContent="Escolha uma música primeiro.";return;}
    associate.disabled=true;if(status)status.textContent="Associando…";
    try{await hubFB.associateProvisionalTheme(activeDiaryAnime,kind,targetSlug);await openAnime(activeDiaryAnime);}
    catch(err){if(status)status.textContent=err.message||err.code||"Não foi possível associar.";associate.disabled=false;}
    return;
  }
  const saveTheme=e.target.closest("[data-save-theme-comment]");
  if(saveTheme){if(!fbUser){alert("Entre com sua conta para salvar comentários.");return;}const slug=saveTheme.dataset.saveThemeComment,key=`${activeDiaryAnime}:${slug}`,field=document.getElementById(`tc-${key}`),status=document.getElementById(`tcs-${key}`);saveTheme.disabled=true;status.textContent="Salvando…";try{await hubFB.saveThemeComment(activeDiaryAnime,slug,field.value.trim());status.textContent="Salvo!"}catch(err){status.textContent="Erro: "+(err.code||err.message)}finally{saveTheme.disabled=false}return;}
  const edit=e.target.closest("[data-edit-log]");
  if(edit){const id=activeDiaryAnime,logId=edit.dataset.editLog;try{const logs=await hubFB.getLogs(id),log=logs.find(x=>x.id===logId);if(!log)return;
    const entry=edit.closest(".diary-entry");entry.innerHTML=`<form class="diary-form" data-edit-form="${esc(logId)}"><div><label>Episódio</label><input name="episode" type="number" min="0" step="1" value="${Number(log.episode)||0}" required></div><div><label>Data</label><input name="watchedAt" type="date" value="${esc(log.watchedAt||"")}" ${log.watchedAt?"":"disabled"}><label style="display:flex;align-items:center;gap:7px;margin-top:8px"><input name="dateForgotten" type="checkbox" style="width:auto" ${log.watchedAt?"":"checked"}> Esqueci a data</label></div><div class="wide-field"><label>Comentário</label><textarea name="comment" required>${esc(log.comment)}</textarea></div><button type="submit">Salvar edição</button><button type="button" data-cancel-edit>Cancelar</button></form>`;
  }catch(err){alert("Não foi possível abrir o registro: "+(err.code||err.message))}return;}
  const del=e.target.closest("[data-delete-log]");
  if(del){if(!confirm("Excluir este registro do diário?"))return;try{await hubFB.deleteLog(del.dataset.deleteLog);await loadDiary(activeDiaryAnime)}catch(err){alert("Não foi possível excluir: "+(err.code||err.message))}return;}
  const cancel=e.target.closest("[data-cancel-edit]");if(cancel){loadDiary(activeDiaryAnime);return;}
  const sv=e.target.closest("[data-save]");
  if(sv){
    if(!fbUser){alert("Entre com sua conta para salvar avaliações.");return;}
    const key=sv.dataset.save,v=document.getElementById("sc-"+key).value.trim().replace(",","."),st=document.getElementById("st-"+key);
    try{
      if(v===""){await hubFB.remove(key);delete SONG_SCORES[key];st.textContent="nota removida";return}
      const n=parseFloat(v);
      if(isNaN(n)||n<0||n>10){st.textContent="use um número de 0 a 10";return}
      await hubFB.save(key,n);SONG_SCORES[key]=n;st.textContent="salvo";
    }catch(err){st.textContent="erro: "+(err.code||err.message)}
    return;
  }
  const g=e.target.closest("[data-go]");
  if(g){const [y,k]=g.dataset.go.split("|");tab="top";$("year").value=y;$("season").value=k;
    document.querySelectorAll(".tabs button").forEach(x=>x.setAttribute("aria-selected",x.dataset.tab==="top"));
    render();$("sub").scrollIntoView({behavior:"smooth"});return}
const b=e.target.closest("[data-id]");if(b&&!$("dlg").contains(b)&&!b.closest("[data-ws-action]"))openAnime(+b.dataset.id);
  const c=e.target.closest("[data-copy]");if(c){navigator.clipboard?.writeText(c.dataset.copy);c.textContent="Copiado"}});
window.addEventListener("popstate",()=>{
  const id=getAnimeUrlId(),page=$("dlg");
  if(id!==null){
    if(isAnimePageOpen()&&Number(window.activeDiaryAnime)===id)return;
    if(animes.length)openAnime(id,{fromUrl:true});
    return;
  }
  page.classList.remove("is-open","fullscreen");
});
$("load").addEventListener("click",()=>load({sync:true}));
$("export-data").addEventListener("click",async()=>{
  const button=$("export-data");button.disabled=true;button.textContent="Preparando backup…";
  try{
    const data=await hubFB.exportData();
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`meu-hub-animes-backup-${localDateISO()}.json`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
    $("sync-status").textContent="Backup JSON exportado com sucesso.";
  }catch(err){alert("Não foi possível exportar seus dados: "+(err.code||err.message))}
  finally{button.disabled=false;button.textContent="Exportar meus dados (JSON)"}
});
$("import-data").addEventListener("click",()=>{
  if(!fbUser){alert("Entre com Google antes de importar um backup.");return}
  $("import-file").click();
});

requestPersistentStorage();
