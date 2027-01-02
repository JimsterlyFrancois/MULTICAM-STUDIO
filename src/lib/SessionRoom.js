export class SessionRoom {
 constructor(ctx){this.ctx=ctx;}
 async fetch(request){
  if(request.headers.get("Upgrade")!=="websocket")return new Response("WebSocket required",{status:426});
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  this.ctx.acceptWebSocket(server);
  server.addEventListener("message",event=>{for(const socket of this.ctx.getWebSockets())if(socket!==server)try{socket.send(event.data);}catch{}});
  return new Response(null,{status:101,webSocket:client});
 }
}
