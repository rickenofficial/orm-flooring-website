// payments.html — depósitos y saldos con Stripe (tarjeta, Apple Pay / Google Pay).
// Textos: src/i18n/<idioma>/payments.json (bloque "js").
const T=JSON.parse(document.getElementById('page-text').textContent);
const LANG=document.documentElement.lang;
const money=(tpl,n)=>tpl.replace('{amount}',fmt(n));
const withRef=(desc,id)=>{const ref=document.getElementById(id).value.trim();return ref?desc+' — Ref: '+ref:desc;};
const STRIPE_KEY='pk_live_51TPQyy2VCLmaYVSqJXayX2CGh4QIZcaGfM0ymk0HYc9ilVjPneSBjsLoh1Y2qVA3d2L98z4WEC0FlVaXq7pViFtS00N8FohiZa';
const stripe=Stripe(STRIPE_KEY,{locale:LANG});
const elements=stripe.elements();
const fmt=n=>'$'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

// TABS
let cardBalMounted=false;
let cardBal;
document.querySelectorAll('.tab-btn').forEach(btn=>{
  btn.addEventListener('click',function(){
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    this.classList.add('active');
    document.getElementById('panel-'+this.dataset.tab).classList.add('active');
    if(this.dataset.tab==='balance'&&!cardBalMounted){
      const elementsBalance=stripe.elements();
cardBal=elementsBalance.create('card',{style:{base:{fontFamily:'"DM Sans",sans-serif',fontSize:'16px',color:'#0a0a0a','::placeholder':{color:'#8a8880'}}}});
      cardBal.mount('#card-element-balance');
      cardBal.on('change',e=>{document.getElementById('card-errors-balance').textContent=e.error?e.error.message:'';});
      cardBalMounted=true;
    }
  });
});

// PAYMENT REQUEST BUTTON (Apple Pay / Google Pay)
const pr=stripe.paymentRequest({
  country:'US',currency:'usd',
  total:{label:T.prDefault,amount:100},
  requestPayerName:true,requestPayerEmail:true,
});
const prButton=elements.create('paymentRequestButton',{paymentRequest:pr});
pr.canMakePayment().then(result=>{
  if(result){
    prButton.mount('#payment-request-btn-deposit');
    document.getElementById('payment-request-btn-deposit').style.display='block';
    document.getElementById('payment-request-btn-balance').style.display='block';
  }
});
pr.on('paymentmethod',async(ev)=>{
  const isBalance=document.querySelector('[data-tab="balance"]').classList.contains('active');
  const amount=isBalance?Math.round(balAmt*100):Math.round(depAmount*100);
  const description=isBalance?withRef('ORM Flooring Final Balance','bal-ref'):withRef('ORM Flooring 50% Deposit','dep-ref');
  const res=await fetch('/.netlify/functions/create-payment-intent',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({amount,currency:'usd',description,receipt_email:ev.payerEmail})
  });
  const{clientSecret}=await res.json();
  const{error}=await stripe.confirmCardPayment(clientSecret,{payment_method:ev.paymentMethod.id},{handleActions:false});
  if(error){ev.complete('fail');}
  else{
    ev.complete('success');
    if(isBalance){
      document.getElementById('balance-success-amount').textContent=fmt(balAmt);
      document.getElementById('balance-success').classList.add('visible');
      document.getElementById('balance-form-wrap').style.display='none';
    }else{
      document.getElementById('deposit-success-amount').textContent=fmt(depAmount);
      document.getElementById('deposit-success').classList.add('visible');
      document.getElementById('deposit-form-wrap').style.display='none';
    }
  }
});

// DEPOSIT CARD
const cardDep=elements.create('card',{style:{base:{fontFamily:'"DM Sans",sans-serif',fontSize:'16px',color:'#0a0a0a','::placeholder':{color:'#8a8880'}}}});
cardDep.mount('#card-element');
cardDep.on('change',e=>{document.getElementById('card-errors').textContent=e.error?e.error.message:'';});

let depAmount=0;
document.getElementById('dep-total').addEventListener('input',function(){
  const total=parseFloat(this.value)||0;
  if(total>=1){
    const deposit=total*0.5;
    document.getElementById('bd-total').textContent=fmt(total);
    document.getElementById('bd-deposit').textContent=fmt(deposit);
    document.getElementById('bd-remaining').textContent=fmt(deposit);
    document.getElementById('bd-now').textContent=fmt(deposit);
    document.getElementById('dep-breakdown').classList.add('visible');
    depAmount=deposit;
    pr.update({total:{label:T.prDeposit,amount:Math.round(deposit*100)}});
    document.getElementById('dep-pay-btn').disabled=false;
    document.getElementById('dep-btn-label').textContent=money(T.payDeposit,deposit);
  }else{
    document.getElementById('dep-breakdown').classList.remove('visible');
    depAmount=0;
    document.getElementById('dep-pay-btn').disabled=true;
    document.getElementById('dep-btn-label').textContent=T.enterAmount;
  }
});

