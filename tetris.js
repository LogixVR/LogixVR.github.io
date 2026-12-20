(() => {
  const backend = "https://drinkable-stipend-congenial.ngrok-free.dev";
  const launch = document.getElementById("tetris-launch-card");
  const status = document.querySelector(".tetris-status");
  const statusText = document.getElementById("tetris-status-text");
  const game = document.getElementById("tetris-game");
  const canvas = document.getElementById("tetris-board");
  if (!launch || !canvas) return;

  const ctx = canvas.getContext("2d");
  const cellSize = 30;
  const columns = 10;
  const rows = 20;
  const healthUrl = backend.replace(/^ws/, "http").replace(/\/$/, "") + "/health";
  const socketUrl = backend.replace(/^http/, "ws").replace(/\/$/, "") + "/ws";

  let socket = null;
  let gameRunning = false;
  let score = 0;
  let lines = 0;
  let level = 1;
  let lastDrop = 0;
  let queue = [];
  let current = null;
  let board = Array.from({length:rows},()=>Array(columns).fill(null));
  const seenMessages = new Set();
  const colors = ["#f5f5f5","#bdbdbd","#d8d8d8","#929292","#eeeeee","#aaaaaa","#cccccc"];

  const updateStats = () => {
    document.getElementById("tetris-score").textContent = score;
    document.getElementById("tetris-lines").textContent = lines;
    document.getElementById("tetris-level").textContent = level;
  };

  const hash = value => {
    let result = 0;
    for (let i=0;i<String(value).length;i++) result = (result*31+String(value).charCodeAt(i))|0;
    return Math.abs(result);
  };

  const addFeed = item => {
    const list = document.getElementById("tetris-feed-list");
    const row = document.createElement("div");
    row.className = "tetris-feed-item";
    const author = document.createElement("strong");
    author.textContent = item.author;
    const message = document.createElement("span");
    message.textContent = item.content;
    row.append(author,message);
    list.prepend(row);
    while (list.children.length>12) list.lastElementChild.remove();
  };

  const showNext = () => {
    const item = queue[0];
    document.getElementById("tetris-next-author").textContent = item ? item.author : "Waiting for chat…";
    document.getElementById("tetris-next-text").textContent = item ? item.content : "New Discord messages appear here.";
  };

  const makeShape = content => {
    const length = Array.from(content).length;
    const blockCount = Math.min(144,Math.max(4,Math.ceil(length/12)));
    const width = Math.min(8,Math.max(2,Math.ceil(Math.sqrt(blockCount*1.4))));
    const height = Math.ceil(blockCount/width);
    return Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>y*width+x<blockCount));
  };

  const collides = (piece,dx,dy,shape=piece.shape) => shape.some((row,y)=>row.some((filled,x)=>filled&&(
    piece.x+x+dx<0 ||
    piece.x+x+dx>=columns ||
    piece.y+y+dy>=rows ||
    (piece.y+y+dy>=0&&board[piece.y+y+dy][piece.x+x+dx])
  )));

  const showOverlay = (title,message,buttonText) => {
    const overlay = document.getElementById("tetris-overlay");
    overlay.hidden = false;
    overlay.querySelector("strong").textContent = title;
    overlay.querySelector("span").textContent = message;
    document.getElementById("tetris-start").textContent = buttonText;
  };

  const endGame = () => {
    gameRunning = false;
    showOverlay("GAME OVER","Score: "+score+" · Press play again to restart.","PLAY AGAIN");
  };

  const spawn = () => {
    if (!queue.length) {
      current = null;
      showNext();
      return;
    }
    const item = queue.shift();
    const shape = makeShape(item.content);
    const color = colors[hash(item.id)%colors.length];
    current = {shape,x:Math.floor((columns-shape[0].length)/2),y:0,color,item};
    showNext();
    if (collides(current,0,0)) endGame();
  };

  const merge = () => {
    current.shape.forEach((row,y)=>row.forEach((filled,x)=>{
      if (filled&&current.y+y>=0) board[current.y+y][current.x+x]={color:current.color};
    }));
    let cleared = 0;
    board = board.filter(row=>{
      if (row.every(Boolean)) {cleared++;return false;}
      return true;
    });
    while (board.length<rows) board.unshift(Array(columns).fill(null));
    if (cleared) {
      lines += cleared;
      score += [0,100,300,500,800][Math.min(cleared,4)]*level;
      level = 1+Math.floor(lines/10);
    }
    current = null;
    updateStats();
    spawn();
  };

  const rotate = () => {
    if (!current) return;
    const rotated = current.shape[0].map((_,i)=>current.shape.map(row=>row[i]).reverse());
    if (!collides(current,0,0,rotated)) current.shape = rotated;
  };

  const drawCell = (x,y,color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x*cellSize+1,y*cellSize+1,cellSize-2,cellSize-2);
    ctx.strokeStyle = "rgba(255,255,255,.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x*cellSize+1.5,y*cellSize+1.5,cellSize-3,cellSize-3);
  };

  const wrapText = (text,maxWidth,fontSize) => {
    ctx.font = "700 "+fontSize+"px Arial, sans-serif";
    const words = text.split(/\s+/);
    const output = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? line+" "+word : word;
      if (line && ctx.measureText(candidate).width>maxWidth) {
        output.push(line);
        line = word;
      } else {
        line = candidate;
      }
      while (ctx.measureText(line).width>maxWidth && line.length>1) {
        let split = line.length;
        while (split>1&&ctx.measureText(line.slice(0,split)).width>maxWidth) split--;
        output.push(line.slice(0,split));
        line = line.slice(split);
      }
    }
    if (line) output.push(line);
    return output;
  };

  const drawMessagePiece = piece => {
    const width = piece.shape[0].length*cellSize;
    const height = piece.shape.length*cellSize;
    const left = piece.x*cellSize;
    const top = piece.y*cellSize;
    piece.shape.forEach((row,y)=>row.forEach((filled,x)=>{
      if (filled) drawCell(piece.x+x,piece.y+y,piece.color);
    }));

    ctx.save();
    ctx.beginPath();
    ctx.rect(left+4,top+4,width-8,height-8);
    ctx.clip();
    const availableWidth = Math.max(20,width-12);
    let fontSize = Math.max(5,Math.min(10,Math.floor(availableWidth/24)+7));
    let wrapped = wrapText(piece.item.content,availableWidth,fontSize);
    const lineHeight = fontSize+2;
    const availableHeight = Math.max(lineHeight,height-10);
    while (wrapped.length*lineHeight>availableHeight&&fontSize>5) {
      fontSize--;
      wrapped = wrapText(piece.item.content,availableWidth,fontSize);
    }
    ctx.font = "800 "+fontSize+"px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#080808";
    const totalHeight = wrapped.length*lineHeight;
    const startY = top+height/2-totalHeight/2+lineHeight/2;
    wrapped.forEach((line,index)=>ctx.fillText(line,left+width/2,startY+index*lineHeight,availableWidth));
    ctx.restore();
  };

  const draw = () => {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = "#080808";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle = "#181818";
    ctx.lineWidth = 1;
    for(let x=0;x<=columns;x++){ctx.beginPath();ctx.moveTo(x*cellSize,0);ctx.lineTo(x*cellSize,rows*cellSize);ctx.stroke();}
    for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*cellSize);ctx.lineTo(columns*cellSize,y*cellSize);ctx.stroke();}
    board.forEach((row,y)=>row.forEach((cell,x)=>{if(cell)drawCell(x,y,cell.color);}));
    if(current)drawMessagePiece(current);
  };

  const tick = time => {
    if(gameRunning){
      if(time-lastDrop>Math.max(90,650-(level-1)*45)){
        if(current&&!collides(current,0,1)) current.y++;
        else if(current) merge();
        lastDrop = time;
      }
      draw();
    }
    requestAnimationFrame(tick);
  };

  const addMessage = item => {
    if(!item||typeof item.content!=="string"||!item.content.trim()) return;
    const id = String(item.id||hash(item.author+item.content));
    if(seenMessages.has(id)) return;
    seenMessages.add(id);
    const message = {id,author:String(item.author||"Discord user"),content:item.content};
    queue.push(message);
    addFeed(message);
    showNext();
    if(gameRunning&&!current) spawn();
  };

  const connect = () => {
    if(socket&&(socket.readyState===WebSocket.OPEN||socket.readyState===WebSocket.CONNECTING)) return;
    socket = new WebSocket(socketUrl);
    socket.addEventListener("message",event=>{
      try {
        const data = JSON.parse(event.data);
        if(data.type==="history"&&Array.isArray(data.messages)) data.messages.forEach(addMessage);
        if(data.type==="message") addMessage(data.message);
        if(data.type==="status"&&!data.ready) markOffline();
      } catch(error) {
        console.error("LOGIX Tetris message error:",error);
      }
    });
    socket.addEventListener("close",()=>{markOffline();socket=null;});
    socket.addEventListener("error",markOffline);
  };

  const markOffline = () => {
    launch.hidden = true;
    game.hidden = true;
    status.classList.remove("is-online");
    status.classList.add("is-offline");
    statusText.textContent = "LOGIX server offline";
    if(socket&&socket.readyState<2) socket.close();
  };

  const checkHealth = async () => {
    try {
      const response = await fetch(healthUrl,{
        cache:"no-store",
        headers:{"ngrok-skip-browser-warning":"true"},
        signal:AbortSignal.timeout(5000)
      });
      if(!response.ok) throw new Error("offline");
      const data = await response.json();
      if(!data.discord_ready) throw new Error("discord offline");
      launch.hidden = false;
      status.classList.add("is-online");
      status.classList.remove("is-offline");
      statusText.textContent = "Discord connected";
      connect();
    } catch(error) {
      markOffline();
    }
  };

  document.getElementById("tetris-open").addEventListener("click",()=>{
    game.hidden = false;
    game.scrollIntoView({behavior:"smooth",block:"center"});
  });
  document.getElementById("tetris-close").addEventListener("click",()=>{game.hidden=true;});
  document.getElementById("tetris-start").addEventListener("click",()=>{
    board = Array.from({length:rows},()=>Array(columns).fill(null));
    score = 0;
    lines = 0;
    level = 1;
    current = null;
    gameRunning = true;
    updateStats();
    document.getElementById("tetris-overlay").hidden = true;
    spawn();
    draw();
  });

  document.addEventListener("keydown",event=>{
    if(game.hidden||!gameRunning||!current) return;
    if(["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"," ","x","X"].includes(event.key)) event.preventDefault();
    if(event.key==="ArrowLeft"&&!collides(current,-1,0)) current.x--;
    if(event.key==="ArrowRight"&&!collides(current,1,0)) current.x++;
    if(event.key==="ArrowDown"){
      if(!collides(current,0,1)) current.y++;
      else merge();
      score++;
      updateStats();
    }
    if(event.key==="ArrowUp"||event.key==="x"||event.key==="X") rotate();
    if(event.key===" "){
      while(current&&!collides(current,0,1)){current.y++;score+=2;}
      if(current) merge();
      updateStats();
    }
    if(event.key.toLowerCase()==="p"){
      gameRunning = false;
      showOverlay("PAUSED","Press START GAME to begin a new round.","START GAME");
    }
    draw();
  });

  updateStats();
  draw();
  requestAnimationFrame(tick);
  checkHealth();
  setInterval(checkHealth,5000);
})();
