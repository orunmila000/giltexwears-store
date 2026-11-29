"use client";
import { FormEvent,useEffect,useState } from "react";\nimport type { CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
type Overview={counts:{orders:number;products:number;openChats:number;paymentsToReview:number};latestOrders:Array<{order_number:string;status:string;payment_status:string;total_kobo:number;created_at:string;full_name:string;phone:string}>};
function ControlApp(){
 const params=useSearchParams();
 const [token,setToken]=useState("");
 const [setup,setSetup]=useState(false);
 const [email,setEmail]=useState("Giiiwear7giltex@yahoo.com");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [user,setUser]=useState("");
 const [overview,setOverview]=useState<Overview|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{const t=params.get("setup");if(t){setToken(t);setSetup(true);}else{fetch("/api/control/session").then(async r=>{if(r.ok){const d=await r.json();setUser(d.user.email);loadOverview();}}).catch(()=>{});}},[]);
 async function loadOverview(){const r=await fetch("/api/control/overview");if(r.ok)setOverview(await r.json());}
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{
  const endpoint=setup?"/api/control/setup":"/api/control/login";
  const payload=setup?{email,password,token}:{email,password};
  if(setup&&password!==confirm)throw new Error("Passwords do not match.");
  const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to continue.");
  setUser(d.user.email);setSetup(false);setToken("");history.replaceState(null,"","/control-centre");await loadOverview();
 }catch(e){setError(e instanceof Error?e.message:"Unable to continue.");}finally{setBusy(false);}}
 async function logout(){await fetch("/api/control/session",{method:"DELETE"});setUser("");setOverview(null);setPassword("");}
 return <main style={{minHeight:"100vh",background:"#090909",color:"#f3efe5",fontFamily:"Arial,sans-serif",padding:24}}>
  <div style={{maxWidth:1100,margin:"0 auto"}}>
   <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"1px solid #393226",padding:"18px 0",marginBottom:32}}>
    <div><div style={{letterSpacing:".16em",fontWeight:800}}>GILTEX<span style={{color:"#c8a45b"}}>WEARS</span></div><small style={{color:"#c8a45b",letterSpacing:".12em"}}>CONTROL CENTRE</small></div>
    {user&&<button onClick={logout} style={btnAlt}>Sign out</button>}
   </header>
   {!user?<section style={{maxWidth:440,margin:"8vh auto",border:"1px solid #393226",padding:28,background:"#11110f"}}>
    <p style={{color:"#c8a45b",letterSpacing:".15em",fontSize:11}}>{setup?"SECURE FIRST-TIME SETUP":"PRIVATE BUSINESS ACCESS"}</p>
    <h1 style={{fontSize:30,margin:"12px 0"}}>{setup?"Create your secure login":"Welcome back"}</h1>
    <p style={{color:"#aaa69b",lineHeight:1.7,fontSize:14}}>Manage products, stock, orders, payments and customer live chat.</p>
    <form onSubmit={submit} style={{display:"grid",gap:14,marginTop:24}}>
     <label style={label}>Email<input style={field} type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label>
     <label style={label}>Password<input style={field} type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={setup?14:1} autoComplete={setup?"new-password":"current-password"}/></label>
     {setup&&<label style={label}>Confirm password<input style={field} type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required minLength={14} autoComplete="new-password"/></label>}
     {error&&<p style={{color:"#ff8e82",fontSize:13}}>{error}</p>}
     <button disabled={busy} style={btn}>{busy?"Please wait…":setup?"Create secure access":"Sign in"}</button>
    </form>
   </section>:<section>
    <h1 style={{fontSize:32}}>Store overview</h1><p style={{color:"#aaa69b"}}>Signed in as {user}</p>
    {!overview?<p style={{color:"#c8a45b"}}>Loading store records…</p>:<>
     <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,margin:"24px 0"}}>
      {Object.entries({Orders:overview.counts.orders,Products:overview.counts.products,"Open chats":overview.counts.openChats,"Payments to review":overview.counts.paymentsToReview}).map(([k,v])=><div key={k} style={{padding:20,border:"1px solid #393226",background:"#11110f"}}><small style={{color:"#c8a45b"}}>{k}</small><div style={{fontSize:30,fontWeight:800,marginTop:8}}>{v}</div></div>)}
     </div>
     <h2>Recent orders</h2><div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{["Order","Customer","Total","Status","Payment"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>{overview.latestOrders.map(o=><tr key={o.order_number}><td style={td}>{o.order_number}</td><td style={td}>{o.full_name}<br/><small>{o.phone}</small></td><td style={td}>₦{(Number(o.total_kobo)/100).toLocaleString("en-NG")}</td><td style={td}>{o.status}</td><td style={td}>{o.payment_status}</td></tr>)}</tbody></table></div>
    </>}
   </section>}
  </div>
 </main>;
}
const label:CSSProperties={display:"grid",gap:7,fontSize:13,color:"#d8d1c3"};
const field:React.CSSProperties={padding:13,background:"#080808",border:"1px solid #514a3c",color:"#fff",outline:"none"};
const btn:React.CSSProperties={padding:14,background:"#c8a45b",color:"#080808",fontWeight:800,border:0,cursor:"pointer"};
const btnAlt:React.CSSProperties={padding:"10px 14px",background:"transparent",color:"#c8a45b",border:"1px solid #514a3c"};
const th:React.CSSProperties={padding:12,borderBottom:"1px solid #514a3c",color:"#c8a45b",fontSize:12};
const td:React.CSSProperties={padding:12,borderBottom:"1px solid #292721",fontSize:13};
export default function Page(){return <Suspense fallback={<main style={{background:"#090909",minHeight:"100vh"}}/>}><ControlApp/></Suspense>}
