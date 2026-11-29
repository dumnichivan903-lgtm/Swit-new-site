import {readData,writeData,json,cors} from "./_store.mjs";
const MAX_FILE=10*1024*1024;
const ALLOWED=new Set(["application/pdf","image/jpeg","image/png","image/webp"]);
export default async(req)=>{
  if(req.method==="OPTIONS")return new Response("",{headers:cors()});
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  try{
    const form=await req.formData();
    const name=String(form.get("name")||"").trim();
    const contact=String(form.get("contact")||"").trim();
    const proof=form.get("proof");
    let submittedItems;
    try{submittedItems=JSON.parse(String(form.get("items")||"[]"));}catch{return json({error:"Некорректная корзина"},400)}
    if(!name||!contact||!Array.isArray(submittedItems)||!submittedItems.length)return json({error:"Заполни имя, контакт и корзину"},400);
    if(!(proof instanceof File)||!proof.size)return json({error:"Прикрепи чек или скриншот оплаты"},400);
    if(proof.size>MAX_FILE)return json({error:"Файл должен быть не больше 10 МБ"},413);
    if(!ALLOWED.has(proof.type))return json({error:"Разрешены только PDF, JPG, PNG и WEBP"},415);
    const d=await readData();let total=0,items=[];
    for(const item of submittedItems){
      const p=d.products.find(x=>x.id===item.id&&x.active!==false);
      const qty=Math.max(1,Math.floor(Number(item.qty)||1));
      if(!p||p.stock<qty)return json({error:"Товар закончился или изменился остаток: "+(p?.name||"товар")},409);
      total+=p.price*qty;items.push({id:p.id,name:p.name,price:p.price,qty});
    }
    const order={id:Date.now().toString(36).toUpperCase(),name:name.slice(0,100),contact:contact.slice(0,160),note:String(form.get("note")||"").slice(0,1000),payment:String(form.get("payment")||"Не выбран").slice(0,100),items,total:Number(total.toFixed(2)),status:"Ожидает проверки оплаты",createdAt:new Date().toISOString(),proofName:String(proof.name||"receipt").slice(0,120)};
    const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_ADMIN_CHAT_ID||"8594680551";
    if(!token)return json({error:"Telegram-бот не настроен на сервере"},503);
    const msg=`🛍 SWIT — ЗАКАЗ НА ПРОВЕРКУ ОПЛАТЫ\n#${order.id}\nИмя: ${order.name}\nКонтакт: ${order.contact}\nОплата: ${order.payment}\n${items.map(i=>`${i.name} × ${i.qty} — €${(i.price*i.qty).toFixed(2)}`).join("\n")}\nИтого: €${order.total.toFixed(2)}\nСтатус: ${order.status}\nКомментарий: ${order.note}`;
    const tgForm=new FormData();tgForm.append("chat_id",chat);tgForm.append("caption",msg);tgForm.append("document",new Blob([await proof.arrayBuffer()],{type:proof.type}),proof.name||"payment-proof");
    const tg=await fetch(`https://api.telegram.org/bot${token}/sendDocument`,{method:"POST",body:tgForm});
    const tgResult=await tg.json();
    if(!tg.ok||!tgResult.ok)return json({error:"Telegram не принял чек. Заказ не сохранён. Проверь, что бот запущен через Start."},502);
    d.orders.unshift(order);for(const i of items){const p=d.products.find(x=>x.id===i.id);p.stock-=i.qty;}await writeData(d);
    return json({ok:true,id:order.id,status:order.status});
  }catch(e){return json({error:"Не удалось создать заказ"},500)}
};
