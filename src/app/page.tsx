"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, ShoppingBag, X } from "lucide-react";

const products = [
  {id:1,name:"Signature Baggy Denim",category:"Denim",price:45000,description:"Relaxed fit · Everyday statement"},
  {id:2,name:"Utility Cargo Trousers",category:"Bottoms",price:38000,description:"Street-ready · Multiple pockets"},
  {id:3,name:"Premium Polo Shirt",category:"Tops",price:22000,description:"Clean finish · Elevated casual"},
  {id:4,name:"Essential Heavyweight Tee",category:"Tops",price:16000,description:"Structured cotton · Easy styling"},
  {id:5,name:"Luxe Two-Piece Set",category:"Sets",price:52000,description:"Coordinated fit · Effortless presence"},
  {id:6,name:"Everyday Statement Slides",category:"Footwear",price:18000,description:"Comfort-first · Minimal design"},
  {id:7,name:"Urban Utility Jacket",category:"Outerwear",price:65000,description:"Layer up · Stand out"},
  {id:8,name:"Street Classic Sneakers",category:"Footwear",price:58000,description:"Versatile profile · Daily rotation"}
];
const money=(n:number)=>"₦"+n.toLocaleString("en-NG");
type CartLine={id:number;qty:number};
export default function Home(){
 const [cart,setCart]=useState<CartLine[]>([]); const [open,setOpen]=useState(false);
 const count=cart.reduce((n,x)=>n+x.qty,0);
 const total=useMemo(()=>cart.reduce((n,x)=>n+x.qty*(products.find(p=>p.id===x.id)?.price||0),0),[cart]);
 const add=(id:number)=>setCart(old=>old.some(x=>x.id===id)?old.map(x=>x.id===id?{...x,qty:x.qty+1}:x):[...old,{id,qty:1}]);
 return <><div className="announcement">Premium streetwear · Ibadan, Nigeria · Pickup & delivery available</div><header className="shell header"><a className="brand" href="#">GILTEX<span>WEARS</span></a><nav className="nav"><a href="#collections">Collections</a><a href="#featured">Featured</a><a href="#story">Our standard</a></nav><div className="header-actions"><button className="cart" onClick={()=>setOpen(true)}><ShoppingBag size={14} style={{verticalAlign:"middle",marginRight:7}}/> BAG ({count})</button></div></header>
 <main><section className="shell hero"><div><div className="eyebrow">The new standard of everyday style</div><h1>DRESS BOLD.<br/><em>LIVE PREMIUM.</em></h1><p>Streetwear with presence. Discover considered everyday pieces, standout fits and elevated essentials made for the way you move.</p><div className="actions"><a className="btn" href="#featured">Shop the collection <ArrowUpRight size={15}/></a><a className="btn secondary" href="#collections">Explore styles</a></div></div><div className="hero-art"><div className="monogram">GT</div><div className="art-caption">GILTEXWEARS · IBADAN</div></div></section>
 <section className="shell section" id="collections"><div className="section-head"><div><div className="eyebrow">Find your fit</div><h2>Shop by category</h2></div><span className="muted">01 / COLLECTIONS</span></div><div className="categories">{[["Denim & cargos","Built for the street"],["Tops & polos","Everyday essentials"],["Sets & outerwear","The complete look"],["Footwear","Finish the fit"]].map(([a,b])=><a className="category" href="#featured" key={a}><strong>{a}</strong><small>{b} ↗</small></a>)}</div></section>
 <section className="shell section" id="featured"><div className="section-head"><div><div className="eyebrow">The GILTEX edit</div><h2>Featured pieces</h2></div><span className="muted">02 / SELECTED STYLES</span></div><div className="products">{products.map((p)=><article className="product" key={p.id}><div className="product-image">GT.</div><div className="product-info"><h3>{p.name}</h3><p>{p.description}</p><div className="price-row"><span>{money(p.price)}</span><button className="add" onClick={()=>add(p.id)}>ADD TO BAG +</button></div></div></article>)}</div><p className="checkout-note">Preview collection and indicative prices. Final product availability, sizes and prices are confirmed by the GILTEXWEARS team before payment.</p></section>
 <section className="shell section" id="story"><div className="eyebrow">More than what you wear</div><h2>Make your presence<br/>impossible to ignore.</h2><p className="muted" style={{maxWidth:550,lineHeight:1.8}}>GILTEXWEARS brings together street culture and premium casual style. Find your next everyday uniform, then make it your own.</p></section>
 <section className="shell feature-band"><div className="feature"><strong>Pickup in Ibadan</strong><span>Arrange a convenient pickup after your order is confirmed.</span></div><div className="feature"><strong>Delivery available</strong><span>Delivery options and charges are confirmed with your order.</span></div><div className="feature"><strong>Personal support</strong><span>Need help choosing a fit? Reach out to our Support team.</span></div></section></main>
 <footer className="footer"><div className="shell footer-inner"><div><div className="brand">GILTEX<span>WEARS</span></div><p>Dress bold. Live premium.</p></div><div>Ibadan, Oyo State, Nigeria<br/>Pickup & delivery</div><div><span className="text-link">Live chat · being connected</span><p>© {new Date().getFullYear()} GILTEXWEARS</p></div></div></footer>
 
 {open&&<div className="drawer" onClick={()=>setOpen(false)}><aside className="drawer-panel" onClick={e=>e.stopPropagation()}><div className="drawer-top"><strong>YOUR BAG ({count})</strong><button className="close" onClick={()=>setOpen(false)} aria-label="Close bag"><X/></button></div>{cart.length===0?<p className="empty">Your bag is waiting for something bold.</p>:<>{cart.map(line=>{const p=products.find(x=>x.id===line.id)!;return <div className="cart-line" key={line.id}><div><strong>{p.name}</strong><div className="muted">Qty {line.qty}</div></div><strong>{money(p.price*line.qty)}</strong></div>})}<div className="price-row" style={{marginTop:24,fontSize:16}}><span>Subtotal</span><span>{money(total)}</span></div><p className="checkout-note">To complete an order, contact Support with your selected items. The team will confirm sizes, stock, delivery or pickup and payment instructions.</p><p className="checkout-note">Secure online checkout is being built. Orders are not yet being accepted on this preview site.</p></>}</aside></div>}
 </>;
}