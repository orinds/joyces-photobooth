"use strict";

(() => {
  const $ = id => document.getElementById(id);

  // scnreen names nya filters
  const screens = ["home", "invite", "setup", "select"];

  const filters = {
    none: "none",
    warm: "sepia(.22) saturate(1.2) brightness(1.03)",
    mono: "grayscale(1)",
    pink: "sepia(.12) saturate(1.35) hue-rotate(320deg) brightness(1.04)",
    dream: "saturate(.8) brightness(1.1) contrast(.9)",
    vintage: "sepia(.42) contrast(.92) saturate(.82)"
  };

  // THE SESSIONS.
  let stream = null;
  let recorder = null;
  let videoChunks = [];
  let videoUrl = null;
  let photos = [];
  let selected = new Set();
  let instax = null;
  let filter = "none";
  let layout = 3;
  let busy = false;

  // SA START NI SHA NAVIGATION PARA SA INV AND OR SOLO
  function setStep(step){
    document.querySelectorAll("[data-step]").forEach(b=>b.classList.toggle("active",b.dataset.step===step));
  }
  function show(id){screens.forEach(s=>$(s).classList.toggle("active",s===id));
    if(id==="setup"){
      setStep("camera");
      if(stream){$("feed").srcObject=stream;}
    }
    if(id==="select"){
      setStep("pick");
      renderDesign();
      renderVideo();
    }
    window.scrollTo({top:0,behavior:"smooth"});
  }
  document.querySelectorAll("[data-step]").forEach(b=>b.addEventListener("click",()=>{
    const step=b.dataset.step;
    if(step==="pick"){
      if(!photos.length){alert("Capture your 10 photos first, then you can open Pick & Create.");return;}
      show("select");
    }else{
      show("setup");
      setStep(step);
      if(step==="capture"){
        const target=$("captureProgress").classList.contains("hidden")?($("startCapture").classList.contains("hidden")?$("enableCamera"):$("startCapture")):$("captureProgress");
        target.scrollIntoView({behavior:"smooth",block:"center"});
      }else $("mirrorMode").scrollIntoView({behavior:"smooth",block:"center"});
    }
  }));
  document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>{if(!busy)show(b.dataset.back)}));

  $("solo").onclick=()=>show("setup");

  $("duo").onclick=()=>show("invite");

  $("localDuo").onclick=()=>show("setup");

  $("makeInvite").onclick=()=>{
    const code=Math.random().toString(36).slice(2,8).toUpperCase();

    const url=new URL(location.href);
    url.searchParams.set("booth",code);
    url.searchParams.set("join","1");

    $("inviteUrl").value=url.href;
    $("inviteOut").classList.remove("hidden");

    const note=document.querySelector("#invite .notice");

    if(location.protocol==="file:" || ["localhost","127.0.0.1"].includes(location.hostname)) {
      note.textContent="This is a local preview link and will not open for someone on another device. Publish this website to an HTTPS hosting service first, then create and share the invitation link. This demo link opens the invite screen only; live camera synchronization needs a backend and real-time signaling.";

    } else {
      note.textContent="Share this link to open the invitation screen. This demo does not yet pair or synchronize cameras between devices; that requires a backend and real-time signaling.";

    }
  };

  $("copyInvite").onclick=async()=>{try{await navigator.clipboard.writeText($("inviteUrl").value);
      $("copyInvite").textContent="Copied ✓"}catch(e){$("inviteUrl").select();
      $("copyInvite").textContent="Select the link and copy it."}};

  $("shareInvite").onclick=async()=>{if(navigator.share){try{await navigator.share({title:"Join my SNAPTOGETHER booth",text:"Come take photo strips with me ♡",url:$("inviteUrl").value})}catch(e){}}else $("copyInvite").click()};

  if(new URLSearchParams(location.search).has("join")){show("invite");
    document.querySelector("#invite h1").innerHTML="You’re invited.<br><i>Come on in.</i>";
  }
  // PARA CAMERA NI ANG ALL
  function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());
      stream=null} $("feed").srcObject=null;
  }
  async function enableCamera(){
    if(!navigator.mediaDevices?.getUserMedia){$("captureStatus").textContent="Camera access needs a modern browser and a secure context (HTTPS or localhost).";
      return}
    stopCamera();

    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:$("facing").value,width:{ideal:1280},height:{ideal:960}},audio:$("recordVideo").checked});

      $("feed").srcObject=stream;
      $("feed").style.filter=filters[filter];
      $("feed").style.transform=$("mirrorMode").value==="mirrored"?"scaleX(-1)":"none";
      $("cameraPrompt").classList.add("hidden");
      $("enableCamera").classList.add("hidden");
      $("startCapture").classList.remove("hidden");
      $("captureStatus").textContent="Camera ready! Find your light and get comfy.";

    }catch(e){$("captureStatus").textContent="Camera access failed. Allow permission in your browser and try again. Use HTTPS or localhost.";
    }
  }
  $("enableCamera").onclick=enableCamera;

  $("facing").onchange=()=>{if(stream)enableCamera()};
  $("mirrorMode").onchange=()=>{$("feed").style.transform=$("mirrorMode").value==="mirrored"?"scaleX(-1)":"none"};
  $("recordVideo").onchange=()=>{if(stream)enableCamera()};

  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

  function snap(){
    const v=$("feed");
    if(!v.videoWidth)throw Error("Camera is still loading.");

    const c=document.createElement("canvas");
    c.width=v.videoWidth;
    c.height=v.videoHeight;

    const ctx=c.getContext("2d");

    if($("mirrorMode").value==="mirrored"){ctx.translate(c.width,0);
      ctx.scale(-1,1)}
    ctx.filter=filters[filter];
    ctx.drawImage(v,0,0,c.width,c.height);
    return c.toDataURL("image/jpeg",.92);

  }
  async function capture(){
    if(busy||!stream)return;
    busy=true;
    photos=[];
    selected.clear();
    $("startCapture").disabled=true;
    $("captureProgress").classList.remove("hidden");
    $("countdown").classList.remove("hidden");
    videoChunks=[];

    if($("recordVideo").checked&&window.MediaRecorder){try{recorder=new MediaRecorder(stream);
        recorder.ondataavailable=e=>{if(e.data?.size)videoChunks.push(e.data)};
        recorder.start(250)}catch(e){recorder=null}}
    try{
      for(let i=0;i<10;i++){
        for(let n=3;n>=1;n--){$("countdown").textContent=n;
          $("progressLabel").textContent=`Photo ${i+1} of 10 · Get ready!`;
          await wait(1000)}
        $("countdown").textContent="✦";
        await wait(180);
        photos.push(snap());

        $("progressFill").style.width=`${(i+1)*10}%`;
        $("progressLabel").textContent=`Captured ${i+1} of 10 — looking good!`;

        $("countdown").classList.add("hidden");
        if(i<9){await wait(800);
          $("countdown").classList.remove("hidden")}
      }
    }catch(e){$("captureStatus").textContent="Capture stopped: "+e.message;
      busy=false;
      $("countdown").classList.add("hidden");
      $("startCapture").disabled=false;
      return}
    if(recorder&&recorder.state!=="inactive")await new Promise(resolve=>{recorder.addEventListener("stop",resolve,{once:true});
      recorder.stop()});

    if(videoChunks.length)videoUrl=URL.createObjectURL(new Blob(videoChunks,{type:videoChunks[0].type||"video/webm"}));

    selected=new Set([0,1,2]);
    instax=0;
    busy=false;
    $("startCapture").disabled=false;
    $("videoStatus").textContent=videoUrl?"READY":"OFF";
    renderGallery();
    renderInstaxGallery();
    show("select");

  }
  $("startCapture").onclick=capture;


  // HERE KAY KNG ASA KA MAG PILI PHOTO TYPE OG FILTERS
  function setFilter(f){filter=f;
    document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter===f));
    $("feed").style.filter=filters[f];
    renderGallery();
    renderDesign();
  }
  document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>setFilter(b.dataset.filter));

  function renderGallery(){
    const g=$("gallery");
    g.innerHTML="";

    photos.forEach((src,i)=>{const b=document.createElement("button");
      b.className="photo"+(selected.has(i)?" selected":"");
      b.setAttribute("aria-label",`Photo ${i+1}${selected.has(i)?", selected":""}`);

      const im=document.createElement("img");
      im.src=src;
      im.style.filter=filters[filter];
      const n=document.createElement("span");
      n.className="num";
      n.textContent=String(i+1).padStart(2,"0");
      b.append(im,n);

      if(selected.has(i)){const ck=document.createElement("span");
        ck.className="check";
        ck.textContent="✓";
        b.append(ck)}
      b.onclick=()=>{if(selected.has(i))selected.delete(i);
        else if(selected.size<layout)selected.add(i);
        else {alert(`Your ${layout}-photo layout uses ${layout} photos. Unselect one first, or choose a larger layout.`);return}
        $("pickedCount").textContent=selected.size;
        renderGallery();
        renderInstaxGallery();
        renderDesign()};
      g.append(b);

    });
    $("pickedCount").textContent=selected.size;

  }
  function renderInstaxGallery(){
    const g=$("instaxGallery");
    g.innerHTML="";

    photos.forEach((src,i)=>{const b=document.createElement("button");
      b.className="photo"+(instax===i?" selected":"");
      b.setAttribute("aria-label",`Use photo ${i+1} for Instax`);
      const im=document.createElement("img");
      im.src=src;
      im.style.filter=filters[filter];
      b.append(im);
      b.onclick=()=>{instax=i;
        renderInstaxGallery();
        renderDesign()};
      g.append(b)});

    $("instaxLabel").textContent=instax===null?"Select a photo for your Instax print.":`Instax favorite: photo ${instax+1}`;

  }
  $("retake").onclick=()=>{photos=[];
    selected.clear();
    show("setup");
    $("captureStatus").textContent="Enable your camera to try again."};

  document.querySelectorAll(".layout-choice").forEach(b=>b.onclick=()=>{layout=Number(b.dataset.layout);
    document.querySelectorAll(".layout-choice").forEach(x=>x.classList.toggle("active",x===b));
    // Keep the chosen photos if possible; trim only if the new layout holds fewer.
    if(selected.size>layout)selected=new Set(Array.from(selected).sort((a,b)=>a-b).slice(0,layout));
    $("pickedCount").textContent=selected.size;
    renderGallery();
    renderDesign()});
  let instaxAdded=false;
  $("addInstax").onclick=()=>{
    instaxAdded=!instaxAdded;
    $("instaxOptions").classList.toggle("hidden",!instaxAdded);
    $("instaxPreviewWrap").classList.toggle("hidden",!instaxAdded);
    $("downloadInstax").classList.toggle("hidden",!instaxAdded);
    $("addInstax").textContent=instaxAdded?"− Remove Instax":"＋ Add an Instax";
    $("addInstax").setAttribute("aria-expanded",String(instaxAdded));
    renderDesign();
  };

  $("stripStyle").onchange=renderDesign;
  $("instaxStyle").onchange=renderDesign;
  function resetSession(){
    stopCamera();
    if(recorder&&recorder.state!=="inactive"){try{recorder.stop()}catch(e){}}
    if(videoUrl){URL.revokeObjectURL(videoUrl);videoUrl=null}
    photos=[];
    selected.clear();
    instax=null;
    instaxAdded=false;
    videoChunks=[];
    recorder=null;
    busy=false;
    filter="none";
    layout=3;
    $("instaxOptions").classList.add("hidden");
    $("instaxPreviewWrap").classList.add("hidden");
    $("downloadInstax").classList.add("hidden");
    $("addInstax").textContent="＋ Add an Instax";
    $("addInstax").setAttribute("aria-expanded","false");
    $("captureProgress").classList.add("hidden");
    $("progressFill").style.width="0%";
    $("countdown").classList.add("hidden");
    $("startCapture").disabled=false;
    $("startCapture").classList.add("hidden");
    $("enableCamera").classList.remove("hidden");
    $("cameraPrompt").classList.remove("hidden");
    $("feed").style.filter="none";
    $("feed").style.transform="none";
    $("captureStatus").textContent="Enable your camera to start a new session.";
    $("pickedCount").textContent="0";
    $("videoStatus").textContent="OFF";
    $("gallery").innerHTML="";
    $("instaxGallery").innerHTML="";
    $("printPreview").innerHTML='<div class="muted">Choose photos to see your print.</div>';
    $("instaxPreview").innerHTML="";
    $("stripStyle").value="vintage_camera";
    $("instaxStyle").value="ocean";
    document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter==="none"));
    document.querySelectorAll(".layout-choice").forEach(b=>b.classList.toggle("active",b.dataset.layout==="3"));
    $("mirrorMode").value="normal";
    show("home");
  }
  $("backMainPage").onclick=()=>{if(!busy)resetSession()};

  // Photo strip and Instax canvas rendering.
  function canvasBase(w,h,color){const c=document.createElement("canvas");
    c.width=w;
    c.height=h;
    const ctx=c.getContext("2d");
    ctx.fillStyle=color;
    ctx.fillRect(0,0,w,h);
    return c}
  function drawCover(ctx,img,x,y,w,h,flt){ctx.save();
    ctx.filter=flt;
    const scale=Math.max(w/img.width,h/img.height),sw=w/scale,sh=h/scale;
    ctx.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);
    ctx.restore()}
  function stripColor(){
    const style=$("stripStyle").value;
    return style==="pink"?"#f2c8c0":style==="dark"?"#332821":style==="newspaper"?"#eee9dc":style==="receipt"?"#fffdf2":style==="polaroid"?"#fffdf8":"#fffaf0";
  }
  function chosenPhotos(){return Array.from(selected).sort((a,b)=>a-b).slice(0,layout)}
  function makeStripCanvas(){
    const chosen=chosenPhotos(),w=500,pad=27,gap=13,imgH=Math.round((w-pad*2-gap*(layout-1))/layout);

    const c=canvasBase(w,pad*2+layout*imgH+gap*(layout-1)+70,stripColor()),ctx=c.getContext("2d");

    const images=chosen.map(i=>{const im=new Image();
      im.src=photos[i];
      return im});

    images.forEach((im,j)=>{if(im.complete)drawCover(ctx,im,pad,pad+j*(imgH+gap),w-pad*2,imgH,filters[filter])});


    return c;

  }
  function makeInstaxCanvas(){
    const c=canvasBase(700,830,"#fffdf7"),ctx=c.getContext("2d");

    if(instax!==null&&photos[instax]){const im=new Image();
      im.src=photos[instax];
      if(im.complete)drawCover(ctx,im,32,32,636,636,filters[filter]);
    }
    return c;

  }

  const designAssets = {
    story: "assets/strip-story-today.jpg",
    summer: "assets/strip-summer-receipt.jpg",
    ocean: "assets/ocean_polaroid_frame.png",
    spiderman: "assets/spiderman_polaroid_frame.png",
    heart: "assets/heart_polaroid_frame.png"
  };

  function loadImage(src){
    return new Promise((resolve,reject)=>{
      const im=new Image();
      im.onload=()=>resolve(im);
      im.onerror=()=>reject(new Error("Could not load design asset: "+src));
      im.src=src;
    });
  }
  function photoCrop(ctx, im, x,y,w,h){
    ctx.save();
    ctx.filter=filters[filter]||"none";
    const scale=Math.max(w/im.width,h/im.height);
    const sw=w/scale, sh=h/scale;
    ctx.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,w,h);
    ctx.restore();
  }
  function drawPhotoFrame(ctx, im, x,y,w,h, border=true){
    if(border){ctx.fillStyle="#fff";ctx.fillRect(x-3,y-3,w+6,h+6);}
    photoCrop(ctx,im,x,y,w,h);
  }
  function fitCanvasPreview(canvas, target){
    target.innerHTML="";
    target.style.display="flex";
    target.style.justifyContent="center";
    target.style.alignItems="flex-start";
    target.style.height="auto";
    target.style.minHeight="0";
    target.style.overflow="visible";

    const image=document.createElement("img");
    image.src=canvas.toDataURL("image/png");
    image.alt="Preview using the selected original print design";
    image.width=canvas.width;
    image.height=canvas.height;
    image.style.setProperty("display","block","important");
    image.style.setProperty("width","100%","important");
    image.style.setProperty("height","auto","important");
    image.style.setProperty("max-width","440px","important");
    image.style.setProperty("max-height","none","important");
    image.style.setProperty("aspect-ratio","auto","important");
    image.style.setProperty("object-fit","contain","important");
    image.style.setProperty("flex","0 1 auto","important");
    image.style.setProperty("margin","0 auto","important");
    image.style.setProperty("box-shadow","0 8px 24px #33282122");
    target.append(image);
  }


  // Photo-window coordinates are measured from the transparent openings in
  // the nine supplied 3/4/6-frame artwork overlays. Photos are drawn first;
  // the original artwork is then composited above them to preserve its borders.
  const stripTemplates = {
    vintage_camera: {
      3: {file:"assets/vintage_camera_3_strips.png", slots:[[156,351,229,214],[156,616,229,214],[156,881,229,214]]},
      4: {file:"assets/vintage_camera_4_strips.png", slots:[[156,501,427,517],[618,501,427,517],[156,1053,427,517],[618,1053,427,517]]},
      6: {file:"assets/vintage_camera_6_strips.png", slots:[[156,501,427,333],[618,501,427,333],[156,869,427,333],[618,869,427,333],[156,1237,427,333],[618,1237,427,333]]}
    },
    raw_memories: {
      3: {file:"assets/raw_memories_3_strips.png", slots:[[157,332,227,212],[157,602,227,212],[157,872,227,212]]},
      4: {file:"assets/raw_memories_4_strips.png", slots:[[155,455,431,513],[615,455,431,513],[155,997,431,513],[615,997,431,513]]},
      6: {file:"assets/raw_memories_6_strips.png", slots:[[155,455,431,332],[615,455,431,332],[155,816,431,332],[615,816,431,332],[155,1177,431,332],[615,1177,431,332]]}
    },
    special_day: {
      3: {file:"assets/special_day_3_strips.png", slots:[[157,332,227,212],[157,602,227,212],[157,872,227,212]]},
      4: {file:"assets/special_day_4_strips.png", slots:[[155,500,432,482],[614,500,432,482],[155,1009,432,482],[614,1009,432,482]]},
      6: {file:"assets/special_day_6_strips.png", slots:[[155,500,432,312],[614,500,432,312],[155,839,432,312],[614,839,432,312],[155,1178,432,312],[614,1178,432,312]]}
    }
  };

  async function buildStripCanvas(){
    const style=$("stripStyle").value;
    const chosen=chosenPhotos();
    if(chosen.length!==layout)throw new Error(`Select exactly ${layout} photos.`);

    const template=stripTemplates[style]?.[layout];
    if(!template)throw new Error("That photo design is not available for this layout.");

    const overlay=await loadImage(template.file);
    const slots=template.slots.map(([x,y,w,h])=>({x,y,w,h}));
    if(slots.length!==layout || slots.some(s=>s.x<0||s.y<0||s.x+s.w>overlay.width||s.y+s.h>overlay.height)){
      throw new Error(`The ${style} ${layout}-photo slot map is invalid.`);
    }

    const images=await Promise.all(chosen.map(i=>loadImage(photos[i])));
    const canvas=canvasBase(overlay.naturalWidth||overlay.width,overlay.naturalHeight||overlay.height,"#fff");
    const ctx=canvas.getContext("2d");

    // Put each captured image into its transparent window, cropping to fill.
    slots.forEach((slot,index)=>{
      ctx.save();
      ctx.beginPath();
      ctx.rect(slot.x,slot.y,slot.w,slot.h);
      ctx.clip();
      photoCrop(ctx,images[index],slot.x,slot.y,slot.w,slot.h);
      ctx.restore();
    });
    // The transparent PNG sits on top, retaining its complete original artwork.
    ctx.drawImage(overlay,0,0,canvas.width,canvas.height);
    return canvas;
  }

  async function buildInstaxCanvas(){
    if(instax===null||!photos[instax]) throw new Error("Choose a photo for your Instax print.");
    const design=$("instaxStyle").value;
    const bg=await loadImage(designAssets[design]||designAssets.ocean);
    const c=canvasBase(bg.width,bg.height,"#fff");
    const ctx=c.getContext("2d");
    const frameDesign=["ocean","spiderman","heart"].includes(design);
    const im=await loadImage(photos[instax]);
    // The photo is placed into the actual blank/photo area of each supplied design.
    if(design==="ocean"){
      drawPhotoFrame(ctx,im,162,240,1374,1410,false);
      ctx.drawImage(bg,0,0,c.width,c.height);
    }else if(design==="spiderman"){
      drawPhotoFrame(ctx,im,126,111,939,939,false);
      ctx.drawImage(bg,0,0,c.width,c.height);
    }else if(design==="heart"){
      drawPhotoFrame(ctx,im,99,102,1038,1062,false);
      ctx.drawImage(bg,0,0,c.width,c.height);
    }
    return c;
  }

  let renderToken=0;
  async function renderDesign(){
    if(!photos.length)return;
    const token=++renderToken;
    try{
      const strip=await buildStripCanvas();
      if(token!==renderToken)return;
      fitCanvasPreview(strip,$("printPreview"));
      if(instaxAdded){
        const instaxCanvas=await buildInstaxCanvas();
        if(token!==renderToken)return;
        $("instaxPreview").innerHTML="";
        fitCanvasPreview(instaxCanvas,$("instaxPreview"));
      }
    }catch(err){
      console.warn("Photobooth preview could not be rendered:",err);
      const target=$("printPreview");
      target.innerHTML="";
      const message=document.createElement("p");
      message.className="muted";
      message.setAttribute("role","alert");
      message.textContent=err.message||"The photo strip preview could not be created. Please try selecting the layout again.";
      target.append(message);
    }
  }

  // Export a rendered canvas as a PNG download.
  function downloadCanvas(canvas, filename){
    if(!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("The download image could not be created.");
    }
    const triggerDownload = (blob) => {
      if(!blob) throw new Error("The browser could not encode the image.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Keep the object URL alive long enough for the browser to start the download.
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    if(typeof canvas.toBlob === "function"){
      canvas.toBlob(triggerDownload, "image/png");
    }else{
      // Fallback for older browsers.
      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  }

  $("downloadStrip").onclick=async()=>{
    try{
      const c=await buildStripCanvas();
      downloadCanvas(c,`joyces-${$("stripStyle").value}-${layout}-photo-strip.png`);
    }catch(e){alert(e.message||"Could not create the photo strip.")}
  };
  $("downloadInstax").onclick=async()=>{
    if(!instaxAdded)return;
    try{
      const c=await buildInstaxCanvas();
      downloadCanvas(c,`joyces-instax-${$("instaxStyle").value}.png`);
    }catch(e){alert(e.message||"Could not create the Instax.")}
  };

  function renderVideo(){const box=$("videoActions");
    box.innerHTML="";
    if(videoUrl){const a=document.createElement("a");
      a.href=videoUrl;
      a.download="snaptogether-behind-the-scenes.webm";
      a.textContent="Download behind-the-scenes video ↓";
      a.className="primary";
      a.style.textDecoration="none";
      box.append(a);
      const v=document.createElement("video");
      v.src=videoUrl;
      v.controls=true;
      v.playsInline=true;
      v.style.width="100%";
      v.style.marginTop="12px";
      v.style.borderRadius="8px";
      box.append(v)}else box.textContent="No video recorded. Enable recording before the next session."}
  if($("startOver"))$("startOver").onclick=resetSession;

  window.addEventListener("beforeunload",stopCamera);

})();
