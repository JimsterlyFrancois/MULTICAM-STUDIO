import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
export { SessionRoom } from "./lib/SessionRoom.js";
const handler=createStartHandler(()=>defaultStreamHandler);
export default {fetch:handler};