document.getElementById('dep-pay-btn').addEventListener('click',async function(){
  const fname=document.getElementById('dep-fname').value.trim();
  const lname=document.getElementById('dep-lname').value.trim();
  const email=document.getElementById('dep-email').value.trim();
  if(!fname||!lname||!email||depAmount<=0){alert(T.needDeposit);return;}
  this.disabled=true;document.getElementById('dep-spinner').style.display='block';document.getElementById('dep-btn-label').textContent=T.processing;
  try{
    const res=await fetch('/.netlify/functions/create-payment-intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:Math.round(depAmount*100),currency:'usd',description:withRef('ORM Flooring 50% Deposit — '+fname+' '+lname,'dep-ref'),receipt_email:email})});
    const{clientSecret}=await res.json();
    const result=await stripe.confirmCardPayment(clientSecret,{payment_method:{card:cardDep,billing_details:{name:fname+' '+lname,email}}});
    if(result.error){document.getElementById('card-errors').textContent=result.error.message;}
    else{document.getElementById('deposit-success-amount').textContent=fmt(depAmount);document.getElementById('deposit-success').classList.add('visible');document.getElementById('deposit-form-wrap').style.display='none';}
  }catch(err){document.getElementById('card-errors').textContent=T.error;}
  this.disabled=false;document.getElementById('dep-spinner').style.display='none';document.getElementById('dep-btn-label').textContent=money(T.payDeposit,depAmount);
});

// BALANCE CARD


let balAmt=0;
document.getElementById('bal-amount').addEventListener('input',function(){
  const amt=parseFloat(this.value)||0;
  if(amt>=1){
    document.getElementById('bal-display').textContent=fmt(amt);
    document.getElementById('bal-breakdown').classList.add('visible');
    balAmt=amt;
    pr.update({total:{label:T.prBalance,amount:Math.round(amt*100)}});
    document.getElementById('bal-pay-btn').disabled=false;
    document.getElementById('bal-btn-label').textContent=money(T.payBalance,amt);
  }else{
    document.getElementById('bal-breakdown').classList.remove('visible');
    balAmt=0;
    document.getElementById('bal-pay-btn').disabled=true;
    document.getElementById('bal-btn-label').textContent=T.enterAmount;
  }
});

document.getElementById('bal-pay-btn').addEventListener('click',async function(){
  const fname=document.getElementById('bal-fname').value.trim();
  const lname=document.getElementById('bal-lname').value.trim();
  const email=document.getElementById('bal-email').value.trim();
  if(!fname||!lname||!email||balAmt<=0){alert(T.needBalance);return;}
  this.disabled=true;document.getElementById('bal-spinner').style.display='block';document.getElementById('bal-btn-label').textContent=T.processing;
  try{
    const res=await fetch('/.netlify/functions/create-payment-intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:Math.round(balAmt*100),currency:'usd',description:withRef('ORM Flooring Final Balance — '+fname+' '+lname,'bal-ref'),receipt_email:email})});
    const{clientSecret}=await res.json();
    const result=await stripe.confirmCardPayment(clientSecret,{payment_method:{card:cardBal,billing_details:{name:fname+' '+lname,email}}});
    if(result.error){document.getElementById('card-errors-balance').textContent=result.error.message;}
    else{document.getElementById('balance-success-amount').textContent=fmt(balAmt);document.getElementById('balance-success').classList.add('visible');document.getElementById('balance-form-wrap').style.display='none';}
  }catch(err){document.getElementById('card-errors-balance').textContent=T.error;}
  this.disabled=false;document.getElementById('bal-spinner').style.display='none';document.getElementById('bal-btn-label').textContent=money(T.payBalance,balAmt);
});

// URL PARAMS
const params=new URLSearchParams(window.location.search);
if(params.get('amount')){
  const amt=params.get('amount'),type=params.get('type')||'deposit',ref=params.get('ref')||'';
  if(type==='balance'){document.querySelector('[data-tab="balance"]').click();document.getElementById('bal-amount').value=amt;document.getElementById('bal-amount').dispatchEvent(new Event('input'));if(ref)document.getElementById('bal-ref').value=ref;}
  else{document.getElementById('dep-total').value=amt;document.getElementById('dep-total').dispatchEvent(new Event('input'));if(ref)document.getElementById('dep-ref').value=ref;}
}
