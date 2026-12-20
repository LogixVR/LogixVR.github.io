
(() => {
  const backend = window.LOGIX_TETRIS_BACKEND || "";
  const launch = document.getElementById("tetris-launch-card");
  const status = document.querySelector(".tetris-status");
  const statusText = document.getElementById("tetris-status-text");
  const game = document.getElementById("tetris-game");
  const canvas = document.getElementById("tetris-board");
  if (!launch || !canvas) return;
  const ctx = canvas.getContext("2d");
  const healthUrl = backend ? backend.replace(/^ws/, "http").replace(/\/$/, "") + "/health" : "";
  const socketUrl = backend ? backend.replace(/^http/, "ws").replace(/\/$/, "") + "/ws" : "";
  let socket = null;
  let gameRunning = false;
  let gameOver = false;
  let score = 0;
  let lines = 0;
  let level = 1;
  let lastDrop = 0;
  let animation = 0;
  let queue = [];
  let current = null;
  let board = Array.from({length:20},()=>Array(10).fill(null));
  const shapes = [
    [[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]
  ];
  const colors = ["#f5f5f5","#a9a9a9","#c7c7c7","#777777","#dedede","#999999","#eeeeee"];
  const copyShape = shape => shape.map(row=>row.slice());
  const updateStats = () => {
    document.getElementById("tetris-score").textContent = score;
    document.getElementById("tetris-lines").textContent = lines;
    document.getElementById("tetris-level").textContent = level;
  };
  const fitText = (value,max=46) => String(value || "").replace(/\s+/g," ").slice(0,max);
  const addFeed = item => {
    const list=document.getElementById("tetris-feed-list");
    const row=document.createElement("div");
    row.className="tetris-feed-item";
    const author=document.createElement("strong");
    author.textContent=fitText(item.author,32);
    const message=document.createElement("span");
    message.textContent=fitText(item.content,100);
    row.append(author,message);
    list.prepend(row);
    while(list.children.length>5) list.lastElementChild.remove();
  };
  const showNext = () => {
    const item=queue[0];
    document.getElementById("tetris-next-author").textContent=item?item.author:"Waiting for chat…";
    document.getElementById("tetris-next-text").textContent=item?item.content:"New Discord messages appear here.";
  };
  const spawn = () => {
    if (!queue.length) { current=null; showNext(); return; }
    const item=queue.shift();
    const index=Math.abs(hash(item.id || item.content))%shapes.length;
    current={shape:copyShape(shapes[index]),x:Math.floor((10-shapes[index][0].length)/2),y:0,color:colors[index],item};
    showNext();
    if (collides(current,0,0)) endGame();
  };
  const hash = value => {let h=0;for(let i=0;i<String(value).length;i++)h=(h*31+String(value).charCodeAt(i))|0;return h;};
  const collides = (piece,dx,dy,shape=piece.shape) => shape.some((row,y)=>row.some((cell,x)=>cell&&(piece.x+x+dx<0||piece.x+x+dx>=10||piece.y+y+dy>=20||(piece.y+y+dy>=0&&board[piece.y+y+dy][piece.x+x+dx]))));
  const merge = () => {
    current.shape.forEach((row,y)=>row.forEach((cell,x)=>{if(cell&&current.y+y>=0)board[current.y+y][current.x+x]={color:current.color,text:current.item.author};}));
    let cleared=0;
    board=board.filter(row=>{if(row.every(Boolean)){cleared++;return false;}return true;});
    while(board.length<20)board.unshift(Array(10).fill(null));
    if(cleared){lines+=cleared;score+=[0,100,300,500,800][cleared]*level;level=1+Math.floor(lines/10);}
    current=null;updateStats();spawn();
  };
  const endGame = () => {gameRunning=false;gameOver=true;document.getElementById("tetris-overlay").hidden=false;document.querySelector("#tetris-overlay strong").textContent="GAME OVER";document.querySelector("#tetris-overlay span").textContent="Score: "+score+" · Press restart to play again.";document.getElementById("tetris-start").textContent="PLAY AGAIN";};
  const rotate = () => {if(!current)return;const rotated=current.shape[0].map((_,i)=>current.shape.map(row=>row[i]).reverse());if(!collides(current,0,0,rotated))current.shape=rotated;};
  const drawCell = (x,y,color) => {const size=30;ctx.fillStyle=color;ctx.fillRect(x*size+1,y*size+1,size-2,size-2);ctx.strokeStyle="rgba(255,255,255,.2)";ctx.strokeRect(x*size+1.5,y*size+1.5,size-3,size-3);};
  const draw = () => {
    ctx.clearRect(0,0,300,600);ctx.fillStyle="#080808";ctx.fillRect(0,0,300,600);
    ctx.strokeStyle="#181818";ctx.lineWidth=1;for(let x=0;x<=10;x++){ctx.beginPath();ctx.moveTo(x*30,0);ctx.lineTo(x*30,600);ctx.stroke();}for(let y=0;y<=20;y++){ctx.beginPath();ctx.moveTo(0,y*30);ctx.lineTo(300,y*30);ctx.stroke();}
    board.forEach((row,y)=>row.forEach((cell,x)=>{if(cell)drawCell(x,y,cell.color);}));
    if(current){current.shape.forEach((row,y)=>row.forEach((cell,x)=>{if(cell)drawCell(current.x+x,current.y+y,current.color);}));}
  };
  const tick = time => {if(gameRunning){if(time-lastDrop>Math.max(90,650-(level-1)*45)){if(current&&!collides(current,0,1))current.y++;else if(current)merge();lastDrop=time;}draw();}animation=requestAnimationFrame(tick);};
  const reset = () => {board=Array.from({length:20},()=>Array(10).fill(null));score=0;lines=0;level=1;queue=[];current=null;gameOver=false;gameRunning=true;updateStats();document.getElementById("tetris-overlay").hidden=true;spawn();draw();};
  const addMessage = item => {if(!item||!item.content)return;queue.push({id:item.id||String(Date.now()),author:fitText(item.author||"Discord user",32),content:fitText(item.content,100)});addFeed(item);showNext();if(gameRunning&&!current)spawn();};
  const connect = () => {if(!socketUrl||socket&&socket.readyState===WebSocket.OPEN)return;socket=new WebSocket(socketUrl);socket.addEventListener("message",event=>{try{const data=JSON.parse(event.data);if(data.type==="message")addMessage(data.message);if(data.type==="status"&&!data.ready)markOffline();}catch(error){}});socket.addEventListener("close",()=>{markOffline();socket=null;});socket.addEventListener("error",()=>{markOffline();});};
  const markOffline = () => {launch.hidden=true;game.hidden=true;status.classList.remove("is-online");status.classList.add("is-offline");statusText.textContent="LOGIX server offline";if(socket&&socket.readyState<2)socket.close();};
  const checkHealth = async () => {
    if(!healthUrl){markOffline();statusText.textContent="Backend not configured";return;}
    try{const response=await fetch(healthUrl,{cache:"no-store",signal:AbortSignal.timeout(3500)});if(!response.ok)throw new Error("offline");const data=await response.json();if(!data.discord_ready)throw new Error("discord offline");launch.hidden=false;status.classList.add("is-online");status.classList.remove("is-offline");statusText.textContent="Discord connected";connect();}
    catch(error){markOffline();}
  };
  document.getElementById("tetris-open").addEventListener("click",()=>{game.hidden=false;game.scrollIntoView({behavior:"smooth",block:"center"});});
  document.getElementById("tetris-close").addEventListener("click",()=>{game.hidden=true;});
  document.getElementById("tetris-start").addEventListener("click",reset);
  document.addEventListener("keydown",event=>{
    if(game.hidden||!gameRunning||!current)return;
    if(["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"," ","x","X"].includes(event.key))event.preventDefault();
    if(event.key==="ArrowLeft"&&!collides(current,-1,0))current.x--;
    if(event.key==="ArrowRight"&&!collides(current,1,0))current.x++;
    if(event.key==="ArrowDown"){if(!collides(current,0,1))current.y++;else merge();score++;updateStats();}
    if(event.key==="ArrowUp"||event.key==="x"||event.key==="X")rotate();
    if(event.key===" "){while(!collides(current,0,1)){current.y++;score+=2;}merge();updateStats();}
    if(event.key.toLowerCase()==="p"){gameRunning=false;document.getElementById("tetris-overlay").hidden=false;document.querySelector("#tetris-overlay strong").textContent="PAUSED";document.querySelector("#tetris-overlay span").textContent="Press start to resume with a fresh board.";}
    draw();
  });
  updateStats();draw();requestAnimationFrame(tick);checkHealth();setInterval(checkHealth,5000);
})();
