(() => {
  const R=CityRadarUI,$=id=>document.getElementById(id),create=/\/create-gathering\.html$/.test(location.pathname);
  const copy={
    ru:{title:'Собираю компанию',intro:'Придумай план — найдём тех, кто пойдёт с тобой.',name:'Название встречи',nameHint:'Мафия у меня дома',description:'Что будем делать?',descriptionHint:'Какая игра или куда идём? Что взять с собой? Не указывайте здесь точный домашний адрес.',category:'Категория',date:'Дата и время · Ташкент (UTC+5)',venue:'Район или публичное место',venueHint:'Ташкент, Юнусабад',private:'Точный адрес и детали для участников',privateHint:'Увидят только принятые участники.',capacity:'Всего мест, включая вас',price:'Стоимость участия, сум',priceHint:'0 — бесплатно, пусто — пока неизвестно',publish:'Опубликовать встречу',login:'Откройте Mini App в Telegram, чтобы создать встречу или подать заявку.',join:'Хочу с вами',pending:'Заявка отправлена. Ждём решения организатора.',approved:'Вы в компании! До встречи.',rejected:'Организатор отклонил заявку.',leave:'Отозвать заявку / выйти',closed:'Встреча завершена или удалена.',full:'Свободных мест пока нет',requests:'Заявки и участники',empty:'Заявок пока нет. Поделитесь ссылкой на встречу.',approve:'Принять',reject:'Отклонить',remove:'Убрать участника',confirmed:'Принят',waiting:'Ожидает',organizer:'Организатор',places:'Свободных мест',refresh:'Обновить',shared:'Ссылка скопирована',copyFailed:'Не удалось скопировать ссылку',share:'Поделиться встречей',address:'Место встречи · для участников',removeConfirm:'Удалить встречу из афиши?',error:'Не удалось выполнить действие. Обновите страницу и попробуйте ещё раз.',saved:'Встреча удалена из афиши.',joinInfo:'Присоединение по заявке. Точный адрес откроется после одобрения.',edit:'Редактировать',editTitle:'Редактировать встречу',save:'Сохранить',cancel:'Отмена',about:'Описание',people:'Участники',addressSearching:'Ищем адрес…',addressEmpty:'Адрес не найден'},
    en:{title:'Find your people',intro:'Make a plan and find someone to join you.',name:'Gathering title',nameHint:'Mafia night at my place',description:'What is the plan?',descriptionHint:'What will you play or where will you go? Keep your exact home address private.',category:'Category',date:'Date and time · Tashkent (UTC+5)',venue:'Area or public venue',venueHint:'Tashkent, Yunusabad',private:'Exact address and participant details',privateHint:'Only approved participants can see this.',capacity:'Total places, including you',price:'Price per person, UZS',priceHint:'0 = free; leave empty if unknown',publish:'Publish gathering',login:'Open the Mini App in Telegram to create a gathering or request to join.',join:'Count me in',pending:'Request sent. Waiting for the organizer.',approved:'You are in! See you there.',rejected:'The organizer declined your request.',leave:'Withdraw request / leave',closed:'This gathering has ended or been removed.',full:'No places available',requests:'Requests and participants',empty:'No requests yet. Share your gathering link.',approve:'Accept',reject:'Decline',remove:'Remove participant',confirmed:'Accepted',waiting:'Pending',organizer:'Organizer',places:'Places available',refresh:'Refresh',shared:'Link copied',copyFailed:'Could not copy the link',share:'Share gathering',address:'Meeting place · participants only',removeConfirm:'Remove this gathering from the feed?',error:'Could not complete the action. Refresh and try again.',saved:'Gathering removed from the feed.',joinInfo:'The organizer approves requests. The exact address is shown after approval.',edit:'Edit',editTitle:'Edit gathering',save:'Save',cancel:'Cancel',about:'Details',people:'People',addressSearching:'Looking up the address…',addressEmpty:'No address found'},
    uz:{title:'Birga boramiz',intro:'Reja tuzing va sizga qöşiladiganlarni toping.',name:'Uçraşuv nomi',nameHint:'Uyimda mafiya öyini',description:'Nima qilamiz?',descriptionHint:'Qaysi öyin yoki qayerga boramiz? Aniq uy manzilini bu yerga yozmang.',category:'Turkum',date:'Sana va vaqt · Toşkent (UTC+5)',venue:'Tuman yoki jamoat joyi',venueHint:'Toşkent, Yunusobod',private:'Aniq manzil va iştirokçilar uçun tafsilotlar',privateHint:'Faqat tasdiqlangan iştirokçilar köradi.',capacity:'Jami joylar, siz bilan birga',price:'Iştirok narxi, söm',priceHint:'0 — bepul, noma’lum bölsa böş qoldiring',publish:'Uçraşuvni e’lon qiliş',login:'Uçraşuv yaratiş yoki ariza yuboriş uçun Telegram Mini App’ni oçing.',join:'Qöşilmoqçiman',pending:'Ariza yuborildi. Taşkilotçi javobini kuting.',approved:'Siz qabul qilindingiz!',rejected:'Taşkilotçi arizani rad etdi.',leave:'Arizani bekor qiliş / çiqiş',closed:'Uçraşuv tugagan yoki öçirilgan.',full:'Böş joy yöq',requests:'Arizalar va iştirokçilar',empty:'Hozirça arizalar yöq. Havolani ulaşing.',approve:'Qabul qiliş',reject:'Rad etiş',remove:'Iştirokçini çiqariş',confirmed:'Qabul qilindi',waiting:'Kutilmoqda',organizer:'Taşkilotçi',places:'Böş joylar',refresh:'Yangilaş',shared:'Havola nusxalandi',copyFailed:'Havolani nusxalab bölmadi',share:'Uçraşuvni ulaşiş',address:'Uçraşuv joyi · iştirokçilar uçun',removeConfirm:'Uçraşuv afişadan öçirilsinmi?',error:'Amal bajarilmadi. Sahifani yangilab qayta urinib köring.',saved:'Uçraşuv afişadan öçirildi.',joinInfo:'Qöşiliş ariza orqali. Aniq manzil tasdiqlangandan keyin körinadi.',edit:'Tahrirlaş',editTitle:'Uçraşuvni tahrirlaş',save:'Saqlaş',cancel:'Bekor qiliş',about:'Tavsif',people:'Iştirokçilar',addressSearching:'Manzil qidirilmoqda…',addressEmpty:'Manzil topilmadi'}
  };
  const t=key=>(copy[UyDosh.getLang?.()]||copy.ru)[key];
  const photoCopy={ru:{choose:'Добавить обложку',replace:'Заменить обложку',hint:'JPEG, PNG или WebP · до 8 МБ. Обложка видна всем.',error:'Не удалось загрузить обложку. Выберите JPEG, PNG или WebP до 8 МБ и попробуйте снова.',clear:'Убрать выбранную картинку'},en:{choose:'Add cover',replace:'Replace cover',hint:'JPEG, PNG or WebP · up to 8 MB. The cover is public.',error:'Could not upload the cover. Choose a JPEG, PNG or WebP up to 8 MB and try again.',clear:'Remove selected image'},uz:{choose:'Muqova qöşiş',replace:'Muqovani almaştiriş',hint:'JPEG, PNG yoki WebP · 8 MB gaça. Muqova hammaga körinadi.',error:'Muqova yuklanmadi. 8 MB gaça JPEG, PNG yoki WebP tanlab qayta urinib köring.',clear:'Tanlangan rasmni olib taşlaş'}};
  const pt=key=>(photoCopy[UyDosh.getLang?.()]||photoCopy.ru)[key];
  function photoPicker(onSelected){
    const box=R.node('div',null,'radar-photo-picker'),input=R.node('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    const preview=R.node('img',null,'radar-photo-preview');preview.alt=pt('choose');preview.hidden=true;
    let data=null,pending=Promise.resolve();
    const choose=button(pt(event?.photo_url?'replace':'choose'),()=>input.click(),'','camera','purple');
    const clear=button(pt('clear'),()=>{data=null;input.value='';preview.removeAttribute('src');preview.hidden=true;clear.hidden=true;},'','minus','red');clear.hidden=true;
    input.addEventListener('change',()=>{
      const file=input.files?.[0];if(!file)return;
      choose.disabled=true;clear.disabled=true;
      pending=(async()=>{try{
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('image');
        const next=await UyDosh.resizeImageFileForUpload(file);data=next;preview.src=next;preview.hidden=false;clear.hidden=!!onSelected;
        if(onSelected)await onSelected(next);
      }catch{note(pt('error'));}finally{choose.disabled=false;clear.disabled=false;}})();
    });
    box.append(input,preview,choose,clear,R.node('p',pt('hint'),'radar-muted'));
    const translate=()=>{
      preview.alt=pt('choose');
      choose.lastChild.nodeValue=pt(event?.photo_url?'replace':'choose');
      clear.lastChild.nodeValue=pt('clear');
      box.lastChild.textContent=pt('hint');
    };
    return {box,translate,read:async()=>{await pending;return data;}};
  }
  function coverEdit(card){
    const input=R.node('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    const btn=R.node('button',null,'radar-cover-edit');btn.type='button';
    btn.setAttribute('aria-label',pt(event?.photo_url?'replace':'choose'));
    const icon=R.node('span',null,'radar-action-icon');icon.setAttribute('aria-hidden','true');
    icon.innerHTML=UyDosh.iconChrome?.('pencil')||'';
    btn.append(icon);
    btn.addEventListener('click',()=>input.click());
    input.addEventListener('change',async()=>{
      const file=input.files?.[0];input.value='';if(!file||busy)return;
      btn.disabled=true;busy=true;
      try{
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('image');
        const imageData=await UyDosh.resizeImageFileForUpload(file);
        await UyDosh.communityEvent(`/${id}/photo`,{method:'POST',body:{imageData}});
        await load();
      }catch{note(pt('error'));btn.disabled=false;}
      finally{busy=false;}
    });
    card.append(input,btn);
  }
  let authenticated=false,busy=false,event=null,detailTab='about';
  const id=new URLSearchParams(location.search).get('id');
  const note=text=>{$('radar-status').textContent=text;};
  function toast(text,tone='success'){
    if(typeof UyDosh.showToast==='function')UyDosh.showToast(text,tone);
    else note(text);
  }
  function copyWithCommand(url){
    try{
      const field=document.createElement('textarea');
      field.value=url;field.setAttribute('readonly','');field.style.position='fixed';field.style.left='-9999px';
      document.body.append(field);field.select();
      const copied=document.execCommand('copy');field.remove();
      return copied;
    }catch{return false;}
  }
  function copyGatheringLink(){
    const url=location.href;
    const legacy=copyWithCommand(url);
    const write=navigator.clipboard?.writeText;
    if(typeof write!=='function'){toast(legacy?t('shared'):t('copyFailed'),legacy?'success':'error');return;}
    write.call(navigator.clipboard,url).then(()=>toast(t('shared')),()=>toast(legacy?t('shared'):t('copyFailed'),legacy?'success':'error'));
  }
  function decorateButton(b,icon,tone){
    b.className=`${b.className||''} radar-gathering-action radar-gathering-action--${tone}`.trim();
    const symbol=R.node('span',null,'radar-action-icon');symbol.setAttribute('aria-hidden','true');
    symbol.innerHTML=icon==='check'?UyDosh.iconCheck?.()||'':icon==='trash'?UyDosh.iconTrash?.()||'':icon==='minus'?UyDosh.iconMinus?.()||'':UyDosh.iconChrome?.(icon)||'';
    b.prepend(symbol);return b;
  }
  function button(label,action,cls='',icon='refresh',tone='blue'){
    const b=decorateButton(R.node('button',label,cls),icon,tone);b.type='button';b.addEventListener('click',action);return b;
  }
  async function mutate(path,body){
    if(busy)return;busy=true;
    const buttons=[...document.querySelectorAll('#radar-list button')];buttons.forEach(b=>b.disabled=true);
    try{await UyDosh.communityEvent(path,{method:'POST',body});await load();}
    catch{note(t('error'));}
    finally{busy=false;buttons.forEach(b=>b.disabled=false);}
  }
  function attachAddressSuggestions(input){
    input.autocomplete='off';
    input.setAttribute('autocorrect','off');
    input.setAttribute('autocapitalize','off');
    input.spellcheck=false;
    const parent=input.parentElement;
    if(!parent?.insertBefore||typeof UyDosh.fetchGeosuggest!=='function')return;
    const wrap=R.node('div',null,'radar-address');
    const panel=R.node('div',null,'radar-address-suggestions');
    panel.hidden=true;
    parent.insertBefore(wrap,input);
    wrap.append(input,panel);
    let timer=0,requestId=0,items=[],session='';
    const token=()=>{
      if(!session){
        const bytes=crypto.getRandomValues(new Uint8Array(16));
        session=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
      }
      return session;
    };
    const hide=()=>{panel.hidden=true;panel.replaceChildren();};
    const escape=value=>UyDosh.escapeHtml?UyDosh.escapeHtml(String(value??'')):String(value??'');
    const paint=(next,{loading=false,empty=false}={})=>{
      items=next;
      if(document.activeElement!==input)return hide();
      if(loading)panel.innerHTML=`<div class="radar-address-status">${escape(t('addressSearching'))}</div>`;
      else if(empty)panel.innerHTML=`<div class="radar-address-status">${escape(t('addressEmpty'))}</div>`;
      else panel.innerHTML=next.map((item,index)=>`<button type="button" class="radar-address-suggestion" data-haptic="selection" data-address-suggestion="${index}">${UyDosh.iconPin?.()||''}<span class="radar-address-copy"><span class="radar-address-title">${escape(item.displayText)}</span>${item.subtitle?`<span class="radar-address-subtitle">${escape(item.subtitle)}</span>`:''}</span></button>`).join('');
      panel.hidden=!loading&&!empty&&!next.length;
    };
    const search=async()=>{
      const query=input.value.trim();
      const ticket=++requestId;
      if(query.length<2)return hide();
      paint([],{loading:true});
      try{
        const data=await UyDosh.fetchGeosuggest({text:query,sessionToken:token(),lang:UyDosh.getLang?.()||'ru',results:6});
        if(ticket!==requestId)return;
        const parsed=(Array.isArray(data?.results)?data.results:[]).flatMap(item=>{
          const displayText=String(item?.address?.formatted_address||item?.title?.text||'').trim();
          const subtitle=String(item?.subtitle?.text||'').trim();
          return displayText?[{displayText,subtitle}]:[];
        });
        paint(parsed,{empty:!parsed.length});
      }catch{if(ticket===requestId)hide();}
    };
    input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(search,350);});
    input.addEventListener('focus',()=>{if(input.value.trim().length>=2)search();});
    input.addEventListener('blur',()=>{setTimeout(hide,180);});
    panel.addEventListener('mousedown',event=>event.preventDefault());
    panel.addEventListener('click',event=>{
      const button=event.target.closest?.('[data-address-suggestion]');
      if(!button)return;
      const item=items[Number(button.dataset.addressSuggestion)];
      if(!item)return;
      input.value=item.displayText;
      session='';
      hide();
    });
  }
  function translateFields({name,description,category,date,venue,privateLocation,capacity,price}){
      for(const [input,key,hint] of [[name,'name','nameHint'],[description,'description','descriptionHint'],[category,'category'],[date,'date'],[venue,'venue','venueHint'],[privateLocation,'private','privateHint'],[capacity,'capacity'],[price,'price','priceHint']]){
        input.closest("label").firstChild.nodeValue=t(key);
        if(hint)input.placeholder=t(hint);
      }
      for(const option of category.options)option.textContent=R.category(option.value);
  }
  let translateForm;
  function form(){
    const wrap=R.node('section',null,'radar-card');
    const heading=R.node('h1',t('title')),intro=R.node('p',t('intro'));
    wrap.append(heading,intro);
    if(!authenticated){wrap.append(R.node('p',t('login')));$('radar-list').replaceChildren(wrap);return;}
    const f=R.node('form',null,'radar-form');wrap.append(f);
    const field=(label,tag,type,max,hint)=>{
      const l=R.node('label',label),i=R.node(tag);if(type)i.type=type;if(max)i.maxLength=max;if(hint)i.placeholder=hint;
      l.append(i);f.append(l);return i;
    };
    const photo=photoPicker();f.append(photo.box);
    let createdId=null;
    const name=field(t('name'),'input','text',200,t('nameHint'));name.required=true;name.minLength=3;
    const description=field(t('description'),'textarea',null,3000,t('descriptionHint'));description.required=true;description.minLength=10;
    const category=field(t('category'),'select');for(const c of R.categories){const o=R.node('option',R.category(c));o.value=c;category.append(o);}category.value='board_games_and_social';
    const date=field(t('date'),'input','datetime-local');date.required=true;
    const venue=field(t('venue'),'input','text',200,t('venueHint'));venue.required=true;venue.minLength=2;attachAddressSuggestions(venue);
    const privateLocation=field(t('private'),'textarea',null,500,t('privateHint'));attachAddressSuggestions(privateLocation);
    const capacity=field(t('capacity'),'input','number');capacity.min=2;capacity.max=50;capacity.step=1;capacity.value=6;capacity.required=true;
    const price=field(t('price'),'input','number');price.min=0;price.max=1000000000;price.step='any';price.placeholder=t('priceHint');
    f.append(R.node('p',t('joinInfo'),'radar-muted'));
    const submit=decorateButton(R.node('button',t('publish')),'paperPlane','purple');submit.type='submit';f.append(submit);
    const requestId=crypto.randomUUID();
    f.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!f.reportValidity())return;busy=true;submit.disabled=true;R.loading($('radar-status'));
      try{
        const imageData=await photo.read();
        const starts_at=`${date.value}:00+05:00`;
        const result=createdId?{id:createdId}:await UyDosh.communityEvent('',{method:'POST',body:{request_id:requestId,title:name.value.trim(),description:description.value.trim(),category:category.value,starts_at,venue:venue.value.trim(),private_location:privateLocation.value.trim()||null,capacity:Number(capacity.value),price:price.value===''?null:{amount:Number(price.value),currency:'UZS'}}});
        createdId=result.id;
        if(imageData){try{await UyDosh.communityEvent(`/${result.id}/photo`,{method:'POST',body:{imageData}});}catch{note(pt('error'));busy=false;submit.disabled=false;return;}}
        location.href=`/telegram/gathering.html?id=${encodeURIComponent(result.id)}`;
      }catch{note(t('error'));busy=false;submit.disabled=false;}
    });
    translateForm=()=>{
      heading.textContent=t('title');
      intro.textContent=t('intro');
      translateFields({name,description,category,date,venue,privateLocation,capacity,price});
      submit.previousElementSibling.textContent=t('joinInfo');
      submit.lastChild.nodeValue=t('publish');
      photo.translate();
    };
    $('radar-list').replaceChildren(wrap);
  }
  function eventFields(source){
    const starts=String(source.starts_at||'');
    const local=starts.includes('T')?starts.slice(0,16):'';
    return {
      title:String(source.title||'').trim(),
      description:String(source.description||'').trim(),
      category:source.category,
      starts_at:local?`${local}:00+05:00`:'',
      venue:String(source.venue||'').trim(),
      private_location:String(source.private_location||'').trim()||null,
      capacity:Number(source.capacity),
      price:source.price?.amount==null||source.price?.amount===''?null:{amount:Number(source.price.amount),currency:'UZS'},
    };
  }
  async function editForm(){
    if(busy||!event)return;
    busy=true;
    let source=event;
    try{
      const fresh=await UyDosh.communityEvent('/'+id);
      if(fresh?.is_owner){source=fresh;event=fresh;}
    }catch{}
    finally{busy=false;}
    if(!event)return;
    const wrap=R.node('section',null,'radar-card');
    wrap.append(R.node('h1',t('editTitle')));
    const f=R.node('form',null,'radar-form');wrap.append(f);
    const field=(label,tag,type,max,hint)=>{
      const l=R.node('label',label),i=R.node(tag);if(type)i.type=type;if(max)i.maxLength=max;if(hint)i.placeholder=hint;
      l.append(i);f.append(l);return i;
    };
    const name=field(t('name'),'input','text',200,t('nameHint'));name.required=true;name.minLength=3;name.value=source.title||'';
    const description=field(t('description'),'textarea',null,3000,t('descriptionHint'));description.required=true;description.minLength=10;description.value=source.description||'';
    const category=field(t('category'),'select');
    for(const c of R.categories){const o=R.node('option',R.category(c));o.value=c;category.append(o);}
    if(R.categories.includes(source.category))category.value=source.category;
    const date=field(t('date'),'input','datetime-local');date.required=true;date.value=String(source.starts_at||'').slice(0,16);
    const venue=field(t('venue'),'input','text',200,t('venueHint'));venue.required=true;venue.minLength=2;venue.value=source.venue||'';attachAddressSuggestions(venue);
    const privateLocation=field(t('private'),'textarea',null,500,t('privateHint'));privateLocation.value=source.private_location||'';attachAddressSuggestions(privateLocation);
    const taken=Math.max(0,Number(source.capacity)-1-Number(source.spots_left));
    const capacity=field(t('capacity'),'input','number');capacity.min=Math.max(2,taken+1);capacity.max=50;capacity.step=1;capacity.required=true;capacity.value=source.capacity??6;
    const price=field(t('price'),'input','number');price.min=0;price.max=1000000000;price.step='any';price.placeholder=t('priceHint');
    if(source.price?.amount!=null)price.value=source.price.amount;
    const save=decorateButton(R.node('button',t('save')),'check','green');save.type='submit';
    const cancel=decorateButton(R.node('button',t('cancel'),'radar-edit-cancel'),'xCircle','red');cancel.type='button';
    cancel.addEventListener('click',()=>{if(!busy)render();});
    f.append(save,cancel);
    f.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!f.reportValidity())return;busy=true;save.disabled=true;R.loading($('radar-status'));
      try{
        const body={...eventFields({title:name.value,description:description.value,category:category.value,starts_at:`${date.value}:00+05:00`,venue:venue.value,private_location:privateLocation.value,capacity:capacity.value,price:price.value===''?null:{amount:price.value}}),expected_revision:event.revision};
        await UyDosh.communityEvent(`/${id}`,{method:'POST',body});
        busy=false;await load();
      }catch{note(t('error'));busy=false;save.disabled=false;}
    });
    translateForm=()=>{
      wrap.firstChild.textContent=t('editTitle');
      translateFields({name,description,category,date,venue,privateLocation,capacity,price});
      save.lastChild.nodeValue=t('save');
      cancel.lastChild.nodeValue=t('cancel');
    };
    $('radar-list').replaceChildren(wrap);note('');
  }
  function ownAvatar(url){
    const value=String(url||'').trim();
    return value.startsWith('/images/')?value:'';
  }
  function participantPhoto(r){
    const uploaded=ownAvatar(r.avatar_url);
    if(uploaded)return UyDosh.photoUrl(uploaded);
    const handle=String(r.telegram_username||r.telegram||'').trim().replace(/^@+/,'');
    const viaHandle=handle&&typeof UyDosh.telegramAvatarUrl==='function'?UyDosh.telegramAvatarUrl(handle):'';
    if(viaHandle)return viaHandle;
    const stored=String(r.telegram_avatar_url||r.avatar_url||'').trim();
    return stored?UyDosh.photoUrl(stored):'';
  }
  async function attachParticipantPhotos(requests){
    const pending=requests.filter(r=>r?.user_id&&!ownAvatar(r.avatar_url)&&!String(r.telegram_username||r.telegram||'').trim());
    await Promise.all(pending.map(async r=>{
      try{
        const profile=await UyDosh.fetchProfile(r.user_id);
        if(!profile)return;
        if(!r.avatar_url)r.avatar_url=profile.avatar_url||'';
        if(!r.telegram_avatar_url)r.telegram_avatar_url=profile.telegram_avatar_url||'';
        if(!r.telegram_username)r.telegram_username=String(profile.telegram||'').replace(/^@+/,'');
      }catch{}
    }));
  }
  async function attachOrganizerPhoto(item){
    const person={
      name:item.owner_name,
      user_id:item.owner_user_id||(item.is_owner?UyDosh.getSessionUserId?.():null),
      avatar_url:item.owner_avatar_url||'',
      telegram_avatar_url:item.owner_telegram_avatar_url||'',
      telegram_username:item.owner_telegram_username||'',
    };
    if(person.user_id&&!ownAvatar(person.avatar_url)&&!String(person.telegram_username||'').trim()){
      try{
        const profile=await UyDosh.fetchProfile(person.user_id);
        if(profile){
          if(!person.avatar_url)person.avatar_url=profile.avatar_url||'';
          if(!person.telegram_avatar_url)person.telegram_avatar_url=profile.telegram_avatar_url||'';
          if(!person.telegram_username)person.telegram_username=String(profile.telegram||'').replace(/^@+/,'');
          if(profile.name)person.name=profile.name;
        }
      }catch{}
    }
    if(item.is_owner&&!participantPhoto(person)){
      const tgUser=window.Telegram?.WebApp?.initDataUnsafe?.user;
      if(tgUser?.photo_url)person.telegram_avatar_url=tgUser.photo_url;
      if(!person.telegram_username&&tgUser?.username)person.telegram_username=tgUser.username;
    }
    item._owner=person;
  }
  function avatarNode(person){
    const name=String(person?.name||'').trim();
    const avatar=R.node('span',null,'group-request-avatar');
    avatar.setAttribute('aria-hidden','true');
    avatar.append(R.node('span',(Array.from(name)[0]||'?').toLocaleUpperCase()));
    const src=participantPhoto(person||{});
    if(src){
      const img=R.node('img');img.alt='';img.referrerPolicy='no-referrer';img.src=src;
      img.addEventListener('error',()=>img.remove());avatar.append(img);
    }
    return avatar;
  }
  function participantRow(r,open){
    const name=String(r.name||'').trim();
    const row=R.node('article',null,'group-request-card');
    row.append(avatarNode(r));
    const body=R.node('div',null,'group-request-body');
    const line=R.node('div',null,'group-request-row');
    line.append(R.node('div',name,'group-request-name'));
    if(open){
      const controls=R.node('div',null,'group-request-actions');
      if(r.status==='pending')controls.append(button(t('approve'),()=>mutate(`/${id}/requests/${r.user_id}`,{decision:'approved'}),'','checkCircle','green'));
      controls.append(button(t(r.status==='approved'?'remove':'reject'),()=>mutate(`/${id}/requests/${r.user_id}`,{decision:'rejected'}),'',r.status==='approved'?'personMinus':'xCircle','red'));
      line.append(controls);
    }
    body.append(line,R.node('p',t(r.status==='approved'?'confirmed':'waiting'),'group-request-note'));
    row.append(body);
    return row;
  }
  function spotsLabel(){
    const left=Number(event.spots_left);
    const total=Number(event.capacity)-1;
    const lang=UyDosh.getLang?.()||'ru';
    if(lang==='en')return `${left} of ${total} places left`;
    if(lang==='uz')return `${left} ta böş joy, jami ${total}`;
    return `свободных мест ${left} из ${total}`;
  }
  function organizerRow(){
    const owner=event._owner||{name:event.owner_name};
    const row=R.node('article',null,'group-request-card');
    row.append(avatarNode(owner));
    const body=R.node('div',null,'group-request-body');
    const line=R.node('div',null,'group-request-row');
    const handle=String(owner.telegram_username||owner.telegram||'').trim().replace(/^@+/,'');
    const name=owner.name||t('organizer');
    const nameEl=handle?R.node('a',name,'group-request-name'):R.node('div',name,'group-request-name');
    if(handle){
      const href=typeof UyDosh.telegramUserUrl==='function'?UyDosh.telegramUserUrl(handle):`https://t.me/${encodeURIComponent(handle)}`;
      nameEl.href=href;nameEl.rel='noopener noreferrer';
      nameEl.addEventListener('click',ev=>{
        const tg=window.Telegram?.WebApp;
        if(!href||typeof tg?.openTelegramLink!=='function')return;
        ev.preventDefault();tg.openTelegramLink(href);
      });
    }
    line.append(nameEl,R.node('span',t('organizer'),'group-role-badge'));
    body.append(line);row.append(body);
    return row;
  }
  function peopleBlock(open){
    const section=R.node('section',null,'group-section');
    const head=R.node('div',null,'group-section-head');
    if(event.can_manage)head.append(R.node('h2',t('requests')));
    const meta=R.node('div',null,'group-section-meta');
    meta.append(R.node('span',spotsLabel(),'group-section-spots'));
    head.append(meta);section.append(head);
    const list=R.node('div',null,'group-requests');
    list.append(organizerRow());
    if(event.can_manage&&event.requests?.length){
      for(const r of event.requests)list.append(participantRow(r,open));
    }
    section.append(list);
    if(event.can_manage&&!event.requests?.length)section.append(R.node('p',t('empty'),'group-section-status'));
    return section;
  }
  function detailTabButton(key,label,iconName){
    const tab=R.node('button',null,'view-tab');
    tab.type='button';
    tab.dataset.gatheringTab=key;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-selected',String(detailTab===key));
    tab.setAttribute('data-haptic','selection');
    const icon=R.node('span',null,'view-tab-icon');
    icon.setAttribute('aria-hidden','true');
    icon.innerHTML=UyDosh.iconChrome?.(iconName)||'';
    tab.append(icon,R.node('span',label));
    tab.addEventListener('click',()=>{
      if(detailTab===key)return;
      detailTab=key;
      render();
    });
    return tab;
  }
  function render(){
    translateForm=null;
    const panel=R.node('section','','gathering-detail');
    const tabs=R.node('div',null,'view-tabs gathering-tabs');
    tabs.setAttribute('role','tablist');
    tabs.append(detailTabButton('about',t('about'),'list'),detailTabButton('people',t('people'),'users'));
    const about=R.node('div',null,'gathering-tab');
    const people=R.node('div',null,'gathering-tab');
    about.hidden=detailTab!=='about';
    people.hidden=detailTab!=='people';
    const card=R.card(event,true);about.append(card);
    if(event.is_owner&&event.status==='published')coverEdit(card);
    if(event.private_location)about.append(R.node('h2',t('address')),R.node('p',event.private_location,'radar-gathering-description'));
    const open=event.status==='published'&&Date.parse(event.starts_at)>Date.now();
    people.append(peopleBlock(open));
    const actions=R.node('div',null,'radar-actions');
    if(!open)about.append(R.node('p',t('closed')));
    else if(!authenticated)about.append(R.node('p',t('login')));
    else if(!event.is_owner){
      if(['pending','approved'].includes(event.my_status)){
        about.append(R.node('p',t(event.my_status)));
        actions.append(button(t('leave'),()=>mutate(`/${id}/leave`,{}),'','personMinus','red'));
      }else if(event.my_status==='rejected')about.append(R.node('p',t('rejected')));
      else if(event.spots_left>0){about.append(R.node('p',t('joinInfo')));actions.append(button(t('join'),()=>mutate(`/${id}/join`,{}),'','users','purple'));}
      else about.append(R.node('p',t('full')));
    }
    if(actions.childElementCount)about.append(actions);
    if(event.is_owner&&event.status==='published')about.append(button(t('edit'),()=>editForm(),'radar-edit-event','pencil','blue'));
    if(event.can_delete||event.can_manage){
      if(event.status==='published')about.append(button(R.t('deleteEvent'),async()=>{
        if(busy||!confirm(t('removeConfirm')))return;busy=true;
        try{await UyDosh.communityEvent(`/${id}/withdraw`,{method:'POST',body:{expected_revision:event.revision}});event=null;$('radar-list').replaceChildren();note(t('saved'));}
        catch{note(t('error'));}finally{busy=false;}
      },'radar-delete-event','trash','red'));
    }
    about.append(button(t('share'),copyGatheringLink,'radar-share-event','share','purple'));
    if(event.conversation_id){
      const href=UyDosh.chatPageUrl(event.conversation_id,{backTo:`${location.pathname}${location.search}`});
      const chat=decorateButton(R.node('a',UyDosh.t('detail.group.openChat'),'radar-event-chat'),'chatBubble','purple');
      chat.href=href;
      const chatRow=R.node('div',null,'radar-actions');
      chatRow.append(chat);
      people.append(chatRow);
    }
    panel.append(tabs,about,people);
    $('radar-list').replaceChildren(panel);
  }
  async function load(){
    R.loading($('radar-status'));$('radar-retry').hidden=true;
    try{
      if(create){form();note('');return;}
      if(!/^[1-9]\d*$/.test(id||''))throw {status:404};
      const language=typeof getLang==='function'?getLang():'ru';
      event=await (authenticated?UyDosh.communityEvent('/'+id,{params:{language}}):UyDosh.communityEventPublic(id));
      if(Array.isArray(event?.requests))await attachParticipantPhotos(event.requests);
      await attachOrganizerPhoto(event);
      render();note('');
    }catch(e){note(e.status===404?R.t('missing'):t('error'));$('radar-retry').hidden=e.status===404;}
  }
  $('radar-retry').addEventListener('click',load);
  document.addEventListener('uydosh:langchange',()=>{if(translateForm)translateForm();else load();});
  (async()=>{
    UyDosh.initTelegramMiniApp?.();
    const back=window.Telegram?.WebApp?.BackButton;
    back?.show();
    back?.onClick(()=>{ UyDosh.haptic.light();location.href='/telegram/events.html';});
    try{authenticated=!!await UyDosh.ensureTelegramMiniAppSession?.();}catch{}
    await load();
  })();
})();
