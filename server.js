const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.status(200).json({ ok: true }));

const rooms = new Map();
const MAX_PLAYERS = 4;
const tiles = [
  {type:'start',name:'Làng Khởi Hành',desc:'Bắt đầu chuyến phiêu lưu.'},
  {type:'gold',name:'Rương vàng',desc:'Nhặt được 30 xu.'},
  {type:'event',name:'Ngã rẽ bí ẩn',desc:'Một chuyện bất ngờ xảy ra.'},
  {type:'rest',name:'Quán trọ',desc:'Nghỉ ngơi, nhận 10 xu.'},
  {type:'trap',name:'Đầm lầy',desc:'Mất 15 xu vì sa lầy.'},
  {type:'gold',name:'Mỏ pha lê',desc:'Khai thác được 20 xu.'},
  {type:'duel',name:'Đấu trường',desc:'Thử thách lòng can đảm.'},
  {type:'event',name:'Hộp bí mật',desc:'Vận may đang chờ.'},
  {type:'gold',name:'Kho báu cổ',desc:'Tìm thấy 40 xu.'},
  {type:'trap',name:'Cầu gãy',desc:'Trả 10 xu sửa cầu.'},
  {type:'rest',name:'Suối thần',desc:'Nhận 15 xu hồi phục.'},
  {type:'event',name:'Phù thủy rừng',desc:'Một lời nguyền hoặc phép màu.'},
  {type:'gold',name:'Thương hội',desc:'Giao dịch có lời, nhận 25 xu.'},
  {type:'trap',name:'Hang nhện',desc:'Mất 20 xu.'},
  {type:'duel',name:'Tháp thử thách',desc:'Vượt qua thử thách.'},
  {type:'gold',name:'Cổng chiến thắng',desc:'Thưởng 50 xu và về đích!'}
];

function roomCode(){ return crypto.randomBytes(3).toString('hex').toUpperCase(); }
function publicState(room){ return {code:room.code,players:room.players,turn:room.turn,started:room.started,log:room.log.slice(-8),winner:room.winner,tiles}; }
function emitRoom(room){ io.to(room.code).emit('state', publicState(room)); }
function addLog(room, msg){ room.log.push(msg); }
function newRoom(code){ return {code,players:[],turn:0,started:false,log:['Chào mừng đến với Vương Quốc Phiêu Lưu!'],winner:null}; }
function eventFor(player){
  const options = [
    [30,'Bạn tìm thấy túi vàng bị đánh rơi.'],[-20,'Một con yêu tinh lấy mất 20 xu.'],[15,'Người dân tặng bạn 15 xu.'],[-10,'Bạn phải trả phí qua cầu.'],[40,'Bạn mở được rương kho báu!'],[0,'Bạn gặp một nhà tiên tri. Không có gì xảy ra.']
  ];
  const [delta, message] = options[Math.floor(Math.random()*options.length)];
  player.coins = Math.max(0, player.coins + delta);
  return `${player.name}: ${message} ${delta>0?'+'+delta:delta} xu.`;
}
function resolveTile(room, player){
  const tile = tiles[player.position]; let msg = `${player.name} đến ${tile.name}. `;
  if(tile.type==='gold') { const amount = player.position===15?50:player.position===8?40:player.position===5?20:player.position===12?25:30; player.coins += amount; msg += `Nhận ${amount} xu.`; }
  else if(tile.type==='trap'){ const amount = player.position===4?15:player.position===9?10:20; player.coins=Math.max(0,player.coins-amount); msg += `Mất ${amount} xu.`; }
  else if(tile.type==='rest'){ const amount=player.position===10?15:10; player.coins += amount; msg += `Nhận ${amount} xu.`; }
  else if(tile.type==='event'){ msg = eventFor(player); }
  else if(tile.type==='duel'){ const roll=1+Math.floor(Math.random()*6); if(roll>=4){player.coins+=25;msg+=`Thử thách thành công (điểm ${roll}), nhận 25 xu.`;}else{player.coins=Math.max(0,player.coins-10);msg+=`Thử thách thất bại (điểm ${roll}), mất 10 xu.`;} }
  else if(tile.type==='start'){ msg+='Nhận 10 xu khởi hành.'; player.coins+=10; }
  if(player.position===15){ room.winner=player.id; room.started=false; msg += ` ${player.name} đã chạm đích!`; }
  return msg;
}

io.on('connection', socket=>{
  socket.on('createRoom', ({name,avatar}={})=>{
    let code; do{code=roomCode();}while(rooms.has(code));
    const room=newRoom(code); rooms.set(code,room); join(socket,room,name,avatar);
  });
  socket.on('joinRoom', ({code,name,avatar}={})=>{
    const room=rooms.get(String(code||'').toUpperCase());
    if(!room) return socket.emit('errorMessage','Không tìm thấy phòng. Kiểm tra lại mã phòng.');
    if(room.started) return socket.emit('errorMessage','Ván chơi đã bắt đầu.');
    if(room.players.length>=MAX_PLAYERS) return socket.emit('errorMessage','Phòng đã đủ 4 người chơi.');
    join(socket,room,name,avatar);
  });
  function join(socket,room,name,avatar){
    name=String(name||'Nhà thám hiểm').trim().slice(0,16)||'Nhà thám hiểm';
    if(room.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return socket.emit('errorMessage','Tên này đã có trong phòng. Hãy chọn tên khác.');
    const colors=['#f5a623','#7c8cff','#4bc6a6','#e879a8'];
    const player={id:socket.id,name,avatar:avatar||'🧙',color:colors[room.players.length],position:0,coins:50};
    room.players.push(player); socket.join(room.code); socket.data.room=room.code;
    addLog(room,`${name} đã tham gia phòng.`); socket.emit('joined',{code:room.code,id:socket.id}); emitRoom(room);
  }
  socket.on('startGame',()=>{
    const room=rooms.get(socket.data.room); if(!room||room.started||room.players.length<2) return;
    room.started=true;room.turn=0;room.winner=null;addLog(room,'Cuộc phiêu lưu bắt đầu!');emitRoom(room);
  });
  socket.on('rollDice',()=>{
    const room=rooms.get(socket.data.room); if(!room||!room.started||room.winner) return;
    const player=room.players[room.turn]; if(!player||player.id!==socket.id) return socket.emit('errorMessage','Chưa đến lượt của bạn.');
    const roll=1+Math.floor(Math.random()*6); const from=player.position; player.position=Math.min(15,player.position+roll);
    addLog(room,`${player.name} gieo được ${roll}, đi từ ô ${from+1} đến ô ${player.position+1}.`);
    addLog(room,resolveTile(room,player));
    if(!room.winner) room.turn=(room.turn+1)%room.players.length;
    emitRoom(room);
  });
  socket.on('disconnect',()=>{
    const code=socket.data.room, room=rooms.get(code); if(!room)return;
    const idx=room.players.findIndex(p=>p.id===socket.id);
    if(idx>=0){
      const [p]=room.players.splice(idx,1);addLog(room,`${p.name} đã rời phòng.`);
      if(room.players.length===0) rooms.delete(code);
      else { if(room.turn>=room.players.length)room.turn=0; emitRoom(room); }
    }
  });
});

const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Fantasy Board running on port ${PORT}`));
