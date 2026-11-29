import { getStore } from "@netlify/blobs";
export function db(){return getStore({name:"swit-store",consistency:"strong"});}
export async function readData(){const s=db();return await s.get("data",{type:"json"})||{products:[],orders:[]};}
export async function writeData(data){const s=db();await s.setJSON("data",data);}
export function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"}});}
export function cors(){return { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"Content-Type, Authorization", "Access-Control-Allow-Methods":"GET,POST,PATCH,DELETE,OPTIONS" };}